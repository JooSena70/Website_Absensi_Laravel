<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Setting\UpdateSettingRequest;
use App\Models\Setting;
use App\Services\ActivityLogger;
use App\Services\LeaveQuotaService;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    private function formattedSettings(): array
    {
        return array_merge([
            'checkin_open_before_min' => (int) Setting::get('checkin_open_before_min', 45),
            'login_lockout_min' => (int) Setting::get('login_lockout_min', 5),
            'late_tolerance_min' => (int) Setting::get('late_tolerance_min', 15),
            'checkout_grace_period_min' => (int) Setting::get('checkout_grace_period_min', 120),
            'max_accuracy_m' => (float) Setting::get('max_accuracy_m', 100),
        ], app(LeaveQuotaService::class)->policy());
    }

    public function index(): JsonResponse
    {
        return response()->json([
            'data' => $this->formattedSettings(),
        ]);
    }

    public function update(UpdateSettingRequest $request): JsonResponse
    {
        $fields = [
            'checkin_open_before_min' => 'Jendela presensi dibuka sebelum (menit)',
            'login_lockout_min' => 'Gagal login reset (menit)',
            'late_tolerance_min' => 'Toleransi keterlambatan (menit)',
            'checkout_grace_period_min' => 'Batas waktu absen pulang (menit)',
            'max_accuracy_m' => 'Batas akurasi GPS maksimal (meter)',
            'annual_leave_quota' => 'Jatah cuti tahunan per tahun (hari)',
            'cuti_melahirkan_quota' => 'Jatah cuti melahirkan (hari)',
        ];

        foreach ($fields as $key => $description) {
            if ($request->has($key) && $request->input($key) !== null) {
                Setting::set($key, $request->input($key), $description);
            }
        }

        $targetLabel = $request->hasAny(['annual_leave_quota', 'cuti_melahirkan_quota'])
            && !$request->hasAny(['checkin_open_before_min', 'login_lockout_min', 'late_tolerance_min', 'checkout_grace_period_min', 'max_accuracy_m'])
            ? 'Aturan Cuti Sistem'
            : 'Aturan Presensi Sistem';

        ActivityLogger::log($request->user(), 'Mengubah', 'Pengaturan', $targetLabel);

        return response()->json([
            'message' => 'Pengaturan berhasil diperbarui.',
            'data' => $this->formattedSettings(),
        ]);
    }
}
