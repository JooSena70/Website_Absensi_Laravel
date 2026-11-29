<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Schedule;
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
    protected $description = 'Menandai status alpa otomatis untuk jadwal karyawan yang telah melewati jam shift tanpa melakukan check-in.';

    /**
     * Eksekusi command console.
     */
    public function handle(): int
    {
        $now = Carbon::now('Asia/Jakarta');
        $this->info("Memulai pengecekan alpa otomatis pada: {$now->toDateTimeString()} WIB");

        // Ambil jadwal milik pegawai aktif saja yang belum memiliki record absensi hingga hari ini
        $schedules = Schedule::with(['shift', 'user'])
            ->whereHas('user', fn ($q) => $q->where('is_active', true)->whereIn('role', ['karyawan', 'atasan']))
            ->doesntHave('attendance')
            ->whereDate('date', '<=', $now->toDateString())
            ->whereDate('date', '>=', $now->copy()->subDays(30)->toDateString())
            ->get();

        $markedCount = 0;
        $skippedHolidayCount = 0;

        foreach ($schedules as $schedule) {
            $shift = $schedule->shift;

            if (!$shift || !$schedule->user || !$schedule->user->is_active) {
                continue;
            }

            $scheduleDateStr = $schedule->date->toDateString();

            // 1. Aturan PRD 5.9: Pada hari libur, sistem TIDAK membuat status alpa
            $isHoliday = Holiday::where('date', $scheduleDateStr)->exists();
            if ($isHoliday) {
                $skippedHolidayCount++;
                continue;
            }

            // 2. Hitung batas waktu berakhirnya shift
            if ($shift->isOvernight()) {
                // Shift malam (melewati tengah malam) berakhir pada keesokan harinya
                $shiftEndTime = Carbon::parse($scheduleDateStr . ' ' . $shift->end_time, 'Asia/Jakarta')->addDay();
            } else {
                $shiftEndTime = Carbon::parse($scheduleDateStr . ' ' . $shift->end_time, 'Asia/Jakarta');
            }

            // Jika waktu sekarang belum melewati jam berakhirnya shift, lewati
            if ($now->lte($shiftEndTime)) {
                continue;
            }

            // 3. Buat status alpa secara idempotent (firstOrCreate menjamin tidak ada duplikasi data)
            $attendance = Attendance::firstOrCreate(
                ['schedule_id' => $schedule->id],
                [
                    'user_id' => $schedule->user_id,
                    'date' => $schedule->date,
                    'status' => 'alpa',
                    'checked_in_at' => null,
                    'late_minutes' => 0,
                    'latitude' => null,
                    'longitude' => null,
                    'accuracy_m' => null,
                    'distance_m' => null,
                    'office_location_id' => null,
                    'photo_path' => null,
                    'is_manual' => false,
                    'note' => 'Otomatis dibuat oleh sistem (tidak check-in hingga shift berakhir)',
                ]
            );

            if ($attendance->wasRecentlyCreated) {
                $markedCount++;
                $userName = $schedule->user?->name ?? 'User ID ' . $schedule->user_id;
                $this->line(" - [ALPA] {$userName} | Tanggal: {$scheduleDateStr} | Shift: {$shift->name}");
            }
        }

        $this->info("Pengecekan selesai: {$markedCount} jadwal ditandai alpa, {$skippedHolidayCount} jadwal dilewati karena hari libur.");

        return Command::SUCCESS;
    }
}
