<?php

namespace App\Http\Requests\Holiday;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class HolidayRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('description') && !$this->has('name')) {
            $this->merge([
                'name' => $this->input('description'),
            ]);
        }
    }

    public function rules(): array
    {
        $holidayId = $this->route('holiday');

        return [
            'date' => [
                'required',
                'date',
                Rule::unique('holidays', 'date')->ignore($holidayId),
            ],
            'name' => ['required', 'string', 'max:150'],
        ];
    }

    public function messages(): array
    {
        return [
            'date.required' => 'Tanggal hari libur wajib diisi.',
            'date.unique' => 'Tanggal libur ini sudah terdaftar.',
            'name.required' => 'Nama / keterangan hari libur wajib diisi.',
        ];
    }
}
