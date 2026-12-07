<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Schedule;
use App\Models\User;
use App\Services\AbsenceSyncService;
use App\Services\ActivityLogger;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    /**
     * Rekap kehadiran bulanan dalam format JSON (GET /api/reports/monthly).
     * Admin: seluruh karyawan / per divisi. Atasan: hanya bawahan langsung (PRD 5.17).
     */
    public function monthly(Request $request): JsonResponse
    {
        $this->authorizeAccess($request->user());

        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $reportData = $this->buildMonthlyReportData($request, $monthStr);

        return response()->json([
            'month' => $monthStr,
            'total_users' => count($reportData),
            'data' => $reportData,
        ]);
    }

    /**
     * Ekspor rekap kehadiran bulanan ke file CSV (GET /api/reports/monthly/export).
     * Dibuat murni menggunakan fputcsv bawaan PHP tanpa library eksternal (PRD 5.17 & 9.1).
     */
    public function export(Request $request): StreamedResponse
    {
        $this->authorizeAccess($request->user());

        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $reportData = $this->buildMonthlyReportData($request, $monthStr);
        ActivityLogger::log($request->user(), 'Mengekspor', 'Kehadiran', "Laporan Kehadiran Bulanan CSV ({$monthStr})");

        $filename = "laporan-absensi-{$monthStr}.csv";

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $callback = function () use ($reportData) {
            $file = fopen('php://output', 'w');

            // Tambahkan UTF-8 BOM agar Microsoft Excel membuka karakter teks dengan benar
            fprintf($file, chr(0xEF) . chr(0xBB) . chr(0xBF));

            // Baris Header CSV
            fputcsv($file, [
                'No',
                'Nomor Karyawan',
                'Nama Karyawan',
                'Divisi',
                'Role',
                'Hadir',
                'Telat',
                'Alpa',
                'Izin',
                'Sakit',
                'Cuti',
                'Dinas',
                'Total Menit Telat',
                'Disiplin (%)',
            ]);

            // Baris Data Karyawan
            foreach ($reportData as $index => $row) {
                fputcsv($file, [
                    $index + 1,
                    $row['employee_id'],
                    $row['name'],
                    $row['division_name'],
                    ucfirst($row['role']),
                    $row['hadir'],
                    $row['telat'],
                    $row['alpa'],
                    $row['izin'],
                    $row['sakit'],
                    $row['cuti'],
                    $row['dinas'],
                    $row['total_late_minutes'],
                    $row['discipline_rate'],
                ]);
            }

            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Pemeriksaan hak akses: Admin, Super Admin, dan Atasan yang dapat melihat laporan.
     */
    private function authorizeAccess(User $user): void
    {
        if (!in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak. Hanya Admin dan Atasan yang dapat mengakses laporan rekap absensi.');
        }
    }

    /**
     * Helper privat untuk mengumpulkan dan menghitung statistik absensi per karyawan.
     */
    private function buildMonthlyReportData(Request $request, string $monthStr): array
    {
        app(AbsenceSyncService::class)->syncIfDue();

        $auth = $request->user();
        $carbonMonth = Carbon::parse($monthStr, 'Asia/Jakarta');

        // Hitung total hari kerja (Senin - Jumat) dalam bulan terkait
        $startDate = $carbonMonth->copy()->startOfMonth();
        $endDate = $carbonMonth->copy()->endOfMonth();
        $totalWorkingDays = 0;
        $curr = $startDate->copy();
        while ($curr->lte($endDate)) {
            if (!$curr->isWeekend()) {
                $totalWorkingDays++;
            }
            $curr->addDay();
        }

        // Query seluruh akun aktif yang menjadi target laporan
        $usersQuery = User::with(['division:id,code,name', 'officeLocation:id,name'])
            ->whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan'])
            ->where('is_active', true);

        // Atasan hanya melihat bawahan langsung atau divisi sendiri
        if ($auth->role === 'atasan') {
            $usersQuery->where(function ($q) use ($auth) {
                $q->where('supervisor_id', $auth->id)
                   ->orWhere('division_id', $auth->division_id);
            });
        }

        // Filter divisi opsional
        if ($request->filled('division_id')) {
            $usersQuery->where('division_id', $request->division_id);
        }

        // Filter search opsional
        if ($request->filled('search')) {
            $search = $request->search;
            $usersQuery->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $users = $usersQuery->orderBy('division_id')->orderBy('employee_id')->get();
        $userIds = $users->pluck('id');

        // Ambil agregasi absensi untuk seluruh user terkait dalam bulan yang dipilih
        $attendances = Attendance::whereIn('user_id', $userIds)
            ->whereYear('date', $carbonMonth->year)
            ->whereMonth('date', $carbonMonth->month)
            ->select(
                'user_id',
                'status',
                DB::raw('count(*) as count'),
                DB::raw('sum(late_minutes) as total_late_minutes')
            )
            ->groupBy('user_id', 'status')
            ->get();

        $attendancesByUser = $attendances->groupBy('user_id');

        $scheduledActiveByUser = Schedule::whereIn('user_id', $userIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->whereHas('shift', fn ($q) => $q->where('is_off', false))
            ->select('user_id', DB::raw('count(*) as total'))
            ->groupBy('user_id')
            ->pluck('total', 'user_id');

        $usersWithAnySchedule = Schedule::whereIn('user_id', $userIds)
            ->whereBetween('date', [$startDate->toDateString(), $endDate->toDateString()])
            ->distinct()
            ->pluck('user_id')
            ->flip();

        $report = [];

        foreach ($users as $u) {
            $userStats = $attendancesByUser->get($u->id, collect());
            $userTotalDays = $usersWithAnySchedule->has($u->id)
                ? (int) ($scheduledActiveByUser[$u->id] ?? 0)
                : $totalWorkingDays;

            $hadir = (int) ($userStats->firstWhere('status', 'hadir')?->count ?? 0);
            $telat = (int) ($userStats->firstWhere('status', 'telat')?->count ?? 0);
            $alpa  = (int) (($userStats->firstWhere('status', 'alpha')?->count ?? 0) + ($userStats->firstWhere('status', 'alpa')?->count ?? 0));
            $izin  = (int) ($userStats->firstWhere('status', 'izin')?->count ?? 0);
            $sakit = (int) ($userStats->firstWhere('status', 'sakit')?->count ?? 0);
            $cuti  = (int) ($userStats->firstWhere('status', 'cuti')?->count ?? 0);
            $dinas = (int) ($userStats->firstWhere('status', 'dinas')?->count ?? 0);
            $totalLateMinutes = (int) ($userStats->sum('total_late_minutes'));
            $totalHadir = $hadir + $telat;
            $evaluatedDays = $hadir + $telat + $alpa;
            $disciplineRate = $evaluatedDays > 0 ? round(($hadir / $evaluatedDays) * 100, 1) : 0;

            $report[] = [
                'user_id' => $u->id,
                'employee_id' => $u->employee_id,
                'name' => $u->name,
                'role' => $u->role,
                'division_id' => $u->division_id,
                'division_name' => $u->division?->name ?? '-',
                'office_location_name' => $u->officeLocation?->name ?? 'Kantor Pusat',
                'total_hari' => $userTotalDays,
                'hadir' => $hadir,
                'telat' => $telat,
                'total_hadir' => $totalHadir,
                'total_kehadiran' => "{$totalHadir}/{$userTotalDays}",
                'alpa' => $alpa,
                'alpha' => $alpa,
                'izin' => $izin,
                'sakit' => $sakit,
                'cuti' => $cuti,
                'dinas' => $dinas,
                'total_late_minutes' => $totalLateMinutes,
                'discipline_rate' => $disciplineRate,
            ];
        }

        // Pengurutan opsional untuk halaman Peringkat Disiplin & Keterlambatan Bulanan
        $sort = $request->input('sort');
        if ($sort === 'discipline') {
            usort($report, fn ($a, $b) =>
                $b['discipline_rate'] <=> $a['discipline_rate']
                ?: $b['hadir'] <=> $a['hadir']
                ?: $a['total_late_minutes'] <=> $b['total_late_minutes']
                ?: $a['alpa'] <=> $b['alpa']
                ?: strcmp($a['name'], $b['name'])
            );
        } elseif ($sort === 'late') {
            usort($report, fn ($a, $b) =>
                $b['total_late_minutes'] <=> $a['total_late_minutes']
                ?: $b['telat'] <=> $a['telat']
                ?: $b['alpa'] <=> $a['alpa']
                ?: $a['hadir'] <=> $b['hadir']
                ?: strcmp($a['name'], $b['name'])
            );
        }

        return $report;
    }
}
