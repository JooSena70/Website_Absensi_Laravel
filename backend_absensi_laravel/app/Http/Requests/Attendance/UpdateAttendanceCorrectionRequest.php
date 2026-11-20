<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceCorrectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:hadir,telat,alpha,alpa,izin,sakit,cuti,dinas'],
            'checkout_status' => ['nullable', 'in:sudah,belum,-'],
            'reason' => ['required', 'string', 'max:500'],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Status baru wajib dipilih.',
            'status.in' => 'Status absensi harus salah satu dari: hadir, telat, alpa, izin, sakit, cuti.',
            'reason.required' => 'Alasan koreksi status wajib diisi.',
            'reason.max' => 'Alasan koreksi maksimal 255 karakter.',
            'note.max' => 'Catatan maksimal 255 karakter.',
        ];
    }
}
