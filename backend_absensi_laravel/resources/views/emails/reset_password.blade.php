@extends('emails.layout')

@section('title', 'Reset Password')
@section('header_title', 'Reset Password Akun')

@section('content')
    <p>Halo <strong>{{ $user->name }}</strong>,</p>
    <p>Kami menerima permintaan untuk mereset password akun sistem presensi Anda (Nomor Karyawan: <strong>{{ $user->employee_id }}</strong>).</p>

    <p>Silakan klik tombol di bawah ini untuk membuat password baru:</p>

    <div class="btn-wrapper">
        <a href="{{ $resetUrl }}" class="btn btn-danger">Reset Password Saya</a>
    </div>

    <div class="notice notice-info">
        ⏱️ Tautan reset password ini hanya berlaku selama <strong>60 menit</strong>.<br>
        Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini dan password Anda akan tetap aman.
    </div>

    <p class="fallback-link">
        Jika tombol di atas tidak dapat diklik, salin dan buka tautan ini di peramban Anda:<br>
        <a href="{{ $resetUrl }}">{{ $resetUrl }}</a>
    </p>
@endsection
