<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'division_id' => ['required', 'exists:divisions,id'],
            'join_year' => ['required', 'integer', 'min:2000', 'max:' . (date('Y') + 1)],
            'role' => ['required', 'in:admin,atasan,karyawan'],
            'supervisor_id' => ['nullable', 'exists:users,id'],
            'email' => ['nullable', 'email', 'max:255', 'unique:users,email'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama lengkap wajib diisi.',
            'division_id.required' => 'Divisi wajib dipilih.',
            'division_id.exists' => 'Divisi yang dipilih tidak valid.',
            'join_year.required' => 'Tahun masuk wajib diisi.',
            'join_year.min' => 'Tahun masuk minimal adalah tahun 2000.',
            'role.required' => 'Role wajib dipilih.',
            'role.in' => 'Role harus salah satu dari: admin, atasan, atau karyawan.',
            'supervisor_id.exists' => 'Atasan yang dipilih tidak ditemukan.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar.',
        ];
    }
}
