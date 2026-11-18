<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->date('date');
            $table->foreignId('shift_id')->nullable()->constrained('shifts')->nullOnDelete();
            $table->enum('status', ['hadir', 'telat', 'alpha', 'izin', 'sakit', 'cuti', 'dinas'])->default('alpha');
            $table->dateTime('checked_in_at')->nullable();
            $table->integer('late_minutes')->default(0);
            $table->decimal('checkin_latitude', 10, 7)->nullable();
            $table->decimal('checkin_longitude', 10, 7)->nullable();
            $table->decimal('checkin_accuracy_m', 8, 2)->nullable();
            $table->decimal('checkin_distance_m', 8, 2)->nullable();
            $table->string('checkin_photo_path', 255)->nullable();
            $table->dateTime('checked_out_at')->nullable();
            $table->integer('early_leave_minutes')->default(0);
            $table->enum('checkout_status', ['sudah', 'belum', '-'])->default('-');
            $table->decimal('checkout_latitude', 10, 7)->nullable();
            $table->decimal('checkout_longitude', 10, 7)->nullable();
            $table->decimal('checkout_accuracy_m', 8, 2)->nullable();
            $table->string('checkout_photo_path', 255)->nullable();
            $table->boolean('is_manual')->default(false);
            $table->text('manual_reason')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['user_id', 'date']);
            $table->index(['date', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
    }
};
