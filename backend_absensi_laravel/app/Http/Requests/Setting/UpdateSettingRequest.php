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
            'checkin_open_before_min' => ['required', 'integer', 'min:0', 'max:360'],
            'max_accuracy_m' => ['required', 'numeric', 'min:10', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'checkin_open_before_min.required' => 'Waktu buka jendela check-in wajib diisi.',
            'max_accuracy_m.required' => 'Batas akurasi GPS maksimal wajib diisi.',
        ];
    }
}
