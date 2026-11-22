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
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($userId),
            ],
            'phone' => ['nullable', 'string', 'max:30'],
            'division_id' => ['required', 'exists:divisions,id'],
            'office_location_id' => ['nullable', 'exists:office_locations,id'],
            'supervisor_id' => [
                'nullable',
                Rule::exists('users', 'id')->where(function ($query) {
                    $query->where('role', 'atasan')
                          ->where('is_active', true);
                    if ($this->filled('division_id')) {
                        $query->where('division_id', $this->division_id);
                    }
                }),
                'different:' . $userId,
            ],
            'role' => ['nullable', 'in:super_admin,admin,atasan,karyawan'],
            'employment_status' => ['nullable', 'in:tetap,kontrak'],
            'join_date' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama lengkap wajib diisi.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar.',
            'division_id.required' => 'Divisi wajib dipilih.',
            'division_id.exists' => 'Divisi yang dipilih tidak valid.',
            'supervisor_id.different' => 'User tidak dapat menjadi atasan bagi dirinya sendiri.',
            'supervisor_id.exists' => 'Atasan langsung harus memiliki peran Atasan dan berada di divisi yang sama.',
        ];
    }
}
