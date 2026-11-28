<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('leave_requests', 'spt_number')) {
            Schema::table('leave_requests', function (Blueprint $table) {
                $table->dropColumn('spt_number');
            });
        }
    }

    public function down(): void
    {
        if (!Schema::hasColumn('leave_requests', 'spt_number')) {
            Schema::table('leave_requests', function (Blueprint $table) {
                $table->string('spt_number', 100)->nullable()->after('attachment_path');
            });
        }
    }
};
