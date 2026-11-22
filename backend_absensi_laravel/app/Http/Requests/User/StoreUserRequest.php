<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // Jika join_date ada dan join_year belum ada, ekstrak tahun
        if ($this->has('join_date') && !$this->has('join_year')) {
            $year = date('Y', strtotime($this->join_date));
            $this->merge(['join_year' => (int) $year]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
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
            ],
            'role' => ['nullable', 'in:super_admin,admin,atasan,karyawan'],
            'employment_status' => ['nullable', 'in:tetap,kontrak'],
            'join_date' => ['required', 'date'],
            'join_year' => ['nullable', 'integer'],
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
            'join_date.required' => 'Tanggal bergabung wajib diisi.',
            'join_date.date' => 'Format tanggal bergabung tidak valid.',
            'supervisor_id.exists' => 'Atasan langsung harus memiliki peran Atasan dan berada di divisi yang sama.',
        ];
    }
}
