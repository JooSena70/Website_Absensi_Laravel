<?php

namespace App\Http\Requests\Schedule;

use Illuminate\Foundation\Http\FormRequest;

class BatchScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'changes' => ['required', 'array', 'min:1'],
            'changes.*.user_id' => ['required', 'integer', 'exists:users,id'],
            'changes.*.date' => ['required', 'date'],
            'changes.*.shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'reason' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'changes.required' => 'Tidak ada perubahan jadwal yang dikirim.',
            'changes.min' => 'Minimal satu perubahan jadwal diperlukan.',
            'changes.*.user_id.exists' => 'Karyawan tidak ditemukan.',
            'changes.*.shift_id.exists' => 'Template shift tidak ditemukan.',
        ];
    }
}
