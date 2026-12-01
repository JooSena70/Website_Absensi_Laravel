<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\LeaveQuotaService;
use Illuminate\Console\Command;

class ResetAnniversaryLeaveCommand extends Command
{
    protected $signature = 'leave:reset-anniversary';

    protected $description = 'Mereset kuota cuti tahunan ke 12 hari pada tanggal ulang tahun bergabung masing-masing karyawan aktif.';

    public function handle(LeaveQuotaService $leaveQuotaService): int
    {
        $resetCount = 0;

        User::where('is_active', true)
            ->whereIn('role', ['super_admin', 'admin', 'atasan', 'karyawan'])
            ->whereNotNull('join_date')
            ->cursor()
            ->each(function (User $user) use ($leaveQuotaService, &$resetCount) {
                $before = $user->last_leave_reset_at?->toDateString();
                $leaveQuotaService->syncAnniversaryReset($user);
                if ($user->last_leave_reset_at?->toDateString() !== $before) {
                    $resetCount++;
                }
            });

        $this->info("Reset cuti ulang tahun selesai: {$resetCount} karyawan diperbarui.");

        return self::SUCCESS;
    }
}
