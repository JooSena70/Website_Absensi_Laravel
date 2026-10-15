<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

class StoreManualAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'schedule_id' => ['required', 'exists:schedules,id', 'unique:attendances,schedule_id'],
            'status' => ['required', 'in:hadir,telat,alpa,izin,sakit,cuti'],
            'reason' => ['required', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'schedule_id.required' => 'Jadwal wajib dipilih.',
            'schedule_id.exists' => 'Jadwal tidak ditemukan.',
            'schedule_id.unique' => 'Jadwal ini sudah memiliki data absensi. Silakan gunakan menu koreksi untuk mengubah status.',
            'status.required' => 'Status absensi wajib dipilih.',
            'status.in' => 'Status absensi harus salah satu dari: hadir, telat, alpa, izin, sakit, cuti.',
            'reason.required' => 'Alasan input manual wajib diisi.',
            'reason.max' => 'Alasan maksimal 255 karakter.',
            'note.max' => 'Catatan maksimal 255 karakter.',
        ];
    }
}
