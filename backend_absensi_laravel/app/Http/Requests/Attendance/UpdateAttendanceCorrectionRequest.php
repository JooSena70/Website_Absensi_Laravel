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
            'status' => ['required', 'in:hadir,telat,alpha,alpa,sakit,cuti,dinas'],
            'checkout_status' => ['nullable', 'in:sudah,belum,-'],
            'check_in_time' => ['nullable', 'date_format:H:i', 'required_if:status,telat'],
            'check_out_time' => ['nullable', 'date_format:H:i'],
            'reason' => ['required', 'string', 'max:500'],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Status baru wajib dipilih.',
            'status.in' => 'Status absensi harus salah satu dari: hadir, telat, alpha, sakit, cuti, dinas.',
            'check_in_time.required_if' => 'Jam masuk wajib diisi saat memilih status Terlambat.',
            'check_in_time.date_format' => 'Format jam masuk harus HH:MM.',
            'check_out_time.date_format' => 'Format jam pulang harus HH:MM.',
            'reason.required' => 'Alasan koreksi status wajib diisi.',
            'reason.max' => 'Alasan koreksi maksimal 255 karakter.',
            'note.max' => 'Catatan maksimal 255 karakter.',
        ];
    }
}
