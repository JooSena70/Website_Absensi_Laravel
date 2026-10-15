<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Schedule;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /**
     * Ringkasan angka dashboard sesuai role (GET /api/dashboard/summary?date=YYYY-MM-DD).
     */
    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();
        $dateStr = $request->filled('date') ? $request->date : Carbon::now('Asia/Jakarta')->toDateString();
        $carbonDate = Carbon::parse($dateStr, 'Asia/Jakarta');

        $isHoliday = Holiday::where('date', $dateStr)->exists();
        $holiday = $isHoliday ? Holiday::where('date', $dateStr)->first() : null;

        // 1. Dashboard Karyawan: Ringkasan hari ini dan rekap bulanan pribadi (PRD 5.14)
        if ($user->role === 'karyawan') {
            $todaySchedule = Schedule::with('shift')
                ->where('user_id', $user->id)
                ->where('date', $dateStr)
                ->first();

            $todayAttendance = Attendance::with(['officeLocation', 'schedule.shift'])
                ->where('user_id', $user->id)
                ->where('date', $dateStr)
                ->first();

            // Hitung status tampilan hari ini
            if ($todayAttendance) {
                $displayStatus = $todayAttendance->status;
            } elseif ($isHoliday) {
                $displayStatus = 'libur';
            } elseif (!$todaySchedule) {
                $displayStatus = 'tidak ada jadwal';
            } else {
                $displayStatus = 'belum absen';
            }

            // Rekap bulan berjalan untuk karyawan
            $monthlyStats = Attendance::where('user_id', $user->id)
                ->whereYear('date', $carbonDate->year)
                ->whereMonth('date', $carbonDate->month)
                ->select('status', DB::raw('count(*) as count'), DB::raw('sum(late_minutes) as total_late_minutes'))
                ->groupBy('status')
                ->get();

            $monthlyRecap = [
                'month' => $carbonDate->format('Y-m'),
                'hadir' => (int) ($monthlyStats->firstWhere('status', 'hadir')?->count ?? 0),
                'telat' => (int) ($monthlyStats->firstWhere('status', 'telat')?->count ?? 0),
                'alpa' => (int) ($monthlyStats->firstWhere('status', 'alpa')?->count ?? 0),
                'izin' => (int) ($monthlyStats->firstWhere('status', 'izin')?->count ?? 0),
                'sakit' => (int) ($monthlyStats->firstWhere('status', 'sakit')?->count ?? 0),
                'cuti' => (int) ($monthlyStats->firstWhere('status', 'cuti')?->count ?? 0),
                'total_late_minutes' => (int) $monthlyStats->sum('total_late_minutes'),
            ];

            return response()->json([
                'role' => 'karyawan',
                'date' => $dateStr,
                'is_holiday' => $isHoliday,
                'holiday' => $holiday,
                'today' => [
                    'status' => $displayStatus,
                    'schedule' => $todaySchedule,
                    'attendance' => $todayAttendance,
                ],
                'monthly_recap' => $monthlyRecap,
            ]);
        }

        // 2. Dashboard Admin & Atasan: Ringkasan tim/seluruh karyawan (PRD 5.14)
        if ($user->role === 'admin') {
            $scopedUserIds = User::whereIn('role', ['karyawan', 'atasan'])
                ->where('is_active', true)
                ->pluck('id');
        } else {
            // Atasan: hanya bawahan langsung
            $scopedUserIds = User::where('supervisor_id', $user->id)
                ->where('is_active', true)
                ->pluck('id');
        }

        $totalScheduled = Schedule::where('date', $dateStr)
            ->whereIn('user_id', $scopedUserIds)
            ->count();

        $stats = Attendance::where('date', $dateStr)
            ->whereIn('user_id', $scopedUserIds)
            ->select('status', DB::raw('count(*) as count'))
            ->groupBy('status')
            ->pluck('count', 'status')
            ->toArray();

        $hadir = (int) ($stats['hadir'] ?? 0);
        $telat = (int) ($stats['telat'] ?? 0);
        $alpa  = (int) ($stats['alpa'] ?? 0);
        $izin  = (int) ($stats['izin'] ?? 0);
        $sakit = (int) ($stats['sakit'] ?? 0);
        $cuti  = (int) ($stats['cuti'] ?? 0);

        $totalRecorded = $hadir + $telat + $alpa + $izin + $sakit + $cuti;
        $belumAbsen = max(0, $totalScheduled - $totalRecorded);

        return response()->json([
            'role' => $user->role,
            'date' => $dateStr,
            'is_holiday' => $isHoliday,
            'holiday' => $holiday,
            'total_team_members' => count($scopedUserIds),
            'summary' => [
                'total_scheduled' => $totalScheduled,
                'hadir' => $hadir,
                'telat' => $telat,
                'alpa' => $alpa,
                'izin' => $izin,
                'sakit' => $sakit,
                'cuti' => $cuti,
                'belum_absen' => $belumAbsen,
            ],
        ]);
    }
}
