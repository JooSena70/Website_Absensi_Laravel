<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Scheduler B9: Menandai alpa otomatis setiap 15 menit (PRD Tahap B9)
Schedule::command('attendance:mark-absent')->everyFifteenMinutes();

// Reset kuota cuti tahunan pada tanggal ulang tahun bergabung masing-masing karyawan
Schedule::command('leave:reset-anniversary')->timezone('Asia/Jakarta')->dailyAt('00:05');
