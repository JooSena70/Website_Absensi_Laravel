<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\CheckInRequest;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\User;
use App\Services\AttendanceService;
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
     * Admin: seluruh karyawan. Atasan: bawahan langsung (PRD 5.14).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!in_array($user->role, ['admin', 'atasan'])) {
            abort(403, 'Akses ditolak. Hanya Admin dan Atasan yang dapat melihat daftar absensi tim.');
        }

        $query = Attendance::with([
            'user:id,employee_id,name,division_id,role',
            'user.division:id,code,name',
            'schedule.shift',
            'officeLocation:id,name,latitude,longitude,radius_m',
        ]);

        // Scoping Atasan: hanya melihat bawahan langsung
        if ($user->role === 'atasan') {
            $subordinateIds = User::where('supervisor_id', $user->id)->pluck('id');
            $query->whereIn('user_id', $subordinateIds);
        }

        // Filter tanggal (YYYY-MM-DD)
        if ($request->filled('date')) {
            $query->whereDate('date', $request->date);
        }

        // Filter divisi
        if ($request->filled('division_id')) {
            $query->whereHas('user', function ($q) use ($request) {
                $q->where('division_id', $request->division_id);
            });
        }

        // Filter status kehadiran
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // Search nama atau nomor karyawan
        if ($request->filled('search')) {
            $search = $request->search;
            $query->whereHas('user', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $attendances = $query->orderByDesc('date')
            ->orderByDesc('checked_in_at')
            ->paginate($request->input('per_page', 20));

        return response()->json($attendances);
    }

    /**
     * Detail absensi lengkap dengan GPS, foto, dan log koreksi (GET /api/attendances/{attendance}).
     */
    public function show(Attendance $attendance, Request $request): JsonResponse
    {
        $user = $request->user();

        // Pemeriksaan otorisasi: Admin, Pemilik sendiri, atau Atasan langsung
        $isOwner = $user->id === $attendance->user_id;
        $isAdmin = $user->role === 'admin';
        $isSupervisor = $attendance->user && $attendance->user->supervisor_id === $user->id;

        if (!$isOwner && !$isAdmin && !$isSupervisor) {
            abort(403, 'Akses ditolak. Anda tidak berhak melihat detail absensi ini.');
        }

        $attendance->load([
            'user:id,employee_id,name,division_id,role,supervisor_id',
            'user.division:id,code,name',
            'schedule.shift',
            'officeLocation',
            'corrections.admin:id,employee_id,name',
        ]);

        return response()->json([
            'data' => $attendance,
        ]);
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

        // Otorisasi: Pemilik sendiri, Admin, atau Atasan langsung
        $isOwner = $user->id === $attendance->user_id;
        $isAdmin = $user->role === 'admin';
        $isSupervisor = $attendance->user && $attendance->user->supervisor_id === $user->id;

        if (!$isOwner && !$isAdmin && !$isSupervisor) {
            abort(403, 'Akses ditolak. Anda tidak berhak melihat foto ini.');
        }

        if (!$attendance->photo_path || !Storage::disk('local')->exists($attendance->photo_path)) {
            abort(404, 'File foto tidak ditemukan.');
        }

        return Storage::disk('local')->response($attendance->photo_path);
    }
}
