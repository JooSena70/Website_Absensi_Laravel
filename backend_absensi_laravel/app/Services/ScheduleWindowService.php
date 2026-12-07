<?php

namespace App\Services;

use App\Models\Schedule;
use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;

class ScheduleWindowService
{
    /**
     * Menentukan shift dan jendela waktu yang aktif untuk user pada waktu saat ini.
     * Memeriksa jadwal hari kemarin (jika shift malam) dan hari ini (PRD 9.3).
     */
    public function resolveActiveSchedule(User $user, ?Carbon $now = null): array
    {
        $now = $now ? $now->copy()->setTimezone('Asia/Jakarta') : Carbon::now('Asia/Jakarta');
        $openBeforeMin = (int) Setting::get('checkin_open_before_min', 60);

        $todayDate = $now->toDateString();
        $yesterdayDate = $now->copy()->subDay()->toDateString();

        // 1. Periksa jadwal kemarin (apakah ada shift malam yang masih berlangsung)
        $yesterdaySchedule = Schedule::with('shift')
            ->where('user_id', $user->id)
            ->whereDate('date', $yesterdayDate)
            ->first();

        if ($yesterdaySchedule && $yesterdaySchedule->shift && $yesterdaySchedule->shift->isOvernight()) {
            $shift = $yesterdaySchedule->shift;
            $startDateTime = Carbon::parse($yesterdayDate . ' ' . $shift->start_time, 'Asia/Jakarta');
            $windowStart = $startDateTime->copy()->subMinutes($openBeforeMin);
            $windowEnd = Carbon::parse($todayDate . ' ' . $shift->end_time, 'Asia/Jakarta');

            // Jika sekarang berada di dalam jendela shift kemarin dan user belum absen kemarin
            if ($now->between($windowStart, $windowEnd) && !$yesterdaySchedule->attendance()->exists()) {
                return [
                    'schedule' => $yesterdaySchedule,
                    'shift' => $shift,
                    'window_start' => $windowStart,
                    'window_end' => $windowEnd,
                    'status' => 'active',
                    'message' => 'Jendela absen aktif (Shift Malam Kemarin).',
                ];
            }
        }

        // 2. Periksa jadwal hari ini
        $todaySchedule = Schedule::with('shift')
            ->where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

        if (!$todaySchedule || !$todaySchedule->shift) {
            return [
                'schedule' => null,
                'shift' => null,
                'window_start' => null,
                'window_end' => null,
                'status' => 'no_schedule',
                'message' => 'Belum ada jadwal, segera hubungi atasan',
            ];
        }

        $shift = $todaySchedule->shift;
        if ($shift->is_off || !$shift->start_time || !$shift->end_time) {
            return [
                'schedule' => $todaySchedule,
                'shift' => $shift,
                'window_start' => null,
                'window_end' => null,
                'status' => 'off',
                'message' => 'Hari ini jadwal Anda Libur.',
            ];
        }

        $startDateTime = Carbon::parse($todayDate . ' ' . $shift->start_time, 'Asia/Jakarta');
        $windowStart = $startDateTime->copy()->subMinutes($openBeforeMin);

        // Jika shift malam hari ini, jendela berakhir besok pagi
        if ($shift->isOvernight()) {
            $windowEnd = Carbon::parse($now->copy()->addDay()->toDateString() . ' ' . $shift->end_time, 'Asia/Jakarta');
        } else {
            $windowEnd = Carbon::parse($todayDate . ' ' . $shift->end_time, 'Asia/Jakarta');
        }

        if ($now->lt($windowStart)) {
            return [
                'schedule' => $todaySchedule,
                'shift' => $shift,
                'window_start' => $windowStart,
                'window_end' => $windowEnd,
                'status' => 'not_yet_open',
                'message' => "Dibuka {$windowStart->format('H:i')} WIB.",
            ];
        }

        if ($now->gt($windowEnd)) {
            return [
                'schedule' => $todaySchedule,
                'shift' => $shift,
                'window_start' => $windowStart,
                'window_end' => $windowEnd,
                'status' => 'closed',
                'message' => "Absen sudah ditutup. Ditutup pukul {$windowEnd->format('H:i')} WIB.",
            ];
        }

        return [
            'schedule' => $todaySchedule,
            'shift' => $shift,
            'window_start' => $windowStart,
            'window_end' => $windowEnd,
            'status' => 'active',
            'message' => 'Jendela absen aktif.',
        ];
    }
}
