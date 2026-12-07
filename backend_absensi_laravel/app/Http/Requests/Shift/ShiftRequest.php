<?php

namespace App\Http\Requests\Shift;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $shift = $this->route('shift');
        $shiftId = is_object($shift) ? $shift->id : $shift;
        $requireTimes = Rule::requiredIf(fn () => !$this->boolean('is_off'));

        return [
            'name' => ['required', 'string', 'max:100', Rule::unique('shifts', 'name')->ignore($shiftId)],
            'is_off' => ['sometimes', 'boolean'],
            'start_time' => ['nullable', $requireTimes, 'date_format:H:i:s,H:i'],
            'end_time' => ['nullable', $requireTimes, 'date_format:H:i:s,H:i'],
            'late_tolerance_min' => ['nullable', 'integer', 'min:0'],
            'work_days' => ['sometimes', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama shift wajib diisi.',
            'name.unique' => 'Nama shift sudah terdaftar. Gunakan nama yang unik.',
            'start_time.required' => 'Jam mulai wajib diisi (format HH:mm atau HH:mm:ss).',
            'end_time.required' => 'Jam selesai wajib diisi (format HH:mm atau HH:mm:ss).',
            'late_tolerance_min.min' => 'Toleransi keterlambatan minimal 0 menit.',
        ];
    }
}
