<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->route('user') instanceof \App\Models\User 
            ? $this->route('user')->id 
            : $this->route('user');

        return [
            'name' => ['required', 'string', 'max:150'],
            'division_id' => ['required', 'exists:divisions,id'],
            'role' => ['required', 'in:admin,atasan,karyawan'],
            'supervisor_id' => [
                'nullable',
                'exists:users,id',
                'different:' . $userId, // User tidak boleh menjadi atasan bagi dirinya sendiri
            ],
            'email' => [
                'nullable',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($userId),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama lengkap wajib diisi.',
            'division_id.required' => 'Divisi wajib dipilih.',
            'division_id.exists' => 'Divisi yang dipilih tidak valid.',
            'role.required' => 'Role wajib dipilih.',
            'role.in' => 'Role harus salah satu dari: admin, atasan, atau karyawan.',
            'supervisor_id.different' => 'User tidak dapat menjadi atasan bagi dirinya sendiri.',
            'supervisor_id.exists' => 'Atasan yang dipilih tidak ditemukan.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar.',
        ];
    }
}
