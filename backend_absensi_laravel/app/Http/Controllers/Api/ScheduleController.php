<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Schedule\BatchScheduleRequest;
use App\Http\Requests\Schedule\BulkScheduleRequest;
use App\Http\Requests\Schedule\StoreScheduleRequest;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use App\Services\ActivityLogger;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $monthCarbon = Carbon::parse($monthStr, 'Asia/Jakarta');
        $startDate = $monthCarbon->copy()->startOfMonth()->toDateString();
        $endDate = $monthCarbon->copy()->endOfMonth()->toDateString();

        $userQuery = User::with(['division:id,code,name'])
            ->where('is_active', true);

        if ($actor->role === 'atasan') {
            if (!$actor->division_id) {
                $userQuery->whereRaw('1 = 0');
            } else {
                $userQuery->where('role', 'karyawan')
                    ->where('division_id', $actor->division_id);
            }
        } else {
            $userQuery->whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan']);
            if ($request->filled('division_id')) {
                $userQuery->where('division_id', $request->division_id);
            }
            if ($request->filled('role')) {
                $userQuery->where('role', $request->role);
            }
        }

        if ($request->filled('search')) {
            $search = trim($request->search);
            $userQuery->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $users = $userQuery->orderBy('name')->get([
            'id',
            'employee_id',
            'name',
            'division_id',
            'role',
        ]);

        $userIds = $users->pluck('id');

        $schedules = Schedule::with(['shift', 'attendance:id,schedule_id,status,checked_in_at'])
            ->whereIn('user_id', $userIds)
            ->whereBetween('date', [$startDate, $endDate])
            ->orderBy('date')
            ->orderBy('user_id')
            ->get();

        $attendances = Attendance::whereIn('user_id', $userIds)
            ->whereBetween('date', [$startDate, $endDate])
            ->get(['id', 'user_id', 'schedule_id', 'date', 'status', 'leave_type_name', 'checked_in_at'])
            ->map(fn ($att) => [
                'id' => $att->id,
                'user_id' => $att->user_id,
                'schedule_id' => $att->schedule_id,
                'date' => Carbon::parse($att->date)->toDateString(),
                'status' => $att->status,
                'leave_type_name' => $att->leave_type_name,
                'checked_in_at' => $att->checked_in_at,
            ])
            ->values();

        $leaves = LeaveRequest::whereIn('user_id', $userIds)
            ->where('status', 'disetujui')
            ->whereDate('start_date', '<=', $endDate)
            ->whereDate('end_date', '>=', $startDate)
            ->get(['id', 'user_id', 'type', 'leave_type_name', 'start_date', 'end_date'])
            ->map(fn ($lv) => [
                'id' => $lv->id,
                'user_id' => $lv->user_id,
                'type' => $lv->type,
                'leave_type_name' => $lv->leave_type_name,
                'start_date' => Carbon::parse($lv->start_date)->toDateString(),
                'end_date' => Carbon::parse($lv->end_date)->toDateString(),
            ])
            ->values();

        $holidays = Holiday::whereBetween('date', [$startDate, $endDate])
            ->orderBy('date')
            ->get(['id', 'date', 'name'])
            ->map(fn ($h) => [
                'id' => $h->id,
                'date' => Carbon::parse($h->date)->toDateString(),
                'name' => $h->name,
            ])
            ->values();

        $shifts = Shift::where('is_active', true)
            ->orderBy('is_off')
            ->orderBy('start_time')
            ->orderBy('name')
            ->get();

        return response()->json([
            'month' => $monthCarbon->format('Y-m'),
            'data' => $schedules,
            'users' => $users,
            'shifts' => $shifts,
            'attendances' => $attendances,
            'leaves' => $leaves,
            'holidays' => $holidays,
        ]);
    }

    public function batch(BatchScheduleRequest $request): JsonResponse
    {
        $actor = $request->user();
        $changes = $request->validated('changes');
        $reason = trim((string) ($request->validated('reason') ?? ''));
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $userIds = collect($changes)->pluck('user_id')->unique()->values();
        $shiftIds = collect($changes)->pluck('shift_id')->filter()->unique()->values();

        $users = User::whereIn('id', $userIds)->get()->keyBy('id');
        $shifts = Shift::whereIn('id', $shiftIds)->get()->keyBy('id');

        $validatedItems = [];
        foreach ($changes as $item) {
            $targetUser = $users->get($item['user_id']);
            if (!$targetUser) {
                return response()->json(['message' => 'Karyawan tidak ditemukan.'], 404);
            }

            if ($err = $this->checkActorScope($actor, $targetUser)) {
                return $err;
            }

            $dateStr = Carbon::parse($item['date'])->toDateString();
            if ($err = $this->checkPastDateRule($actor, $dateStr, $reason, $today)) {
                return $err;
            }

            $attendance = Attendance::where('user_id', $targetUser->id)
                ->whereDate('date', $dateStr)
                ->first();

            if ($attendance && ($attendance->checked_in_at !== null || $attendance->status !== 'belum_absen')) {
                return response()->json([
                    'message' => "Jadwal {$targetUser->name} tanggal {$dateStr} terkunci karena sudah ada data kehadiran ({$attendance->status}).",
                ], 422);
            }

            $hasApprovedLeave = LeaveRequest::where('user_id', $targetUser->id)
                ->where('status', 'disetujui')
                ->whereDate('start_date', '<=', $dateStr)
                ->whereDate('end_date', '>=', $dateStr)
                ->exists();

            if ($hasApprovedLeave) {
                return response()->json([
                    'message' => "Jadwal {$targetUser->name} tanggal {$dateStr} terkunci karena sudah ada pengajuan izin/cuti/dinas yang disetujui.",
                ], 422);
            }

            $shift = !empty($item['shift_id']) ? $shifts->get($item['shift_id']) : null;
            if (!empty($item['shift_id']) && (!$shift || !$shift->is_active)) {
                return response()->json([
                    'message' => 'Template shift tidak aktif atau tidak ditemukan.',
                ], 422);
            }

            $validatedItems[] = [
                'user' => $targetUser,
                'date' => $dateStr,
                'shift' => $shift,
                'attendance' => $attendance,
            ];
        }

        $savedCount = 0;
        $deletedCount = 0;
        $clearedAbsenceCount = 0;

        DB::transaction(function () use ($validatedItems, &$savedCount, &$deletedCount, &$clearedAbsenceCount) {
            foreach ($validatedItems as $entry) {
                $user = $entry['user'];
                $dateStr = $entry['date'];
                $shift = $entry['shift'];
                $attendance = $entry['attendance'];

                if (!$shift) {
                    $deletedCount += Schedule::where('user_id', $user->id)
                        ->whereDate('date', $dateStr)
                        ->delete();

                    if ($attendance && $attendance->status === 'belum_absen' && $attendance->checked_in_at === null) {
                        $attendance->delete();
                        $clearedAbsenceCount++;
                    }
                    continue;
                }

                $schedule = Schedule::updateOrCreate(
                    ['user_id' => $user->id, 'date' => $dateStr],
                    ['shift_id' => $shift->id]
                );
                $savedCount++;

                if ($attendance && $attendance->status === 'belum_absen' && $attendance->checked_in_at === null) {
                    if ($shift->is_off) {
                        $attendance->delete();
                        $clearedAbsenceCount++;
                    } else {
                        $attendance->update([
                            'shift_id' => $shift->id,
                            'schedule_id' => $schedule->id,
                        ]);
                    }
                }
            }
        });

        $totalAffected = $savedCount + $deletedCount;
        $detail = "Simpan batch jadwal: {$savedCount} ditetapkan, {$deletedCount} dihapus";
        if ($reason !== '') {
            $detail .= " | Alasan masa lalu: {$reason}";
        }
        if ($totalAffected > 0) {
            ActivityLogger::log($actor, 'Mengubah', 'Jadwal', $detail);
        }

        return response()->json([
            'message' => "Jadwal berhasil disimpan ({$savedCount} ditetapkan, {$deletedCount} dikosongkan).",
            'saved_count' => $savedCount,
            'deleted_count' => $deletedCount,
            'cleared_absence_count' => $clearedAbsenceCount,
        ]);
    }

    public function store(StoreScheduleRequest $request): JsonResponse
    {
        $batchReq = BatchScheduleRequest::createFrom($request);
        $batchReq->replace([
            'changes' => [[
                'user_id' => (int) $request->user_id,
                'date' => $request->date,
                'shift_id' => (int) $request->shift_id,
            ]],
            'reason' => $request->input('reason'),
        ]);
        $batchReq->setContainer(app())->validateResolved();

        return $this->batch($batchReq);
    }

    public function bulk(BulkScheduleRequest $request): JsonResponse
    {
        $actor = $request->user();
        $shift = Shift::findOrFail($request->shift_id);
        $startDate = Carbon::parse($request->start_date);
        $endDate = Carbon::parse($request->end_date);
        $weekdaysOnly = $request->boolean('weekdays_only', false);
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $users = User::whereIn('id', $request->user_ids)->get();
        foreach ($users as $targetUser) {
            if ($err = $this->checkActorScope($actor, $targetUser)) {
                return $err;
            }
        }

        if ($startDate->toDateString() < $today) {
            if ($err = $this->checkPastDateRule($actor, $startDate->toDateString(), trim((string) $request->input('reason', '')), $today)) {
                return $err;
            }
        }

        $period = CarbonPeriod::create($startDate, $endDate);
        $assignedCount = 0;
        $skippedCount = 0;

        DB::transaction(function () use ($period, $users, $shift, $weekdaysOnly, &$assignedCount, &$skippedCount) {
            foreach ($period as $date) {
                if ($weekdaysOnly && $date->isWeekend()) {
                    continue;
                }
                $dateString = $date->toDateString();

                foreach ($users as $user) {
                    $hasRealAtt = Attendance::where('user_id', $user->id)
                        ->whereDate('date', $dateString)
                        ->where(function ($q) {
                            $q->whereNotNull('checked_in_at')
                                ->orWhere('status', '!=', 'belum_absen');
                        })
                        ->exists();

                    if ($hasRealAtt) {
                        $skippedCount++;
                        continue;
                    }

                    Schedule::updateOrCreate(
                        ['user_id' => $user->id, 'date' => $dateString],
                        ['shift_id' => $shift->id]
                    );
                    $assignedCount++;
                }
            }
        });

        ActivityLogger::log($actor, 'Menambah', 'Jadwal', "Bulk assign {$shift->name}: {$assignedCount} jadwal");

        return response()->json([
            'message' => "Bulk assign selesai. {$assignedCount} jadwal berhasil ditetapkan.",
            'assigned_count' => $assignedCount,
            'skipped_count' => $skippedCount,
        ]);
    }

    public function destroy(Request $request, Schedule $schedule): JsonResponse
    {
        $actor = $request->user();
        $targetUser = $schedule->user()->firstOrFail();

        if ($err = $this->checkActorScope($actor, $targetUser)) {
            return $err;
        }

        $dateStr = Carbon::parse($schedule->date)->toDateString();
        $today = Carbon::now('Asia/Jakarta')->toDateString();
        $reason = trim((string) $request->input('reason', ''));

        if ($err = $this->checkPastDateRule($actor, $dateStr, $reason, $today)) {
            return $err;
        }

        $attendance = Attendance::where('user_id', $targetUser->id)
            ->whereDate('date', $dateStr)
            ->first();

        if ($attendance && ($attendance->checked_in_at !== null || $attendance->status !== 'belum_absen')) {
            return response()->json([
                'message' => 'Jadwal tidak dapat dihapus karena sudah memiliki data kehadiran.',
            ], 422);
        }

        if ($attendance && $attendance->status === 'belum_absen' && $attendance->checked_in_at === null) {
            $attendance->delete();
        }

        $schedule->delete();
        ActivityLogger::log($actor, 'Menghapus', 'Jadwal', "{$targetUser->name} ({$dateStr})");

        return response()->json(['message' => 'Jadwal berhasil dihapus.']);
    }

    private function checkActorScope(User $actor, User $target): ?JsonResponse
    {
        if ($actor->role === 'atasan') {
            if (!$actor->division_id || $target->role !== 'karyawan' || $target->division_id !== $actor->division_id) {
                return response()->json([
                    'message' => 'Anda hanya dapat mengatur jadwal karyawan di divisi Anda.',
                ], 403);
            }
        }

        return null;
    }

    private function checkPastDateRule(User $actor, string $dateStr, string $reason, string $today): ?JsonResponse
    {
        if ($dateStr >= $today) {
            return null;
        }

        if ($actor->role !== 'super_admin') {
            return response()->json([
                'message' => 'Jadwal masa lalu terkunci. Hanya Super Admin yang dapat mengubahnya.',
            ], 403);
        }

        if ($reason === '') {
            return response()->json([
                'message' => 'Alasan perubahan jadwal masa lalu wajib diisi.',
                'errors' => [
                    'reason' => ['Alasan perubahan jadwal masa lalu wajib diisi.'],
                ],
            ], 422);
        }

        return null;
    }
}
