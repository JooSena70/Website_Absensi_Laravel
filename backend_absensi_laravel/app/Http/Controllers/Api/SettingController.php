<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Setting\UpdateSettingRequest;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => [
                'checkin_open_before_min' => (int) Setting::get('checkin_open_before_min', 60),
                'max_accuracy_m' => (float) Setting::get('max_accuracy_m', 100),
            ],
        ]);
    }

    public function update(UpdateSettingRequest $request): JsonResponse
    {
        Setting::set('checkin_open_before_min', $request->checkin_open_before_min);
        Setting::set('max_accuracy_m', $request->max_accuracy_m);

        return response()->json([
            'message' => 'Pengaturan berhasil diperbarui.',
            'data' => [
                'checkin_open_before_min' => (int) Setting::get('checkin_open_before_min', 60),
                'max_accuracy_m' => (float) Setting::get('max_accuracy_m', 100),
            ],
        ]);
    }
}
