<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Setting\UpdateSettingRequest;
use App\Models\Setting;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => [
                'checkin_open_before_min' => (int) Setting::get('checkin_open_before_min', 45),
                'login_lockout_min' => (int) Setting::get('login_lockout_min', 5),
                'late_tolerance_min' => (int) Setting::get('late_tolerance_min', 15),
                'checkout_grace_period_min' => (int) Setting::get('checkout_grace_period_min', 120),
                'max_accuracy_m' => (float) Setting::get('max_accuracy_m', 100),
            ],
        ]);
    }

    public function update(UpdateSettingRequest $request): JsonResponse
    {
        if ($request->has('checkin_open_before_min')) {
            Setting::set('checkin_open_before_min', $request->checkin_open_before_min, 'Jendela presensi dibuka sebelum (menit)');
        }
        if ($request->has('login_lockout_min')) {
            Setting::set('login_lockout_min', $request->login_lockout_min, 'Gagal login reset (menit)');
        }
        if ($request->has('late_tolerance_min')) {
            Setting::set('late_tolerance_min', $request->late_tolerance_min, 'Toleransi keterlambatan (menit)');
        }
        if ($request->has('checkout_grace_period_min')) {
            Setting::set('checkout_grace_period_min', $request->checkout_grace_period_min, 'Batas waktu absen pulang (menit)');
        }
        if ($request->has('max_accuracy_m')) {
            Setting::set('max_accuracy_m', $request->max_accuracy_m, 'Batas akurasi GPS maksimal (meter)');
        }

        ActivityLogger::log($request->user(), 'Mengubah', 'Pengaturan', 'Aturan Presensi Sistem');

        return response()->json([
            'message' => 'Pengaturan berhasil diperbarui.',
            'data' => [
                'checkin_open_before_min' => (int) Setting::get('checkin_open_before_min', 45),
                'login_lockout_min' => (int) Setting::get('login_lockout_min', 5),
                'late_tolerance_min' => (int) Setting::get('late_tolerance_min', 15),
                'checkout_grace_period_min' => (int) Setting::get('checkout_grace_period_min', 120),
                'max_accuracy_m' => (float) Setting::get('max_accuracy_m', 100),
            ],
        ]);
    }
}
