<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Schedule;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class AbsenceSyncService
{
    public function syncIfDue(?Carbon $asOf = null): int
    {
        $now = ($asOf ? $asOf->copy() : Carbon::now('Asia/Jakarta'))->setTimezone('Asia/Jakarta');
        if (app()->runningUnitTests()) {
            return $this->sync($now);
        }

        $cacheKey = 'absence_sync:' . $now->format('Y-m-d-H-i');
        if (Cache::has($cacheKey)) {
            return 0;
        }

        Cache::put($cacheKey, true, 60);

        return $this->sync($now);
    }

    /**
     * Catat status 'belum_absen' untuk pegawai aktif berjadwal aktif yang melewati akhir shift tanpa record kehadiran.
     */
    public function sync(?Carbon $asOf = null): int
    {
        $now = ($asOf ? $asOf->copy() : Carbon::now('Asia/Jakarta'))->setTimezone('Asia/Jakarta');
        $today = $now->copy()->startOfDay();
        $windowStart = $today->copy()->subDays(30);

        $users = User::where('is_active', true)
            ->whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan'])
            ->get(['id', 'join_date', 'created_at'])
            ->keyBy('id');

        if ($users->isEmpty()) {
            return 0;
        }

        $schedules = Schedule::with('shift')
            ->whereIn('user_id', $users->keys())
            ->whereDate('date', '>=', $windowStart->toDateString())
            ->whereDate('date', '<=', $today->toDateString())
            ->whereHas('shift', function ($q) {
                $q->where('is_active', true)->where('is_off', false);
            })
            ->get();

        if ($schedules->isEmpty()) {
            return 0;
        }

        $existingByUserDate = Attendance::whereIn('user_id', $users->keys())
            ->whereDate('date', '>=', $windowStart->toDateString())
            ->whereDate('date', '<=', $today->toDateString())
            ->get(['user_id', 'date'])
            ->mapWithKeys(fn ($att) => [$att->user_id . '|' . Carbon::parse($att->date)->toDateString() => true]);

        $marked = 0;

        foreach ($schedules as $schedule) {
            $user = $users->get($schedule->user_id);
            $shift = $schedule->shift;
            if (!$user || !$shift || !$shift->start_time || !$shift->end_time) {
                continue;
            }

            $dateStr = Carbon::parse($schedule->date)->toDateString();
            if ($existingByUserDate->has($user->id . '|' . $dateStr)) {
                continue;
            }

            $dateCarbon = Carbon::parse($dateStr, 'Asia/Jakarta')->startOfDay();
            $createdAt = $user->created_at ? Carbon::parse($user->created_at)->setTimezone('Asia/Jakarta') : $today;
            $createdDate = $createdAt->copy()->startOfDay();
            $joinDate = $user->join_date ? Carbon::parse($user->join_date)->startOfDay() : $createdDate;

            if ($dateCarbon->lt($joinDate) || $dateCarbon->lt($createdDate)) {
                continue;
            }

            $shiftStart = Carbon::parse($dateStr . ' ' . $shift->start_time, 'Asia/Jakarta');
            $shiftEnd = Carbon::parse($dateStr . ' ' . $shift->end_time, 'Asia/Jakarta');
            if ($shiftEnd->lte($shiftStart)) {
                $shiftEnd->addDay();
            }

            if ($dateCarbon->isSameDay($createdDate) && $createdAt->gt($shiftEnd)) {
                continue;
            }

            if ($now->lte($shiftEnd)) {
                continue;
            }

            $attendance = Attendance::firstOrCreate(
                ['user_id' => $user->id, 'date' => $dateStr],
                [
                    'shift_id' => $shift->id,
                    'schedule_id' => $schedule->id,
                    'status' => 'belum_absen',
                    'checkout_status' => '-',
                    'is_manual' => false,
                ]
            );

            $existingByUserDate->put($user->id . '|' . $dateStr, true);

            if ($attendance->wasRecentlyCreated) {
                $marked++;
            }
        }

        return $marked;
    }
}
