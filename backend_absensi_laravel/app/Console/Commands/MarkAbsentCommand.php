<?php

namespace App\Console\Commands;

use App\Services\AbsenceSyncService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class MarkAbsentCommand extends Command
{
    /**
     * Nama dan signature command console.
     */
    protected $signature = 'attendance:mark-absent';

    /**
     * Deskripsi command console.
     */
    protected $description = 'Menandai status alpha otomatis untuk pegawai aktif yang telah melewati jam pulang shift tanpa catatan kehadiran.';

    /**
     * Eksekusi command console.
     */
    public function handle(AbsenceSyncService $absenceSyncService): int
    {
        $now = Carbon::now('Asia/Jakarta');
        $markedCount = $absenceSyncService->sync($now);

        $this->info("Selesai pada {$now->toDateTimeString()} WIB. Total ditandai alpha: {$markedCount}");

        return self::SUCCESS;
    }
}
