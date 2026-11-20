<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\StoreManualAttendanceRequest;
use App\Http\Requests\Attendance\UpdateAttendanceCorrectionRequest;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Schedule;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AttendanceAdminController extends Controller
{
    /**
     * Input Manual Absensi oleh Admin (POST /api/admin/attendances)
     * Contoh: Admin menginput izin, sakit, cuti, atau hadir manual.
     */
    public function store(StoreManualAttendanceRequest $request): JsonResponse
    {
        $schedule = Schedule::findOrFail($request->schedule_id);

        $attendance = DB::transaction(function () use ($request, $schedule) {
            $now = Carbon::now('Asia/Jakarta');

            // 1. Buat record absensi manual
            $att = Attendance::create([
                'user_id' => $schedule->user_id,
                'schedule_id' => $schedule->id,
                'date' => $schedule->date,
                'status' => $request->status,
                'checked_in_at' => in_array($request->status, ['hadir', 'telat']) ? $now : null,
                'late_minutes' => 0,
                'latitude' => null,
                'longitude' => null,
                'accuracy_m' => null,
                'distance_m' => null,
                'office_location_id' => null,
                'photo_path' => null,
                'is_manual' => true,
                'note' => $request->note ?? $request->reason,
            ]);

            // 2. Catat riwayat awal pada attendance_corrections (PRD 8.8: old_status null untuk input baru)
            AttendanceCorrection::create([
                'attendance_id' => $att->id,
                'corrected_by' => $request->user()->id,
                'old_status' => null,
                'new_status' => $request->status,
                'reason' => $request->reason,
                'created_at' => $now,
            ]);

            return $att;
        });

        return response()->json([
            'message' => 'Absensi manual berhasil dicatat.',
            'data' => $attendance->load(['user:id,employee_id,name', 'schedule.shift', 'corrections.admin:id,employee_id,name']),
        ], 201);
    }

    /**
     * Koreksi Status Absensi oleh Admin (PUT /api/admin/attendances/{attendance})
     * Mengubah status absensi yang sudah ada dan mencatat riwayat perubahannya.
     */
    public function update(UpdateAttendanceCorrectionRequest $request, Attendance $attendance): JsonResponse
    {
        $newStatus = $request->status === 'alpa' ? 'alpha' : $request->status;

        return DB::transaction(function () use ($request, $attendance, $newStatus) {
            $now = Carbon::now('Asia/Jakarta');
            $oldStatus = $attendance->status;
            $oldCheckout = $attendance->checkout_status;
            $newCheckout = $request->checkout_status ?? $oldCheckout;

            // 1. Catat log koreksi ke attendance_corrections
            AttendanceCorrection::create([
                'attendance_id' => $attendance->id,
                'corrected_by' => $request->user()->id,
                'old_status' => $oldStatus,
                'new_status' => $newStatus,
                'old_checkout_status' => $oldCheckout,
                'new_checkout_status' => $newCheckout,
                'reason' => $request->reason,
                'created_at' => $now,
            ]);

            // 2. Update data absensi
            $attendance->status = $newStatus;
            if ($request->filled('checkout_status')) {
                $attendance->checkout_status = $request->checkout_status;
            }
            $attendance->is_manual = true;
            $attendance->manual_reason = $request->reason;
            $attendance->verified_by = $request->user()->id;
            $attendance->save();

            return response()->json([
                'message' => 'Status absensi berhasil dikoreksi.',
                'data' => $attendance->fresh(['user.division', 'shift', 'corrections.correctedByUser']),
            ]);
        });
    }
}
