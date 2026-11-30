<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;

class LeaveQuotaService
{
    /**
     * Kebijakan jatah cuti aktif dari tabel settings.
     */
    public function policy(): array
    {
        return [
            'annual_leave_quota' => max(1, (int) Setting::get('annual_leave_quota', 12)),
            'cuti_melahirkan_quota' => max(1, (int) Setting::get('cuti_melahirkan_quota', 90)),
        ];
    }

    /**
     * Reset kuota cuti tahunan sesuai pengaturan saat melewati tanggal ulang tahun bergabung.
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

        $annualQuota = $this->policy()['annual_leave_quota'];
        $yearsWorked = (int) $joinDate->diffInYears($today);
        $latestAnniversary = $joinDate->copy()->addYearsNoOverflow($yearsWorked);

        $lastReset = $user->last_leave_reset_at
            ? Carbon::parse($user->last_leave_reset_at)->startOfDay()
            : null;

        if (!$lastReset) {
            // Jika tepat ulang tahun bergabung hari ini, reset sesuai kebijakan; jika sudah lewat di siklus berjalan, catat tanggalnya tanpa menimpa saldo berjalan
            $payload = ['last_leave_reset_at' => $latestAnniversary->toDateString()];
            if ($latestAnniversary->isSameDay($today)) {
                $payload['annual_leave_balance'] = $annualQuota;
            }
            $user->update($payload);
            $user->refresh();
        } elseif ($lastReset->lt($latestAnniversary)) {
            $user->update([
                'annual_leave_balance' => $annualQuota,
                'last_leave_reset_at' => $latestAnniversary->toDateString(),
            ]);
            $user->refresh();
        }

        return $user;
    }
}
