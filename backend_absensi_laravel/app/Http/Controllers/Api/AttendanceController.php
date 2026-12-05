<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\CheckInRequest;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\User;
use App\Services\AbsenceSyncService;
use App\Services\AttendanceService;
use App\Services\ActivityLogger;
use App\Services\ScheduleWindowService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    public function __construct(
        protected AttendanceService $attendanceService,
        protected ScheduleWindowService $windowService
    ) {}

        /**
     * Daftar absensi dengan filter dan scoping role (GET /api/attendances).
     * Admin/Super Admin: seluruh karyawan. Atasan: bawahan/divisi langsung (PRD 5.14).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak. Hanya Admin dan Atasan yang dapat melihat daftar absensi tim.');
        }

        app(AbsenceSyncService::class)->syncIfDue();

        $baseQuery = Attendance::query();

        // Scoping Atasan: melihat bawahan langsung atau divisi sendiri
        if ($user->role === 'atasan') {
            $baseQuery->where(function ($q) use ($user) {
                $q->whereHas('user', function ($qu) use ($user) {
                    $qu->where('supervisor_id', $user->id)
                       ->orWhere('division_id', $user->division_id);
                });
            });
        }

        // Filter tanggal (YYYY-MM-DD)
        if ($request->filled('date')) {
            $baseQuery->whereDate('date', $request->date);
        }

        // Filter divisi
        if ($request->filled('division_id') && in_array($user->role, ['super_admin', 'admin'])) {
            $baseQuery->whereHas('user', function ($q) use ($request) {
                $q->where('division_id', $request->division_id);
            });
        }

        // Search nama atau nomor karyawan
        if ($request->filled('search')) {
            $search = $request->search;
            $baseQuery->whereHas('user', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        // Summary counts untuk filter pills di atas tabel
        $summary = [
            'semua' => (clone $baseQuery)->count(),
            'tepat_waktu' => (clone $baseQuery)->where('status', 'hadir')->count(),
            'terlambat' => (clone $baseQuery)->where('status', 'telat')->count(),
            'belum_absen_pulang' => (clone $baseQuery)->where('checkout_status', 'belum')->count(),
            'presensi_manual' => (clone $baseQuery)->where('is_manual', true)->count(),
            'mencurigakan' => (clone $baseQuery)->whereIn('status', ['hadir', 'telat'])
                ->where(function ($q) {
                    $q->where('checkin_distance_m', '>', 100)
                      ->orWhere('checkin_accuracy_m', '>', 100);
                })->count(),
            'sakit' => (clone $baseQuery)->where('status', 'sakit')->count(),
            'cuti' => (clone $baseQuery)->where('status', 'cuti')->count(),
            'dinas' => (clone $baseQuery)->where('status', 'dinas')->count(),
            'belum_absen' => (clone $baseQuery)->where('status', 'belum_absen')->count(),
            'alpha' => (clone $baseQuery)->where('status', 'alpha')->count(),
        ];

        // Filter status kehadiran
        $query = (clone $baseQuery)->with([
            'user:id,employee_id,name,division_id,role,office_location_id',
            'user.division:id,code,name',
            'user.officeLocation:id,name,latitude,longitude,radius_m',
            'shift',
            'corrections.correctedByUser:id,employee_id,name',
            'corrections.approver:id,employee_id,name',
        ]);

        if ($request->filled('status')) {
            $st = $request->status;
            if ($st === 'tepat_waktu') {
                $query->where('status', 'hadir');
            } elseif ($st === 'terlambat') {
                $query->where('status', 'telat');
            } elseif ($st === 'belum_absen_pulang') {
                $query->where('checkout_status', 'belum');
            } elseif ($st === 'presensi_manual') {
                $query->where('is_manual', true);
            } elseif ($st === 'mencurigakan' || $st === 'suspicious') {
                $query->whereIn('status', ['hadir', 'telat'])
                    ->where(function ($q) {
                        $q->where('checkin_distance_m', '>', 100)
                          ->orWhere('checkin_accuracy_m', '>', 100);
                    });
            } elseif (in_array($st, ['hadir', 'telat', 'belum_absen', 'alpha', 'sakit', 'cuti', 'dinas'])) {
                $query->where('status', $st);
            }
        }

        $attendances = $query->orderByDesc('date')
            ->orderByDesc('checked_in_at')
            ->paginate($request->input('per_page', 10));

        $items = collect($attendances->items())->map(function ($att) {
            $isSuspicious = ($att->checkin_distance_m !== null && $att->checkin_distance_m > 100)
                || ($att->checkin_accuracy_m !== null && $att->checkin_accuracy_m > 100);

            $reasons = [];
            if ($att->checkin_distance_m !== null && $att->checkin_distance_m > 100) {
                $reasons[] = "Jarak {$att->checkin_distance_m}m (>100m)";
            }
            if ($att->checkin_accuracy_m !== null && $att->checkin_accuracy_m > 100) {
                $reasons[] = "Akurasi GPS rendah (±{$att->checkin_accuracy_m}m)";
            }

            $att->is_suspicious = $isSuspicious;
            $att->suspicious_reason = implode(', ', $reasons);
            $att->checkin_photo_url = $att->checkin_photo_path ? asset('storage/' . $att->checkin_photo_path) : null;
            $att->checkout_photo_url = $att->checkout_photo_path ? asset('storage/' . $att->checkout_photo_path) : null;
            return $att;
        });

        return response()->json([
            'status' => 'success',
            'data' => $items,
            'summary' => $summary,
            'pagination' => [
                'current_page' => $attendances->currentPage(),
                'last_page' => $attendances->lastPage(),
                'per_page' => $attendances->perPage(),
                'total' => $attendances->total(),
            ],
        ]);
    }

    /**
     * Detail absensi lengkap dengan GPS, foto, dan log koreksi (GET /api/attendances/{attendance}).
     */
    public function show(Attendance $attendance, Request $request): JsonResponse
    {
        $user = $request->user();

        // Pemeriksaan otorisasi: Admin, Super Admin, Pemilik sendiri, atau Atasan langsung
        $isOwner = $user->id === $attendance->user_id;
        $isAdmin = in_array($user->role, ['admin', 'super_admin']);
        $isSupervisor = $attendance->user && (
            $attendance->user->supervisor_id === $user->id ||
            $attendance->user->division_id === $user->division_id
        );

        if (!$isOwner && !$isAdmin && !$isSupervisor) {
            abort(403, 'Akses ditolak. Anda tidak berhak melihat detail absensi ini.');
        }

        $attendance->load([
            'user:id,employee_id,name,division_id,role,supervisor_id,office_location_id',
            'user.division:id,code,name',
            'user.officeLocation:id,name,latitude,longitude,radius_m',
            'shift',
            'corrections.correctedByUser:id,employee_id,name',
            'corrections.approver:id,employee_id,name',
        ]);

        $isSuspicious = ($attendance->checkin_distance_m !== null && $attendance->checkin_distance_m > 100)
            || ($attendance->checkin_accuracy_m !== null && $attendance->checkin_accuracy_m > 100);

        $reasons = [];
        if ($attendance->checkin_distance_m !== null && $attendance->checkin_distance_m > 100) {
            $reasons[] = "Jarak presensi ({$attendance->checkin_distance_m}m) melebihi batas 100m";
        }
        if ($attendance->checkin_accuracy_m !== null && $attendance->checkin_accuracy_m > 100) {
            $reasons[] = "Akurasi GPS rendah (±{$attendance->checkin_accuracy_m}m)";
        }

        $attendance->is_suspicious = $isSuspicious;
        $attendance->suspicious_reason = implode(', ', $reasons);
        $attendance->checkin_photo_url = $attendance->checkin_photo_path ? asset('storage/' . $attendance->checkin_photo_path) : null;
        $attendance->checkout_photo_url = $attendance->checkout_photo_path ? asset('storage/' . $attendance->checkout_photo_path) : null;

        return response()->json([
            'status' => 'success',
            'data' => $attendance,
        ]);
    }

    /**
     * Ekspor absensi harian ke format CSV (GET /api/attendances/export).
     */
    public function export(Request $request): StreamedResponse
    {
        $user = $request->user();

        if (!in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak.');
        }

        app(AbsenceSyncService::class)->syncIfDue();

        $query = Attendance::with(['user.division', 'user.officeLocation', 'shift']);

        if ($user->role === 'atasan') {
            $query->whereHas('user', function ($qu) use ($user) {
                $qu->where('supervisor_id', $user->id)
                   ->orWhere('division_id', $user->division_id);
            });
        }

        if ($request->filled('date')) {
            $query->whereDate('date', $request->date);
        }

        if ($request->filled('division_id') && in_array($user->role, ['super_admin', 'admin'])) {
            $query->whereHas('user', fn($q) => $q->where('division_id', $request->division_id));
        }

        $records = $query->orderBy('date')->get();
        $dateStr = $request->date ?? Carbon::now('Asia/Jakarta')->toDateString();
        ActivityLogger::log($user, 'Mengekspor', 'Kehadiran', "Kehadiran Harian CSV ({$dateStr})");

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"kehadiran_harian_{$dateStr}.csv\"",
        ];

        return response()->stream(function () use ($records) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF) . chr(0xBB) . chr(0xBF)); // UTF-8 BOM

            fputcsv($handle, [
                'No',
                'NIK',
                'Nama Karyawan',
                'Divisi',
                'Shift',
                'Tanggal',
                'Jam Masuk',
                'Status Masuk',
                'Menit Telat',
                'Jam Pulang',
                'Status Pulang',
                'Presensi Manual',
                'Alasan Manual/Koreksi',
            ]);

            foreach ($records as $index => $row) {
                fputcsv($handle, [
                    $index + 1,
                    $row->user?->employee_id ?? '-',
                    $row->user?->name ?? '-',
                    $row->user?->division?->name ?? '-',
                    $row->shift?->name ?? 'Default',
                    $row->date ? Carbon::parse($row->date)->format('Y-m-d') : '-',
                    $row->checked_in_at ? Carbon::parse($row->checked_in_at)->format('H:i:s') : '-',
                    ucfirst($row->status),
                    $row->late_minutes ?? 0,
                    $row->checked_out_at ? Carbon::parse($row->checked_out_at)->format('H:i:s') : '-',
                    ucfirst($row->checkout_status),
                    $row->is_manual ? 'Aktif' : 'Tidak',
                    $row->manual_reason ?? '-',
                ]);
            }

            fclose($handle);
        }, 200, $headers);
    }

    public function today(Request $request): JsonResponse
    {
        $user = $request->user();
        $now = Carbon::now('Asia/Jakarta');

        $isHoliday = Holiday::where('date', $now->toDateString())->exists();
        $holiday = $isHoliday ? Holiday::where('date', $now->toDateString())->first() : null;

        $window = $this->windowService->resolveActiveSchedule($user, $now);

        // Cek apakah user sudah absen pada jadwal ini
        $attendance = null;
        if ($window['schedule']) {
            $attendance = Attendance::with(['officeLocation', 'schedule.shift'])
                ->where('schedule_id', $window['schedule']->id)
                ->first();
        }

        $canCheckIn = !$isHoliday 
            && in_array($user->role, ['karyawan', 'atasan'])
            && $window['status'] === 'active' 
            && $attendance === null;

        return response()->json([
            'server_time' => $now->toIso8601String(),
            'is_holiday' => $isHoliday,
            'holiday' => $holiday,
            'schedule' => $window['schedule'],
            'shift' => $window['shift'],
            'window' => [
                'status' => $window['status'],
                'message' => $window['message'],
                'window_start' => $window['window_start']?->toIso8601String(),
                'window_end' => $window['window_end']?->toIso8601String(),
            ],
            'attendance' => $attendance,
            'can_check_in' => $canCheckIn,
        ]);
    }

    /**
     * Submit Check-in Absensi (POST /attendance/check-in).
     */
    public function checkIn(CheckInRequest $request): JsonResponse
    {
        $attendance = $this->attendanceService->checkIn(
            $request->user(),
            (float) $request->latitude,
            (float) $request->longitude,
            (float) $request->accuracy,
            $request->file('photo')
        );

        return response()->json([
            'message' => 'Absen berhasil dicatat.',
            'data' => $attendance,
        ], 201);
    }

    /**
     * Riwayat absensi karyawan sendiri (GET /attendance/history?month=YYYY-MM).
     */
    public function history(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Attendance::with(['schedule.shift', 'officeLocation'])
            ->where('user_id', $user->id)
            ->orderByDesc('date');

        if ($request->filled('month')) {
            $month = Carbon::parse($request->month);
            $query->whereYear('date', $month->year)
                  ->whereMonth('date', $month->month);
        }

        $attendances = $query->paginate($request->input('per_page', 50));

        return response()->json($attendances);
    }

    /**
     * Streaming file foto selfie privat berotorisasi (GET /attendances/{attendance}/photo).
     */
    public function photo(Attendance $attendance, Request $request): StreamedResponse
    {
        $user = $request->user();

        // Otorisasi: Pemilik sendiri; Admin/Atasan langsung hanya bila melalui token portal:admin
        $hasAdminPortal = $user->currentAccessToken() === null || $user->tokenCan('portal:admin');
        $isOwner = $user->id === $attendance->user_id;
        $isAdmin = $hasAdminPortal && in_array($user->role, ['admin', 'super_admin']);
        $isSupervisor = $hasAdminPortal && $attendance->user && $attendance->user->supervisor_id === $user->id;

        if (!$isOwner && !$isAdmin && !$isSupervisor) {
            abort(403, 'Akses ditolak. Anda tidak berhak melihat foto ini.');
        }

        if (!$attendance->photo_path || !Storage::disk('local')->exists($attendance->photo_path)) {
            abort(404, 'File foto tidak ditemukan.');
        }

        return Storage::disk('local')->response($attendance->photo_path);
    }
}
