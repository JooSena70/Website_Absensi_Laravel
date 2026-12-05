<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->string('status', 30)->default('belum_absen')->change();
        });

        // Ubah status alpha yang sudah tercatat menjadi belum_absen agar diputuskan oleh Admin/Atasan
        DB::table('attendances')
            ->where('status', 'alpha')
            ->update(['status' => 'belum_absen']);
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->string('status', 30)->default('alpha')->change();
        });
    }
};
