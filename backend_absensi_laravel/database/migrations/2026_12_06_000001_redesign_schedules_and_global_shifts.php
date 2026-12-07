<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('shifts', 'division_id')) {
            try {
                Schema::table('shifts', function (Blueprint $table) {
                    $table->dropForeign(['division_id']);
                });
            } catch (\Throwable) {
                // Foreign key mungkin sudah tidak ada pada DB lokal
            }

            Schema::table('shifts', function (Blueprint $table) {
                $table->dropColumn('division_id');
            });
        }

        if (!Schema::hasColumn('shifts', 'is_off')) {
            Schema::table('shifts', function (Blueprint $table) {
                $table->boolean('is_off')->default(false)->after('name');
            });
        }

        Schema::table('shifts', function (Blueprint $table) {
            $table->time('start_time')->nullable()->change();
            $table->time('end_time')->nullable()->change();
        });

        // Pastikan tidak ada nama shift kembar sebelum memasang unique index
        $seen = [];
        foreach (DB::table('shifts')->orderBy('id')->get(['id', 'name']) as $row) {
            $key = mb_strtolower($row->name);
            if (isset($seen[$key])) {
                DB::table('shifts')
                    ->where('id', $row->id)
                    ->update(['name' => "{$row->name} #{$row->id}"]);
            } else {
                $seen[$key] = true;
            }
        }

        try {
            Schema::table('shifts', function (Blueprint $table) {
                $table->unique('name');
            });
        } catch (\Throwable) {
            // Unique index sudah ada
        }

        if (!Schema::hasTable('schedules')) {
            Schema::create('schedules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->date('date');
                $table->foreignId('shift_id')->constrained('shifts')->cascadeOnDelete();
                $table->timestamps();

                $table->unique(['user_id', 'date']);
                $table->index(['date', 'shift_id']);
            });
        }

        if (!Schema::hasColumn('attendances', 'schedule_id')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->foreignId('schedule_id')
                    ->nullable()
                    ->after('shift_id')
                    ->constrained('schedules')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('attendances', 'schedule_id')) {
            try {
                Schema::table('attendances', function (Blueprint $table) {
                    $table->dropForeign(['schedule_id']);
                });
            } catch (\Throwable) {
            }

            Schema::table('attendances', function (Blueprint $table) {
                $table->dropColumn('schedule_id');
            });
        }

        Schema::dropIfExists('schedules');

        try {
            Schema::table('shifts', function (Blueprint $table) {
                $table->dropUnique(['name']);
            });
        } catch (\Throwable) {
        }

        if (Schema::hasColumn('shifts', 'is_off')) {
            Schema::table('shifts', function (Blueprint $table) {
                $table->dropColumn('is_off');
            });
        }

        if (!Schema::hasColumn('shifts', 'division_id')) {
            Schema::table('shifts', function (Blueprint $table) {
                $table->foreignId('division_id')->nullable()->after('id')->constrained('divisions')->cascadeOnDelete();
            });
        }
    }
};
