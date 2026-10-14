<?php

namespace App\Http\Requests\Schedule;

use Illuminate\Foundation\Http\FormRequest;

class StoreScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['required', 'exists:users,id'],
            'shift_id' => ['required', 'exists:shifts,id'],
            'date' => ['required', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'user_id.required' => 'User wajib dipilih.',
            'user_id.exists' => 'User tidak ditemukan.',
            'shift_id.required' => 'Shift wajib dipilih.',
            'shift_id.exists' => 'Shift tidak ditemukan.',
            'date.required' => 'Tanggal jadwal wajib diisi.',
            'date.date' => 'Format tanggal tidak valid.',
        ];
    }
}
