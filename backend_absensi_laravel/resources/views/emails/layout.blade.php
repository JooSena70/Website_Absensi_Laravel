<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', 'Sistem Presensi Karyawan')</title>
    <style>
        {!! file_get_contents(resource_path('views/emails/email.css')) !!}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>@yield('header_title', 'Sistem Presensi Karyawan')</h1>
        </div>
        <div class="content">
            @yield('content')
        </div>
        <div class="footer">
            &copy; {{ date('Y') }} Sistem Presensi Karyawan. Hak cipta dilindungi undang-undang.
        </div>
    </div>
</body>
</html>
