<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Schedule;
use App\Models\User;
use App\Services\AbsenceSyncService;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CalendarController extends Controller
{
    /**
     * Kalender pribadi user (GET /api/calendar/me?month=YYYY-MM).
     */
    public function me(Request $request): JsonResponse
    {
        app(AbsenceSyncService::class)->syncIfDue();
        $user = $request->user();
        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');

        return response()->json($this->getUserCalendarData($user, $monthStr));
    }

    /**
     * Kalender per user tertentu (GET /api/calendar/users/{user}?month=YYYY-MM).
     * Admin: bebas pilih user. Atasan: hanya bawahan langsung (PRD 5.15).
     */
    public function user(User $user, Request $request): JsonResponse
    {
        $auth = $request->user();

        $isAdmin = in_array($auth->role, ['admin', 'super_admin']);
        $isSupervisor = $auth->role === 'atasan' && ($user->supervisor_id === $auth->id || $user->division_id === $auth->division_id);
        $isSelf = $auth->id === $user->id;

        if (!$isAdmin && !$isSupervisor && !$isSelf) {
            abort(403, 'Akses ditolak. Anda hanya dapat melihat kalender bawahan langsung.');
        }

        app(AbsenceSyncService::class)->syncIfDue();
        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');

        return response()->json($this->getUserCalendarData($user, $monthStr));
    }

    /**
     * Ringkasan tim per tanggal dalam satu bulan (GET /api/calendar/summary?month=YYYY-MM).
     * Admin: seluruh perusahaan. Atasan: tim bawahan langsung (PRD 5.15).
     */
    public function summary(Request $request): JsonResponse
    {
        $auth = $request->user();

        if (!in_array($auth->role, ['admin', 'atasan'])) {
            abort(403, 'Akses ditolak. Hanya Admin dan Atasan yang dapat melihat ringkasan kalender tim.');
        }

        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $carbonMonth = Carbon::parse($monthStr, 'Asia/Jakarta');

        $startDate = $carbonMonth->copy()->startOfMonth();
        $endDate = $carbonMonth->copy()->endOfMonth();

        // Tentukan user yang masuk dalam cakupan
        if ($auth->role === 'admin') {
            $scopedUserIds = User::whereIn('role', ['karyawan', 'atasan'])
                ->where('is_active', true)
                ->pluck('id');
        } else {
            $scopedUserIds = User::where('supervisor_id', $auth->id)
                ->where('is_active', true)
                ->pluck('id');
        }

        // Ambil jadwal dalam bulan tersebut
        $schedules = Schedule::whereIn('user_id', $scopedUserIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->select('date', DB::raw('count(*) as count'))
            ->groupBy('date')
            ->pluck('count', 'date')
            ->toArray();

        // Ambil data absensi dalam bulan tersebut
        $attendances = Attendance::whereIn('user_id', $scopedUserIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->select('date', 'status', DB::raw('count(*) as count'))
            ->groupBy('date', 'status')
            ->get();

        // Ambil hari libur dalam bulan tersebut
        $holidays = Holiday::whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($h) => $h->date->toDateString());

        $period = CarbonPeriod::create($startDate, $endDate);
        $calendarDays = [];

        foreach ($period as $date) {
            $dateStr = $date->toDateString();
            $holiday = $holidays->get($dateStr);

            $totalScheduled = (int) ($schedules[$dateStr] ?? 0);

            $dayAtts = $attendances->where('date', $dateStr);
            $hadir = (int) ($dayAtts->firstWhere('status', 'hadir')?->count ?? 0);
            $telat = (int) ($dayAtts->firstWhere('status', 'telat')?->count ?? 0);
            $alpa  = (int) ($dayAtts->firstWhere('status', 'alpa')?->count ?? 0);
            $izin  = (int) ($dayAtts->firstWhere('status', 'izin')?->count ?? 0);
            $sakit = (int) ($dayAtts->firstWhere('status', 'sakit')?->count ?? 0);
            $cuti  = (int) ($dayAtts->firstWhere('status', 'cuti')?->count ?? 0);

            $totalRecorded = $hadir + $telat + $alpa + $izin + $sakit + $cuti;
            $belumAbsen = max(0, $totalScheduled - $totalRecorded);

            $calendarDays[] = [
                'date' => $dateStr,
                'is_holiday' => (bool) $holiday,
                'holiday_name' => $holiday?->name,
                'total_scheduled' => $totalScheduled,
                'hadir' => $hadir,
                'telat' => $telat,
                'alpa' => $alpa,
                'izin' => $izin,
                'sakit' => $sakit,
                'cuti' => $cuti,
                'belum_absen' => $belumAbsen,
            ];
        }

        return response()->json([
            'month' => $monthStr,
            'team_members_count' => count($scopedUserIds),
            'days' => $calendarDays,
        ]);
    }

    /**
     * Helper privat untuk menghasilkan data kalender personal satu user.
     */
    private function getUserCalendarData(User $user, string $monthStr): array
    {
        $carbonMonth = Carbon::parse($monthStr, 'Asia/Jakarta');
        $startDate = $carbonMonth->copy()->startOfMonth();
        $endDate = $carbonMonth->copy()->endOfMonth();

        $defaultShift = $user->division?->shifts()->first();

        $attendances = Attendance::with(['shift', 'corrections.correctedByUser:id,name'])
            ->where('user_id', $user->id)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($a) => $a->date->toDateString());

        $holidays = Holiday::whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($h) => $h->date->toDateString());

        $period = CarbonPeriod::create($startDate, $endDate);
        $days = [];
        $today = Carbon::now('Asia/Jakarta')->startOfDay();
        $joinDate = $user->join_date ? Carbon::parse($user->join_date)->startOfDay() : null;
        $defaultShift = $user->division?->shifts()->first();

        foreach ($period as $date) {
            $dateCarbon = Carbon::parse($date)->startOfDay();
            $dateStr = $dateCarbon->toDateString();
            $holiday = $holidays->get($dateStr);
            $attendance = $attendances->get($dateStr);

            $isBeforeJoin = $joinDate && $dateCarbon->lt($joinDate);
            $isWeekend = $dateCarbon->isWeekend();
            $isFuture = $dateCarbon->gt($today);

            // Logika Status Tampilan Akurat
            if ($attendance) {
                $status = $attendance->status; // hadir, telat, alpha, sakit, cuti, dinas
            } elseif ($holiday) {
                $status = 'libur';
            } elseif ($isWeekend) {
                $status = 'libur';
            } elseif ($isBeforeJoin) {
                $status = 'belum_bergabung';
            } elseif ($isFuture) {
                $status = 'belum_berjalan';
            } else {
                // Hari kerja di masa lalu/hari ini tanpa record kehadiran
                $status = $dateCarbon->eq($today) ? 'belum_absen' : 'alpha';
            }

            $currentShift = $attendance?->shift ?? $defaultShift;

            $days[] = [
                'date' => $dateStr,
                'status' => $status,
                'is_holiday' => (bool) $holiday,
                'holiday_name' => $holiday?->name,
                'shift_name' => $currentShift?->name ?? 'Shift Pagi',
                'attendance' => $attendance,
            ];
        }

        return [
            'user' => [
                'id' => $user->id,
                'employee_id' => $user->employee_id,
                'name' => $user->name,
                'role' => $user->role,
            ],
            'month' => $monthStr,
            'days' => $days,
        ];
    }
}
