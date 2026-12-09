<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AttendanceService
{
    public function __construct(
        protected GeoService $geoService,
        protected ScheduleWindowService $windowService
    ) {}

    /**
     * Memproses Check-in Absensi dengan 9 Rantai Validasi Berurutan (PRD 5.7).
     */
    public function checkIn(User $user, float $latitude, float $longitude, float $accuracy, UploadedFile $photo): Attendance
    {
        $now = Carbon::now('Asia/Jakarta');

        // Validasi 1: Role harus karyawan atau atasan dan berstatus aktif
        if (!in_array($user->role, ['karyawan', 'atasan'])) {
            throw new HttpResponseException(response()->json([
                'message' => 'Akses ditolak. Admin tidak melakukan absensi.',
            ], 403));
        }

        if (!$user->is_active) {
            throw new HttpResponseException(response()->json([
                'message' => 'Akun berstatus nonaktif dan tidak dapat mencatat kehadiran.',
            ], 403));
        }

        // Validasi 2: Hari ini bukan hari libur
        $isHoliday = Holiday::whereDate('date', $now->toDateString())->exists();
        if ($isHoliday) {
            throw new HttpResponseException(response()->json([
                'message' => 'Hari ini hari libur.',
            ], 422));
        }

        // Evaluasi jadwal & jendela shift aktif
        $window = $this->windowService->resolveActiveSchedule($user, $now);

        // Validasi 3: Memiliki jadwal shift aktif (bukan Libur)
        if (!$window['schedule']) {
            throw new HttpResponseException(response()->json([
                'message' => 'Belum ada jadwal, segera hubungi atasan',
            ], 422));
        }

        $schedule = $window['schedule'];
        $shift = $window['shift'];

        if ($window['status'] === 'off' || $shift->is_off) {
            throw new HttpResponseException(response()->json([
                'message' => 'Hari ini jadwal Anda Libur.',
            ], 422));
        }

        // Validasi 4: Belum absen pada jadwal tersebut
        if ($schedule->attendance()->exists()) {
            throw new HttpResponseException(response()->json([
                'message' => 'Anda sudah absen.',
            ], 422));
        }

        // Validasi 5: Waktu server berada di dalam jendela absen
        if ($window['status'] === 'not_yet_open') {
            throw new HttpResponseException(response()->json([
                'message' => $window['message'],
            ], 422));
        }

        if ($window['status'] === 'closed') {
            throw new HttpResponseException(response()->json([
                'message' => $window['message'],
            ], 422));
        }

        // Validasi 6 & 7 sudah ditangani oleh CheckInRequest (file selfie valid & koordinat valid)

        // Validasi 8: Akurasi GPS <= batas akurasi (default 100 m)
        $maxAccuracy = (float) Setting::get('max_accuracy_m', 100);
        if ($accuracy > $maxAccuracy) {
            throw new HttpResponseException(response()->json([
                'message' => "Akurasi GPS terlalu rendah ({$accuracy}m, batas: {$maxAccuracy}m), coba lagi.",
            ], 422));
        }

        // Validasi 9: Jarak ke lokasi kantor <= radius kantor aktif
        $officeResult = $this->geoService->findOffice($latitude, $longitude);
        if (!$officeResult || !$officeResult['is_within_radius']) {
            $distMsg = $officeResult ? " (Jarak Anda: {$officeResult['distance']} m)" : "";
            throw new HttpResponseException(response()->json([
                'message' => 'Anda berada di luar radius kantor.' . $distMsg,
            ], 422));
        }

        // Hitung status Hadir / Telat (PRD 5.8)
        $scheduleDateStr = $schedule->date->toDateString();
        $shiftStartDateTime = Carbon::parse($scheduleDateStr . ' ' . $shift->start_time, 'Asia/Jakarta');
        $toleranceDateTime = $shiftStartDateTime->copy()->addMinutes($shift->late_tolerance_min ?? 0);

        if ($now->lte($toleranceDateTime)) {
            $status = 'hadir';
            $lateMinutes = 0;
        } else {
            $status = 'telat';
            // Selisih menit terhadap jam mulai shift (bukan akhir batas toleransi)
            $lateMinutes = (int) abs($now->diffInMinutes($shiftStartDateTime));
        }

        // Simpan foto selfie ke disk local (storage/app/private/attendance-photos/YYYY/MM/...)
        $year = $now->format('Y');
        $month = $now->format('m');
        $filename = "{$user->id}_" . $now->timestamp . '.' . $photo->getClientOriginalExtension();
        $directory = "attendance-photos/{$year}/{$month}";
        $photoPath = $photo->storeAs($directory, $filename, 'local');

        // Simpan data absensi dalam DB Transaction
        DB::beginTransaction();
        try {
            $attendance = Attendance::create([
                'user_id' => $user->id,
                'schedule_id' => $schedule->id,
                'date' => $schedule->date,
                'status' => $status,
                'checked_in_at' => $now,
                'late_minutes' => $lateMinutes,
                'latitude' => $latitude,
                'longitude' => $longitude,
                'accuracy_m' => $accuracy,
                'distance_m' => $officeResult['distance'],
                'office_location_id' => $officeResult['office']->id,
                'photo_path' => $photoPath,
                'is_manual' => false,
            ]);

            DB::commit();

            return $attendance->load(['schedule.shift', 'user.officeLocation']);
        } catch (\Throwable $e) {
            DB::rollBack();
            // Jika database gagal, hapus file foto yang baru disimpan
            Storage::disk('local')->delete($photoPath);
            throw $e;
        }
    }
}
