<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_corrections', function (Blueprint $table) {
            $table->dateTime('new_checked_in_at')->nullable()->after('new_checkout_status');
            $table->dateTime('new_checked_out_at')->nullable()->after('new_checked_in_at');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_corrections', function (Blueprint $table) {
            $table->dropColumn(['new_checked_in_at', 'new_checked_out_at']);
        });
    }
};
