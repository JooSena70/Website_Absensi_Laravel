<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Division;
use App\Models\LeaveRequest;
use App\Models\User;
use App\Services\AbsenceSyncService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenApi\Attributes as OA;

class DashboardController extends Controller
{
    #[OA\Get(
        path: "/api/dashboard/summary",
        summary: "Agregasi Ringkasan Data Beranda Dashboard",
        description: "Menampilkan Action Center To-Do, 6 KPI Harian, Grafik Tahunan, dan Status Karyawan. Mendukung filter tanggal & divisi (terisolasi otomatis untuk Atasan).",
        security: [["bearerAuth" => []]],
        tags: ["Dashboard"],
        parameters: [
            new OA\Parameter(
                name: "date",
                in: "query",
                description: "Tanggal ringkasan (YYYY-MM-DD)",
                required: false,
                schema: new OA\Schema(type: "string", format: "date", example: "2026-11-18")
            ),
            new OA\Parameter(
                name: "division_id",
                in: "query",
                description: "Filter Divisi (Hanya Super Admin & Admin)",
                required: false,
                schema: new OA\Schema(type: "integer", example: 1)
            ),
        ],
        responses: [
            new OA\Response(
                response: 200,
                description: "Data ringkasan dashboard berhasil didapatkan",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "data", type: "object")
                    ]
                )
            ),
            new OA\Response(response: 401, description: "Unauthenticated")
        ]
    )]
    public function summary(Request $request): JsonResponse
    {
        app(AbsenceSyncService::class)->syncIfDue();

        $currentUser = $request->user();
        $dateStr = $request->filled('date') ? $request->date : Carbon::now('Asia/Jakarta')->toDateString();
        $carbonDate = Carbon::parse($dateStr, 'Asia/Jakarta');
        $year = $carbonDate->year;

        // Tentukan batasan divisi sesuai role (Atasan terisolasi otomatis)
        $divisionId = null;
        if ($currentUser->role === 'atasan') {
            $divisionId = $currentUser->division_id;
        } elseif ($request->filled('division_id') && is_numeric($request->division_id)) {
            $divisionId = (int) $request->division_id;
        }

        // Kueri dasar pegawai aktif dalam lingkup (kecualikan super_admin & admin)
        $usersQuery = User::where('is_active', true)
            ->whereIn('role', ['karyawan', 'atasan']);
        if ($divisionId) {
            $usersQuery->where('division_id', $divisionId);
        }
        $scopedUserIds = $usersQuery->pluck('id');
        $totalAktif = $scopedUserIds->count();

        // 1. Action Center (4 Kartu Mendesak)
        $leaveRequestsPending = LeaveRequest::whereIn('user_id', $scopedUserIds)
            ->where('status', 'menunggu')
            ->count();

        $leaveRequestsTotal = LeaveRequest::whereIn('user_id', $scopedUserIds)->count();
        $leaveRequestsProcessed = LeaveRequest::whereIn('user_id', $scopedUserIds)
            ->whereIn('status', ['disetujui', 'ditolak'])
            ->count();

        $attendancesToday = Attendance::whereIn('user_id', $scopedUserIds)
            ->whereDate('date', $dateStr)
            ->get();

        $hadirCount = $attendancesToday->whereIn('status', ['hadir', 'telat'])->count();
        $manualCount = $attendancesToday->where('is_manual', true)->count();

        // Belum absen pulang: sudah check-in (hadir/telat) namun belum check-out
        $belumPulangCount = $attendancesToday->whereIn('status', ['hadir', 'telat'])
            ->filter(function ($att) {
                return $att->checkout_status === 'belum' || ($att->checked_out_at === null && $att->checkout_status !== 'sudah');
            })
            ->count();

        // Presensi mencurigakan: jarak check-in > 100m dari radius kantor atau akurasi GPS buruk (> 100m)
        $suspiciousCount = $attendancesToday->whereIn('status', ['hadir', 'telat'])
            ->filter(function ($att) {
                return ($att->checkin_distance_m !== null && $att->checkin_distance_m > 100)
                    || ($att->checkin_accuracy_m !== null && $att->checkin_accuracy_m > 100);
            })
            ->count();

        // Usulan koreksi kehadiran dari atasan
        $correctionBaseQuery = AttendanceCorrection::whereHas('attendance', function ($q) use ($scopedUserIds) {
            $q->whereIn('user_id', $scopedUserIds);
        });
        $correctionPending = (clone $correctionBaseQuery)->where('status', 'menunggu')->count();
        $correctionTotal = (clone $correctionBaseQuery)->count();
        $correctionProcessed = (clone $correctionBaseQuery)->whereIn('status', ['disetujui', 'ditolak'])->count();

        $actionCenter = [
            'perizinan' => [
                'pending' => $leaveRequestsPending,
                'total' => $leaveRequestsTotal,
                'processed' => $leaveRequestsProcessed,
            ],
            'presensi_manual' => [
                'count' => $manualCount,
                'hadir_count' => $hadirCount,
            ],
            'belum_absen_pulang' => [
                'count' => $belumPulangCount,
                'hadir_count' => $hadirCount,
            ],
            'usulan_koreksi' => [
                'pending' => $correctionPending,
                'total' => $correctionTotal,
                'processed' => $correctionProcessed,
            ],
            'presensi_mencurigakan' => [
                'count' => $suspiciousCount,
                'hadir_count' => $hadirCount,
            ],
        ];

        // 2. 6 KPI Ringkasan Harian
        $kpiAlpha = $attendancesToday->where('status', 'alpha')->count();
        $kpiHadir = $attendancesToday->where('status', 'hadir')->count();
        $kpiTelat = $attendancesToday->where('status', 'telat')->count();

        $kpiCuti = LeaveRequest::whereIn('user_id', $scopedUserIds)
            ->where('type', 'cuti')
            ->where('status', 'disetujui')
            ->where('start_date', '<=', $dateStr)
            ->where('end_date', '>=', $dateStr)
            ->count();

        $kpiSakit = LeaveRequest::whereIn('user_id', $scopedUserIds)
            ->where('type', 'sakit')
            ->where('status', 'disetujui')
            ->where('start_date', '<=', $dateStr)
            ->where('end_date', '>=', $dateStr)
            ->count();

        $kpiDinas = LeaveRequest::whereIn('user_id', $scopedUserIds)
            ->where('type', 'dinas')
            ->where('status', 'disetujui')
            ->where('start_date', '<=', $dateStr)
            ->where('end_date', '>=', $dateStr)
            ->count();

        $kpi = [
            'alpha' => $kpiAlpha,
            'hadir' => $kpiHadir,
            'terlambat' => $kpiTelat,
            'cuti' => $kpiCuti,
            'sakit' => $kpiSakit,
            'dinas' => $kpiDinas,
            'total_aktif' => $totalAktif,
        ];

        // 3. Grafik Analisis Tahunan (Jan s/d Des)
        $monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        $annualAttendances = Attendance::whereIn('user_id', $scopedUserIds)
            ->whereYear('date', $year)
            ->select('date', 'status')
            ->get();

        $groupedByMonth = $annualAttendances->groupBy(function ($att) {
            return Carbon::parse($att->date)->month;
        });

        $annualChart = [];
        for ($m = 1; $m <= 12; $m++) {
            $monthAtts = $groupedByMonth->get($m, collect());
            $annualChart[] = [
                'month_num' => $m,
                'month' => $monthNames[$m - 1],
                'tepat_waktu' => $monthAtts->where('status', 'hadir')->count(),
                'terlambat' => $monthAtts->where('status', 'telat')->count(),
                'alpha' => $monthAtts->where('status', 'alpha')->count(),
            ];
        }

        // 4. Status Karyawan (Tetap vs Kontrak)
        $tetapCount = User::whereIn('id', $scopedUserIds)->where('employment_status', 'tetap')->count();
        $kontrakCount = User::whereIn('id', $scopedUserIds)->where('employment_status', 'kontrak')->count();
        $persenTetap = $totalAktif > 0 ? (int) round(($tetapCount / $totalAktif) * 100) : 0;
        $persenKontrak = $totalAktif > 0 ? (int) round(($kontrakCount / $totalAktif) * 100) : 0;

        $employeeStatus = [
            'total_aktif' => $totalAktif,
            'tetap' => $tetapCount,
            'kontrak' => $kontrakCount,
            'persen_tetap' => $persenTetap,
            'persen_kontrak' => $persenKontrak,
        ];

        return response()->json([
            'success' => true,
            'message' => 'Ringkasan dashboard berhasil dimuat.',
            'data' => [
                'date' => $dateStr,
                'division_id' => $divisionId,
                'action_center' => $actionCenter,
                'kpi' => $kpi,
                'annual_chart' => $annualChart,
                'employee_status' => $employeeStatus,
            ],
        ]);
    }
}
