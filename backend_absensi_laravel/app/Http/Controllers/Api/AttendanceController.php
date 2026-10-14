<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\CheckInRequest;
use App\Models\Attendance;
use App\Models\Holiday;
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
     * Cek status kehadiran, jadwal, dan jendela absen hari ini (GET /attendance/today).
     */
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

        $attendances = $query->paginate(20);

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
