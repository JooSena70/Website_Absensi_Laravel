<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Attendance\StoreManualAttendanceRequest;
use App\Http\Requests\Attendance\UpdateAttendanceCorrectionRequest;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Schedule;
use App\Services\ActivityLogger;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceAdminController extends Controller
{
    /**
     * Daftar Usulan & Riwayat Koreksi Kehadiran (GET /api/attendance-corrections).
     * Admin/Super Admin melihat semua divisi; Atasan hanya melihat divisinya sendiri.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak.');
        }

        $baseQuery = AttendanceCorrection::query();

        if ($user->role === 'atasan') {
            $baseQuery->whereHas('attendance.user', function ($q) use ($user) {
                $q->where('division_id', $user->division_id)
                  ->orWhere('supervisor_id', $user->id);
            });
        } elseif ($request->filled('division_id')) {
            $baseQuery->whereHas('attendance.user', fn($q) => $q->where('division_id', $request->division_id));
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $baseQuery->where(function ($q) use ($search) {
                $q->whereHas('attendance.user', function ($qu) use ($search) {
                    $qu->where('name', 'like', "%{$search}%")
                       ->orWhere('employee_id', 'like', "%{$search}%");
                })->orWhere('reason', 'like', "%{$search}%");
            });
        }

        $summary = [
            'total' => (clone $baseQuery)->count(),
            'menunggu' => (clone $baseQuery)->where('status', 'menunggu')->count(),
            'disetujui' => (clone $baseQuery)->where('status', 'disetujui')->count(),
            'ditolak' => (clone $baseQuery)->where('status', 'ditolak')->count(),
        ];

        $query = (clone $baseQuery)->with([
            'attendance.user:id,employee_id,name,division_id',
            'attendance.user.division:id,code,name',
            'attendance.shift:id,name,start_time,end_time',
            'correctedByUser:id,employee_id,name,role',
            'approver:id,employee_id,name,role',
        ]);

        if ($request->filled('status') && in_array($request->status, ['menunggu', 'disetujui', 'ditolak'])) {
            $query->where('status', $request->status);
        }

        $paginated = $query
            ->orderByRaw("CASE WHEN status = 'menunggu' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->paginate((int) $request->input('per_page', 15));

        return response()->json([
            'status' => 'success',
            'data' => $paginated->items(),
            'summary' => $summary,
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }
    /**
     * Input Manual Absensi oleh Admin (POST /api/admin/attendances)
     * Contoh: Admin menginput izin, sakit, cuti, atau hadir manual.
     */
    public function store(StoreManualAttendanceRequest $request): JsonResponse
    {
        $schedule = Schedule::with('user')->findOrFail($request->schedule_id);
        if (!$schedule->user || !$schedule->user->is_active) {
            return response()->json([
                'message' => 'Karyawan berstatus nonaktif tidak dapat dicatat kehadirannya.',
            ], 422);
        }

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

        ActivityLogger::log($request->user(), 'Menambah', 'Kehadiran', 'Presensi manual karyawan');

        return response()->json([
            'message' => 'Absensi manual berhasil dicatat.',
            'data' => $attendance->load(['user:id,employee_id,name', 'schedule.shift', 'corrections.admin:id,employee_id,name']),
        ], 201);
    }

    /**
     * Koreksi Status Absensi (PUT /api/admin/attendances/{attendance})
     * Admin/Super Admin: eksekusi langsung.
     * Atasan: membuat usulan koreksi (status menunggu persetujuan Admin).
     */
    public function update(UpdateAttendanceCorrectionRequest $request, Attendance $attendance): JsonResponse
    {
        $user = $request->user();
        if (!in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak.');
        }

        $attendance->loadMissing(['user', 'shift']);
        $newStatus = $request->status === 'alpa' ? 'alpha' : $request->status;
        $now = Carbon::now('Asia/Jakarta');
        [$checkedInAt, $checkedOutAt] = $this->resolveCorrectionTimestamps($request, $attendance, $newStatus);
        $resolvedCheckoutStatus = $checkedOutAt
            ? 'sudah'
            : ($request->checkout_status ?? $attendance->checkout_status);

        // Atasan hanya boleh mengusulkan koreksi untuk bawahan / divisi sendiri
        if ($user->role === 'atasan') {
            $targetUser = $attendance->user;
            if (!$targetUser || ($targetUser->division_id !== $user->division_id && $targetUser->supervisor_id !== $user->id)) {
                return response()->json([
                    'message' => 'Anda hanya dapat mengajukan koreksi untuk pegawai di divisi Anda.',
                ], 403);
            }

            if ($attendance->corrections()->where('status', 'menunggu')->exists()) {
                return response()->json([
                    'message' => 'Sudah ada usulan koreksi yang sedang menunggu persetujuan Admin.',
                ], 422);
            }

            $correction = $this->upsertCorrection($attendance, [
                'attendance_id' => $attendance->id,
                'corrected_by' => $user->id,
                'old_status' => $attendance->status,
                'new_status' => $newStatus,
                'old_checkout_status' => $attendance->checkout_status,
                'new_checkout_status' => $resolvedCheckoutStatus,
                'new_checked_in_at' => $checkedInAt,
                'new_checked_out_at' => $checkedOutAt,
                'reason' => $request->reason,
                'status' => 'menunggu',
                'approved_by' => null,
                'approved_at' => null,
                'rejection_reason' => null,
                'created_at' => $now,
            ]);

            $dateLabel = $attendance->date ? Carbon::parse($attendance->date)->format('d M Y') : '-';
            ActivityLogger::log($user, 'Mengusulkan', 'Kehadiran', "Koreksi {$targetUser->name} ({$dateLabel}) ke {$newStatus}");

            return response()->json([
                'message' => 'Usulan koreksi kehadiran berhasil dikirim ke Admin untuk ditinjau.',
                'pending_approval' => true,
                'data' => $correction->load(['attendance.user.division', 'correctedByUser']),
            ], 201);
        }

        // Admin / Super Admin eksekusi langsung
        return DB::transaction(function () use ($request, $attendance, $newStatus, $user, $now, $checkedInAt, $checkedOutAt, $resolvedCheckoutStatus) {
            $oldStatus = $attendance->status;
            $oldCheckout = $attendance->checkout_status;
            $newCheckout = $resolvedCheckoutStatus;

            // 1. Catat atau perbarui log koreksi (maksimal 1 entri per attendance/tanggal per orang)
            $this->upsertCorrection($attendance, [
                'attendance_id' => $attendance->id,
                'corrected_by' => $user->id,
                'old_status' => $oldStatus,
                'new_status' => $newStatus,
                'old_checkout_status' => $oldCheckout,
                'new_checkout_status' => $newCheckout,
                'new_checked_in_at' => $checkedInAt,
                'new_checked_out_at' => $checkedOutAt,
                'reason' => $request->reason,
                'status' => 'disetujui',
                'approved_by' => $user->id,
                'approved_at' => $now,
                'rejection_reason' => null,
                'created_at' => $now,
            ]);

            // 2. Update data absensi (tanpa menyentuh is_manual agar kuota presensi manual pegawai tetap utuh)
            $attendance->status = $newStatus;
            $attendance->checked_in_at = $checkedInAt;
            $attendance->checked_out_at = $checkedOutAt;
            $attendance->late_minutes = $this->calculateLateMinutes($attendance, $checkedInAt, $newStatus);
            if ($checkedOutAt || $request->filled('checkout_status')) {
                $attendance->checkout_status = $newCheckout;
            }
            $attendance->manual_reason = $request->reason;
            $attendance->verified_by = $user->id;
            $attendance->save();

            $dateLabel = $attendance->date ? Carbon::parse($attendance->date)->format('d M Y') : '-';
            ActivityLogger::log($user, 'Mengubah', 'Kehadiran', "Koreksi {$attendance->user?->name} ({$dateLabel}) menjadi {$newStatus}");

            return response()->json([
                'message' => 'Status absensi berhasil dikoreksi.',
                'pending_approval' => false,
                'data' => $attendance->fresh(['user.division', 'shift', 'corrections.correctedByUser', 'corrections.approver']),
            ]);
        });
    }

    /**
     * Persetujuan / Penolakan Usulan Koreksi Kehadiran oleh Admin / Super Admin
     * (PATCH /api/attendance-corrections/{correction}/approval)
     */
    public function approval(Request $request, AttendanceCorrection $correction): JsonResponse
    {
        $user = $request->user();
        if (!in_array($user->role, ['super_admin', 'admin'])) {
            abort(403, 'Hanya Admin atau Super Admin yang dapat memutuskan usulan koreksi.');
        }

        $validated = $request->validate([
            'status' => 'required|in:disetujui,ditolak',
            'rejection_reason' => 'required_if:status,ditolak|nullable|string|max:500',
        ], [
            'rejection_reason.required_if' => 'Alasan penolakan wajib diisi saat menolak usulan koreksi.',
        ]);

        if ($correction->status !== 'menunggu') {
            return response()->json([
                'message' => 'Usulan koreksi ini sudah diproses sebelumnya.',
            ], 422);
        }

        $now = Carbon::now('Asia/Jakarta');

        return DB::transaction(function () use ($correction, $validated, $user, $now) {
            if ($validated['status'] === 'disetujui') {
                $correction->update([
                    'status' => 'disetujui',
                    'approved_by' => $user->id,
                    'approved_at' => $now,
                    'rejection_reason' => null,
                ]);

                $attendance = $correction->attendance;
                if ($attendance) {
                    $attendance->loadMissing('shift');
                    $attendance->status = $correction->new_status;
                    $attendance->checked_in_at = $correction->new_checked_in_at;
                    $attendance->checked_out_at = $correction->new_checked_out_at;
                    $attendance->late_minutes = $this->calculateLateMinutes(
                        $attendance,
                        $correction->new_checked_in_at,
                        $correction->new_status
                    );
                    if ($correction->new_checkout_status !== null) {
                        $attendance->checkout_status = $correction->new_checkout_status;
                    }
                    $attendance->manual_reason = $correction->reason;
                    $attendance->verified_by = $user->id;
                    $attendance->save();
                }
            } else {
                $correction->update([
                    'status' => 'ditolak',
                    'approved_by' => $user->id,
                    'approved_at' => $now,
                    'rejection_reason' => $validated['rejection_reason'],
                ]);
            }

            $actionLabel = $validated['status'] === 'disetujui' ? 'Menyetujui' : 'Menolak';
            $empName = $correction->attendance?->user?->name ?? '-';
            ActivityLogger::log($user, $actionLabel, 'Kehadiran', "Usulan koreksi {$empName} ({$correction->new_status})");

            return response()->json([
                'message' => $validated['status'] === 'disetujui'
                    ? 'Usulan koreksi disetujui. Data kehadiran telah diperbarui.'
                    : 'Usulan koreksi ditolak.',
                'data' => $correction->fresh(['attendance.user.division', 'correctedByUser', 'approver']),
            ]);
        });
    }

    /**
     * Batalkan Usulan Koreksi yang Masih Menunggu (DELETE /api/attendance-corrections/{correction})
     */
    public function destroy(Request $request, AttendanceCorrection $correction): JsonResponse
    {
        $user = $request->user();
        $isOwner = $correction->corrected_by === $user->id;
        $isAdmin = in_array($user->role, ['super_admin', 'admin']);

        if (!$isOwner && !$isAdmin) {
            abort(403, 'Anda tidak berhak membatalkan usulan koreksi ini.');
        }

        if ($correction->status !== 'menunggu') {
            return response()->json([
                'message' => 'Usulan koreksi yang sudah diproses tidak dapat dibatalkan.',
            ], 422);
        }

        $empName = $correction->attendance?->user?->name ?? '-';
        $correction->delete();
        ActivityLogger::log($user, 'Membatalkan', 'Kehadiran', "Usulan koreksi {$empName}");

        return response()->json([
            'message' => 'Usulan koreksi kehadiran berhasil dibatalkan.',
        ]);
    }

    /**
     * Pastikan hanya ada 1 catatan koreksi per attendance (orang & tanggal yang sama).
     */
    private function upsertCorrection(Attendance $attendance, array $attributes): AttendanceCorrection
    {
        $existing = AttendanceCorrection::where('attendance_id', $attendance->id)
            ->latest('id')
            ->first();

        if ($existing) {
            AttendanceCorrection::where('attendance_id', $attendance->id)
                ->where('id', '!=', $existing->id)
                ->delete();

            unset($attributes['old_status'], $attributes['old_checkout_status']);
            $existing->update($attributes);

            return $existing->fresh();
        }

        return AttendanceCorrection::create($attributes);
    }

    private function resolveCorrectionTimestamps(Request $request, Attendance $attendance, string $newStatus): array
    {
        if (! in_array($newStatus, ['hadir', 'telat'], true)) {
            return [null, null];
        }

        $dateStr = $attendance->date ? Carbon::parse($attendance->date)->toDateString() : Carbon::now('Asia/Jakarta')->toDateString();

        $checkedInAt = $attendance->checked_in_at;
        if ($request->filled('check_in_time')) {
            $checkedInAt = Carbon::parse("{$dateStr} {$request->check_in_time}", 'Asia/Jakarta');
        } elseif ($request->exists('check_in_time')) {
            $checkedInAt = null;
        }

        $checkedOutAt = $attendance->checked_out_at;
        if ($request->filled('check_out_time')) {
            $checkedOutAt = Carbon::parse("{$dateStr} {$request->check_out_time}", 'Asia/Jakarta');
            if ($checkedInAt && $checkedOutAt->lt($checkedInAt)) {
                $checkedOutAt->addDay();
            }
        } elseif ($request->exists('check_out_time')) {
            $checkedOutAt = null;
        }

        return [$checkedInAt, $checkedOutAt];
    }

    private function calculateLateMinutes(Attendance $attendance, ?Carbon $checkedInAt, string $newStatus): int
    {
        if ($newStatus !== 'telat' || ! $checkedInAt || ! $attendance->shift) {
            return 0;
        }

        $dateStr = $attendance->date ? Carbon::parse($attendance->date)->toDateString() : $checkedInAt->copy()->timezone('Asia/Jakarta')->toDateString();
        $shiftStart = Carbon::parse("{$dateStr} {$attendance->shift->start_time}", 'Asia/Jakarta');

        return max(0, (int) $shiftStart->diffInMinutes($checkedInAt->copy()->timezone('Asia/Jakarta'), false));
    }
}
