<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $latestIds = DB::table('attendance_corrections')
            ->selectRaw('MAX(id) as id')
            ->groupBy('attendance_id')
            ->pluck('id');

        if ($latestIds->isNotEmpty()) {
            DB::table('attendance_corrections')
                ->whereNotIn('id', $latestIds)
                ->delete();
        }
    }

    public function down(): void
    {
        // Tidak ada rollback untuk pembersihan duplikat data.
    }
};
