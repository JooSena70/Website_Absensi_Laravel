<?php

namespace App\Http\Requests\Division;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DivisionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $division = $this->route('division');
        $divisionId = $division instanceof \App\Models\Division ? $division->id : $division;
        $isUpdate = $this->isMethod('PUT') || $this->isMethod('PATCH');

        return [
            'code' => $isUpdate
                ? ['sometimes', 'string', 'size:2', Rule::unique('divisions', 'code')->ignore($divisionId)]
                : ['required', 'string', 'size:2', 'unique:divisions,code'],
            'name' => ['required', 'string', 'max:100'],
            'leader_id' => ['nullable', 'exists:users,id'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'code.required' => 'Kode divisi wajib diisi.',
            'code.size' => 'Kode divisi harus tepat 2 karakter.',
            'code.unique' => 'Kode divisi sudah digunakan.',
            'name.required' => 'Nama divisi wajib diisi.',
        ];
    }
}
