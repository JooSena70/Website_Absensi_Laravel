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

        if (!in_array($auth->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak. Hanya Admin dan Atasan yang dapat melihat ringkasan kalender tim.');
        }

        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $carbonMonth = Carbon::parse($monthStr, 'Asia/Jakarta');

        $startDate = $carbonMonth->copy()->startOfMonth();
        $endDate = $carbonMonth->copy()->endOfMonth();

        // Tentukan user yang masuk dalam cakupan
        if (in_array($auth->role, ['super_admin', 'admin'])) {
            $scopedUserIds = User::whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan'])
                ->where('is_active', true)
                ->pluck('id');
        } else {
            $scopedUserIds = User::where('supervisor_id', $auth->id)
                ->where('is_active', true)
                ->pluck('id');
        }

        // Ambil jadwal kerja aktif (bukan Libur) dalam bulan tersebut
        $schedules = Schedule::whereIn('user_id', $scopedUserIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->whereHas('shift', fn ($q) => $q->where('is_off', false))
            ->get(['date'])
            ->groupBy(fn ($s) => Carbon::parse($s->date)->toDateString())
            ->map(fn ($group) => $group->count())
            ->toArray();

        // Ambil data absensi dalam bulan tersebut, dikelompokkan berdasarkan Y-m-d
        $attendances = Attendance::whereIn('user_id', $scopedUserIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get(['date', 'status']);

        $attendancesByDate = $attendances->groupBy(fn ($a) => Carbon::parse($a->date)->toDateString());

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

            $dayAtts = $attendancesByDate->get($dateStr, collect());
            $statusCounts = $dayAtts->countBy('status');

            $hadir = (int) ($statusCounts['hadir'] ?? 0);
            $telat = (int) ($statusCounts['telat'] ?? 0);
            $alpha = (int) (($statusCounts['alpha'] ?? 0) + ($statusCounts['alpa'] ?? 0));
            $izin  = (int) ($statusCounts['izin'] ?? 0);
            $sakit = (int) ($statusCounts['sakit'] ?? 0);
            $cuti  = (int) ($statusCounts['cuti'] ?? 0);
            $dinas = (int) ($statusCounts['dinas'] ?? 0);
            $recordedBelumAbsen = (int) ($statusCounts['belum_absen'] ?? 0);

            $totalRecorded = $hadir + $telat + $alpha + $izin + $sakit + $cuti + $dinas + $recordedBelumAbsen;
            $belumAbsen = $recordedBelumAbsen + max(0, $totalScheduled - $totalRecorded);

            $calendarDays[] = [
                'date' => $dateStr,
                'is_holiday' => (bool) $holiday,
                'holiday_name' => $holiday?->name,
                'total_scheduled' => $totalScheduled,
                'hadir' => $hadir,
                'telat' => $telat,
                'alpa' => $alpha,
                'alpha' => $alpha,
                'izin' => $izin,
                'sakit' => $sakit,
                'cuti' => $cuti,
                'dinas' => $dinas,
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

        $attendances = Attendance::with(['shift', 'corrections.correctedByUser:id,name'])
            ->where('user_id', $user->id)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($a) => $a->date->toDateString());

        $schedules = Schedule::with('shift')
            ->where('user_id', $user->id)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($s) => Carbon::parse($s->date)->toDateString());

        $holidays = Holiday::whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->get()
            ->keyBy(fn($h) => $h->date->toDateString());

        $period = CarbonPeriod::create($startDate, $endDate);
        $days = [];
        $today = Carbon::now('Asia/Jakarta')->startOfDay();
        $joinDate = $user->join_date ? Carbon::parse($user->join_date)->startOfDay() : null;

        foreach ($period as $date) {
            $dateCarbon = Carbon::parse($date)->startOfDay();
            $dateStr = $dateCarbon->toDateString();
            $holiday = $holidays->get($dateStr);
            $attendance = $attendances->get($dateStr);
            $schedule = $schedules->get($dateStr);
            $scheduledShift = $schedule?->shift;

            $isBeforeJoin = $joinDate && $dateCarbon->lt($joinDate);
            $isFuture = $dateCarbon->gt($today);

            // Logika Status Tampilan berbasis jadwal individu
            if ($attendance) {
                $status = $attendance->status; // hadir, telat, alpha, sakit, cuti, dinas, belum_absen
            } elseif ($scheduledShift && $scheduledShift->is_off) {
                $status = 'libur';
            } elseif ($scheduledShift) {
                if ($isBeforeJoin) {
                    $status = 'belum_bergabung';
                } elseif ($isFuture) {
                    $status = 'belum_berjalan';
                } else {
                    $status = 'belum_absen';
                }
            } else {
                $status = 'libur';
            }

            $currentShift = $attendance?->shift ?? $scheduledShift;

            $days[] = [
                'date' => $dateStr,
                'status' => $status,
                'is_holiday' => (bool) $holiday,
                'holiday_name' => $holiday?->name,
                'shift_name' => $currentShift?->name ?? 'Libur / Off',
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
