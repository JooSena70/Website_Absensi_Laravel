<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monthly_attendance_locks', function (Blueprint $table) {
            $table->id();
            $table->char('month', 7); // Format: YYYY-MM
            $table->foreignId('division_id')->nullable()->constrained('divisions')->cascadeOnDelete();
            $table->boolean('is_locked')->default(true);
            $table->foreignId('locked_by')->constrained('users')->onDelete('cascade');
            $table->dateTime('locked_at')->useCurrent();

            $table->unique(['month', 'division_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_attendance_locks');
    }
};
