<?php

namespace App\Http\Requests\Setting;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'checkin_open_before_min' => ['nullable', 'integer', 'min:0', 'max:360'],
            'login_lockout_min' => ['nullable', 'integer', 'min:1', 'max:120'],
            'late_tolerance_min' => ['nullable', 'integer', 'min:0', 'max:180'],
            'checkout_grace_period_min' => ['nullable', 'integer', 'min:0', 'max:720'],
            'max_accuracy_m' => ['nullable', 'numeric', 'min:10', 'max:1000'],
            'annual_leave_quota' => ['nullable', 'integer', 'min:1', 'max:365'],
            'cuti_melahirkan_quota' => ['nullable', 'integer', 'min:1', 'max:365'],
        ];
    }

    public function messages(): array
    {
        return [
            'checkin_open_before_min.integer' => 'Jendela presensi dibuka harus berupa angka menit.',
            'login_lockout_min.integer' => 'Waktu reset gagal login harus berupa angka menit.',
            'late_tolerance_min.integer' => 'Toleransi keterlambatan harus berupa angka menit.',
            'checkout_grace_period_min.integer' => 'Batas waktu absen pulang harus berupa angka menit.',
            'annual_leave_quota.integer' => 'Jatah cuti tahunan harus berupa angka hari.',
            'cuti_melahirkan_quota.integer' => 'Jatah cuti melahirkan harus berupa angka hari.',
        ];
    }
}
