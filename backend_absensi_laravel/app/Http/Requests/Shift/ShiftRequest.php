<?php

namespace App\Http\Requests\Shift;

use Illuminate\Foundation\Http\FormRequest;

class ShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'division_id' => ['sometimes', 'exists:divisions,id'],
            'name' => ['required', 'string', 'max:100'],
            'start_time' => ['required', 'date_format:H:i:s,H:i'],
            'end_time' => ['required', 'date_format:H:i:s,H:i'],
            'late_tolerance_min' => ['sometimes', 'integer', 'min:0'],
            'work_days' => ['sometimes', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama shift wajib diisi.',
            'start_time.required' => 'Jam mulai wajib diisi (format HH:mm atau HH:mm:ss).',
            'end_time.required' => 'Jam selesai wajib diisi (format HH:mm atau HH:mm:ss).',
            'late_tolerance_min.min' => 'Toleransi keterlambatan minimal 0 menit.',
        ];
    }
}
