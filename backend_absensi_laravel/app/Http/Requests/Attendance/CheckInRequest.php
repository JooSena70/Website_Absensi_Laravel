<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

class CheckInRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'numeric', 'min:0'],
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png', 'max:2048'], // Maks 2 MB
        ];
    }

    public function messages(): array
    {
        return [
            'latitude.required' => 'Lokasi tidak valid.',
            'latitude.numeric' => 'Lokasi tidak valid.',
            'latitude.between' => 'Lokasi tidak valid.',
            'longitude.required' => 'Lokasi tidak valid.',
            'longitude.numeric' => 'Lokasi tidak valid.',
            'longitude.between' => 'Lokasi tidak valid.',
            'accuracy.required' => 'Akurasi GPS wajib dikirim.',
            'accuracy.numeric' => 'Format akurasi GPS tidak valid.',
            'photo.required' => 'Selfie wajib diisi.',
            'photo.file' => 'Selfie wajib diisi.',
            'photo.image' => 'Selfie harus berupa gambar.',
            'photo.mimes' => 'Format selfie harus jpg, jpeg, atau png.',
            'photo.max' => 'Ukuran file foto maksimal 2 MB.',
        ];
    }
}
