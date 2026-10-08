<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class ChangePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return 
        [
            'current_password' => 
            [
                'required',
                'string',
            ],

            'password' =>
            [
                'required',
                'string',
                'min:8',
                'regex:/[A-Z]/', //min ada 1 huruf kapital
                'regex:/[0-9]/', //min ada 1 angka
                'confirmed',
                'different:current_password',
            ],
        ];
    }

    public function messages(): array
    {
        return
        [
            'current_password.required' => 'Password saat ini wajib diisi.',
            'password.required' => 'Password baru wajib diisi.',
            'password.min' => 'Password baru minimal 8 karakter.',
            'password.regex' => 'Password baru harus mengandung minimal 1 huruf kapital dan angka.',
            'password.confirmed' => 'Konfirmasi password baru tidak cocok.',
            'password.different' => 'Pastikan password baru tidak sama dengan password saat ini.',   
        ];
    }
}
