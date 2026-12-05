<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Facades\Cache;

class AbsenceSyncService
{
    /**
     * Sinkronkan penandaan alpha maksimal sekali per menit pada trafik normal,
     * atau langsung dieksekusi saat pengujian otomatis berjalan.
     */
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
     * Catat status 'alpha' untuk pegawai aktif yang melewati akhir shift tanpa record kehadiran.
     */
    public function sync(?Carbon $asOf = null): int
    {
        $now = ($asOf ? $asOf->copy() : Carbon::now('Asia/Jakarta'))->setTimezone('Asia/Jakarta');
        $today = $now->copy()->startOfDay();
        $windowStart = $today->copy()->subDays(30);

        $users = User::where('is_active', true)
            ->whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan'])
            ->get(['id', 'division_id', 'join_date', 'created_at']);

        if ($users->isEmpty()) {
            return 0;
        }

        $shiftsByDivision = Shift::where('is_active', true)->get()->keyBy('division_id');
        $fallbackShift = $shiftsByDivision->first();
        if (!$fallbackShift) {
            return 0;
        }

        $holidayDates = Holiday::whereDate('date', '>=', $windowStart->toDateString())
            ->whereDate('date', '<=', $today->toDateString())
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->toDateString())
            ->flip();

        $existingByUserDate = Attendance::whereIn('user_id', $users->pluck('id'))
            ->whereDate('date', '>=', $windowStart->toDateString())
            ->whereDate('date', '<=', $today->toDateString())
            ->get(['user_id', 'date'])
            ->mapWithKeys(fn ($att) => [$att->user_id . '|' . Carbon::parse($att->date)->toDateString() => true]);

        $marked = 0;

        foreach ($users as $user) {
            $shift = ($user->division_id ? $shiftsByDivision->get($user->division_id) : null) ?? $fallbackShift;
            $createdAt = $user->created_at ? Carbon::parse($user->created_at)->setTimezone('Asia/Jakarta') : $today;
            $createdDate = $createdAt->copy()->startOfDay();
            $joinDate = $user->join_date ? Carbon::parse($user->join_date)->startOfDay() : $createdDate;

            $effectiveStart = $windowStart->copy();
            if ($joinDate->gt($effectiveStart)) {
                $effectiveStart = $joinDate->copy();
            }
            if ($createdDate->gt($effectiveStart)) {
                $effectiveStart = $createdDate->copy();
            }
            if ($effectiveStart->gt($today)) {
                continue;
            }

            foreach (CarbonPeriod::create($effectiveStart, $today) as $date) {
                $dateCarbon = Carbon::parse($date)->startOfDay();
                if ($dateCarbon->isWeekend()) {
                    continue;
                }

                $dateStr = $dateCarbon->toDateString();
                if ($holidayDates->has($dateStr) || $existingByUserDate->has($user->id . '|' . $dateStr)) {
                    continue;
                }

                $shiftStart = Carbon::parse($dateStr . ' ' . $shift->start_time, 'Asia/Jakarta');
                $shiftEnd = Carbon::parse($dateStr . ' ' . $shift->end_time, 'Asia/Jakarta');
                if ($shiftEnd->lte($shiftStart)) {
                    $shiftEnd->addDay();
                }

                // Akun baru yang dibuat setelah jam kerja selesai pada hari tersebut tidak langsung ditandai alpha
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
                        'status' => 'belum_absen',
                        'checkout_status' => '-',
                        'is_manual' => false,
                    ]
                );

                if ($attendance->wasRecentlyCreated) {
                    $marked++;
                }
            }
        }

        return $marked;
    }
}
