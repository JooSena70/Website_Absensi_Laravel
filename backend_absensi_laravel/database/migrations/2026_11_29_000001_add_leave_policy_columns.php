<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'last_leave_reset_at')) {
            Schema::table('users', function (Blueprint $table) {
                $table->date('last_leave_reset_at')->nullable()->after('annual_leave_balance');
            });

            // Isi tanggal reset terakhir bagi pegawai lama (>= 12 bln) agar saldo berjalan tidak tertimpa sebelum ulang tahun berikutnya
            $today = Carbon::now('Asia/Jakarta')->startOfDay();
            DB::table('users')
                ->whereNotNull('join_date')
                ->get(['id', 'join_date'])
                ->each(function ($row) use ($today) {
                    $joinDate = Carbon::parse($row->join_date)->startOfDay();
                    $years = $joinDate->diffInYears($today);
                    if ($years >= 1) {
                        $latestAnniversary = $joinDate->copy()->addYearsNoOverflow($years);
                        if ($latestAnniversary->lt($today)) {
                            DB::table('users')
                                ->where('id', $row->id)
                                ->update(['last_leave_reset_at' => $latestAnniversary->toDateString()]);
                        }
                    }
                });
        }

        if (!Schema::hasColumn('attendances', 'leave_type_name')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->string('leave_type_name', 50)->nullable()->after('status');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('attendances', 'leave_type_name')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->dropColumn('leave_type_name');
            });
        }

        if (Schema::hasColumn('users', 'last_leave_reset_at')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('last_leave_reset_at');
            });
        }
    }
};
