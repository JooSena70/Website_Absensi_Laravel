# Sistem Informasi Absensi Karyawan (Laravel + React)

Aplikasi absensi karyawan berbasis web dengan dua portal terpisah: **Portal Presensi** (untuk seluruh peran) dan **Dashboard Admin** (untuk Super Admin, Admin, dan Atasan).

## Prasyarat

- **PHP** `>= 8.2` dan **Composer**
- **Node.js** (disarankan `>= 18`) dan **npm**
- **MySQL / MariaDB**

---

## 1. Menjalankan Backend (`backend_absensi_laravel`)

```bash
cd backend_absensi_laravel
composer install
```

1. Salin file konfigurasi environment:
   - Linux/macOS: `cp .env.example .env`
   - Windows PowerShell: `Copy-Item .env.example .env`
2. Buat database kosong di MySQL (misalnya `absensi_db`), lalu sesuaikan nilai berikut di `.env`:
   - `DB_CONNECTION=mysql`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=absensi_db`, `DB_USERNAME=root`, `DB_PASSWORD=...`
   - `FRONTEND_URL=http://localhost:5173`
   - Konfigurasi SMTP (`MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`) jika ingin mengaktifkan pengiriman email lupa password dan kredensial akun baru.
3. Generate application key, jalankan migrasi, dan isi data awal:

```bash
php artisan key:generate
php artisan migrate --seed
```

4. Jalankan server API Laravel:

```bash
php artisan serve
```

Backend akan berjalan di `http://localhost:8000`.

---

## 2. Menjalankan Frontend (`frontend_absensi_react`)

Buka terminal baru:

```bash
cd frontend_absensi_react
npm install
```

Pastikan file `.env` ada di dalam `frontend_absensi_react/` dengan isi:

```env
VITE_API_URL=http://localhost:8000/api
```

Jalankan server development Vite:

```bash
npm run dev
```

Frontend akan berjalan di `http://localhost:5173`.

Untuk build produksi:

```bash
npm run build
```

---

## 3. URL Akses & Akun Default Seeder

- **Portal Presensi:** `http://localhost:5173/presensi/login`
- **Portal Dashboard Admin:** `http://localhost:5173/admin/login`

Setelah menjalankan `php artisan migrate --seed`, tersedia 4 akun awal dengan format NIK `01{MMYY}001` s/d `01{MMYY}004` (`MMYY` = bulan & tahun saat seeder dijalankan, atau lihat tabel `users`):

| Peran       | NIK Contoh   | Password Default   |
| ----------- | ------------ | ------------------ |
| Super Admin | `01{MMYY}001` | `SuperAdmin123!`  |
| Admin       | `01{MMYY}002` | `AdminPass123!`   |
| Atasan      | `01{MMYY}003` | `AtasanPass123!`  |
| Karyawan    | `01{MMYY}004` | `KaryawanPass123!`|

---

## 4. Menjalankan Pengujian Otomatis

```bash
cd backend_absensi_laravel
php artisan test
```
