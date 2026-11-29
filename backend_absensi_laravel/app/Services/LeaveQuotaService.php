<?php

namespace App\Services;

use App\Models\User;
use Carbon\Carbon;

class LeaveQuotaService
{
    /**
     * Reset kuota cuti tahunan menjadi 12 hari saat melewati tanggal ulang tahun bergabung.
     */
    public function syncAnniversaryReset(User $user, ?Carbon $asOf = null): User
    {
        if (!$user->is_active || !$user->join_date) {
            return $user;
        }

        $today = ($asOf ? $asOf->copy() : Carbon::now('Asia/Jakarta'))->startOfDay();
        $joinDate = Carbon::parse($user->join_date)->startOfDay();

        if ($joinDate->copy()->addYear()->gt($today)) {
            return $user;
        }

        $yearsWorked = (int) $joinDate->diffInYears($today);
        $latestAnniversary = $joinDate->copy()->addYearsNoOverflow($yearsWorked);

        $lastReset = $user->last_leave_reset_at
            ? Carbon::parse($user->last_leave_reset_at)->startOfDay()
            : null;

        if (!$lastReset) {
            // Jika tepat ulang tahun bergabung hari ini, reset ke 12; jika ulang tahun sudah lewat di siklus berjalan, catat tanggalnya tanpa menimpa saldo berjalan
            $payload = ['last_leave_reset_at' => $latestAnniversary->toDateString()];
            if ($latestAnniversary->isSameDay($today)) {
                $payload['annual_leave_balance'] = 12;
            }
            $user->update($payload);
            $user->refresh();
        } elseif ($lastReset->lt($latestAnniversary)) {
            $user->update([
                'annual_leave_balance' => 12,
                'last_leave_reset_at' => $latestAnniversary->toDateString(),
            ]);
            $user->refresh();
        }

        return $user;
    }
}
