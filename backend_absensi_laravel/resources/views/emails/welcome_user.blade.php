@extends('emails.layout')

@section('title', $isReset ? 'Reset Password Akun' : 'Akun Sistem Absensi Karyawan')
@section('header_title', 'Sistem Presensi Karyawan')

@section('content')
    <p>Halo <strong>{{ $user->name }}</strong>,</p>
    @if ($isReset)
        <p>Password akun presensi Anda telah di-reset oleh Administrator. Berikut adalah kredensial login baru Anda:</p>
    @else
        <p>Akun Anda telah berhasil didaftarkan oleh Administrator. Anda sekarang dapat menggunakan sistem presensi online berbasis lokasi dan foto selfie.</p>
    @endif

    <div class="credential-box">
        <div class="credential-item">
            <span class="credential-label">Nomor Karyawan:</span>
            <span class="credential-value">{{ $user->employee_id }}</span>
        </div>
        <div class="credential-item">
            <span class="credential-label">{{ $isReset ? 'Password Baru:' : 'Password Awal:' }}</span>
            <span class="credential-value">{{ $plainPassword }}</span>
        </div>
    </div>

    <div class="notice notice-warning">
        ⚠️ <strong>Penting:</strong> Demi keamanan akun, Anda <strong>wajib mengganti password</strong> saat pertama kali berhasil login ke dalam sistem.
    </div>

    <div class="btn-wrapper">
        <a href="{{ $loginUrl }}" class="btn btn-primary">Masuk ke Halaman Login</a>
    </div>

    <p class="fallback-link">
        Jika tombol di atas tidak berfungsi, salin dan tempel tautan berikut di peramban Anda:<br>
        <a href="{{ $loginUrl }}">{{ $loginUrl }}</a>
    </p>
@endsection
