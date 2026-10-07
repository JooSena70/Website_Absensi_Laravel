# Product Requirements Document (PRD)

## Sistem Absensi Berbasis Lokasi (GPS) dan Selfie

| Item            | Detail                                          |
| --------------- | ----------------------------------------------- |
| Nama Produk     | Website Presensi / Absensi Karyawan             |
| Jenis           | Web Application (internal perusahaan)           |
| Target Pengguna | Karyawan, Atasan, dan Admin/HR perusahaan klien |
| Platform        | Web (responsif, utama diakses dari HP)          |
| Backend         | Laravel 12 (REST API)                           |
| Frontend        | React (Vite)                                    |
| Database        | MySQL                                           |
| Zona Waktu      | Asia/Jakarta (WIB)                              |
| Status          | Perencanaan                                     |
| Versi           | MVP v1.0                                        |

---

## 1. Latar Belakang

Perusahaan klien membutuhkan sistem absensi online yang dapat memastikan karyawan benar-benar hadir di lokasi kerja. Pemastian dilakukan dengan tiga cara: **lokasi GPS dalam radius tertentu**, **foto selfie wajib**, dan **jadwal shift** yang diatur per karyawan per tanggal.

Sistem juga harus menyediakan **dashboard** dan **kalender monitoring** agar admin dan atasan dapat memantau kehadiran, termasuk titik lokasi absen (latitude/longitude).

---

## 2. Tujuan Produk

### Tujuan Utama

Membangun sistem absensi yang hanya mengizinkan karyawan absen **di dalam radius kantor**, **sesuai jadwal shift**, dan **dengan foto selfie**, serta dapat dipantau oleh admin dan atasan.

### Tujuan Tambahan

- Pengaturan absensi (lokasi, radius, shift, jadwal) dapat diubah admin tanpa mengubah kode.
- Seluruh validasi penting (radius, jam, selfie) dilakukan di **backend**, bukan hanya frontend.
- Data kehadiran dapat dipantau berdasarkan role (admin: semua, atasan: tim, karyawan: sendiri).
- Struktur kode rapi sehingga mudah dikembangkan (izin/cuti, lembur, multi-cabang) pada versi berikutnya.

### Di Luar Cakupan MVP

- Check-out / absen pulang (sistem hanya **check-in**).
- Face recognition (verifikasi wajah otomatis).
- Live tracking GPS terus-menerus.
- Pengajuan izin/sakit/cuti oleh karyawan (admin hanya input manual status).
- Lembur dan perhitungan gaji.
- Notifikasi (email/WhatsApp).
- Aplikasi mobile native.
- Desain UI/UX (tahap frontend MVP hanya membangun **sistem/fungsi**).
- HTTPS dan deployment (dikerjakan setelah GPS dan kamera berfungsi).

---

## 3. Keputusan dan Asumsi

| No  | Keputusan                                                                                          |
| --- | -------------------------------------------------------------------------------------------------- |
| 1   | Role: **admin**, **atasan**, **karyawan**                                                          |
| 2   | Tidak ada register publik. Akun dibuat oleh **admin**                                              |
| 3   | Login memakai **nomor karyawan + password**                                                        |
| 4   | Nomor karyawan dibuat otomatis: `KodeDivisi(2) + TahunMasuk(4) + NomorUrut(3)`, contoh `152020001` |
| 5   | Nomor karyawan **permanen** (tidak berubah saat pindah divisi/atasan)                              |
| 6   | Absensi hanya **check-in**, satu kali per hari per karyawan                                        |
| 7   | Selfie **wajib** pada setiap absen, tanpa opsi bypass                                              |
| 8   | Lokasi valid jika berada dalam radius **salah satu** lokasi kantor aktif (MVP umumnya 1 lokasi)    |
| 9   | Satu karyawan memiliki **satu shift per tanggal**                                                  |
| 10  | Shift boleh melewati tengah malam (shift malam)                                                    |
| 11  | Zona waktu **Asia/Jakarta**, waktu acuan adalah **waktu server**                                   |
| 12  | Frontend React dibuat sebagai proyek terpisah dari Laravel                                         |
| 13  | Autentikasi API memakai **Laravel Sanctum (Bearer token)**                                         |

---

## 4. Role dan Hak Akses

| Kemampuan                                                    |   Admin   |   Atasan    | Karyawan |
| ------------------------------------------------------------ | :-------: | :---------: | :------: |
| Login                                                        |     ✓     |      ✓      |    ✓     |
| Absen (check-in)                                             |     ✗     |      ✓      |    ✓     |
| Lihat riwayat & kalender sendiri                             |     ✗     |      ✓      |    ✓     |
| Lihat absensi tim                                            | ✓ (semua) | ✓ (bawahan) |    ✗     |
| Dashboard monitoring                                         | ✓ (semua) | ✓ (bawahan) |    ✗     |
| Kelola user, divisi                                          |     ✓     |      ✗      |    ✗     |
| Kelola shift, jadwal, lokasi, radius, hari libur, pengaturan |     ✓     |      ✗      |    ✗     |
| Koreksi / input manual status absensi                        |     ✓     |      ✗      |    ✗     |
| Laporan rekap                                                |     ✓     | ✓ (bawahan) |    ✗     |
| Ganti password sendiri                                       |     ✓     |      ✓      |    ✓     |

**Catatan:**

- Atasan melihat data karyawan yang `supervisor_id`-nya adalah dirinya.
- Admin pertama dibuat melalui **seeder**, bukan register.

---

## 5. Fitur Produk

### 5.1 Tampilan Tanggal dan Waktu

- Halaman utama menampilkan tanggal dan jam saat ini, contoh: _Selasa, 6 Oktober 2026 — 07:45_.
- Sumber waktu adalah **server** (endpoint `GET /api/server-time`), bukan jam perangkat.
- Frontend mengambil waktu server saat halaman dibuka, lalu menjalankan jam secara lokal berdasarkan selisih (offset) tersebut.

### 5.2 Login dan Manajemen Akun

**Login**

- Input: nomor karyawan, password.
- Pesan error generik: `Nomor karyawan atau password salah`.
- Akun nonaktif (setelah password benar) ditolak dengan pesan `Akun tidak aktif, hubungi admin`.
- Login dibatasi **5 percobaan per menit** (rate limit).
- Token Sanctum dikembalikan; frontend menyertakannya pada setiap request.

**Akun dibuat admin**

- Admin mengisi: nama, divisi, tahun masuk, role, atasan (opsional), email (opsional).
- Sistem membuat **nomor karyawan otomatis** dan **password awal acak** (memenuhi aturan password).
- Password awal ditampilkan **satu kali** kepada admin untuk diserahkan ke karyawan.
- Karyawan **wajib ganti password** saat login pertama (`must_change_password`). Selama belum diganti, endpoint lain ditolak.
- Admin dapat: reset password (membuat password acak baru), menonaktifkan/mengaktifkan akun, mengganti divisi dan atasan.
- Karyawan resign dinonaktifkan, **tidak dihapus** (riwayat absensi tetap ada).

**Pembuatan nomor karyawan**

1. Ambil prefix: `kode divisi` + `tahun masuk` (contoh `15` + `2020` = `152020`).
2. Cari nomor urut terbesar dengan prefix tersebut, tambah 1.
3. Format urut menjadi 3 digit (`001`, `002`, ...).
4. Proses dijalankan dalam **DB transaction** dengan lock agar tidak ada nomor kembar.
5. Kolom `employee_id` bersifat **unique** sebagai pengaman terakhir.

**Aturan password**

| Aturan          | Nilai      |
| --------------- | ---------- |
| Panjang minimal | 8 karakter |
| Huruf kapital   | Minimal 1  |
| Angka           | Minimal 1  |

### 5.3 Divisi

- Admin dapat membuat, mengubah, menonaktifkan divisi.
- Field: kode (2 digit, unik), nama.
- Kode divisi dipakai pada pembuatan nomor karyawan.

### 5.4 Lokasi Kantor dan Radius

- Admin mengatur titik lokasi kantor: nama, latitude, longitude, radius (meter).
- Radius yang disarankan: **50–200 meter** (GPS dalam gedung bisa melenceng 10–50 m). Nilai awal: 100 m.
- Absen valid jika jarak ke **salah satu lokasi aktif** ≤ radius lokasi tersebut.

### 5.5 Shift

- Admin membuat daftar shift: nama, jam mulai, jam selesai, toleransi telat (menit).
- Contoh: `Pagi 07:00 – 17:00`, toleransi 15 menit.
- Jika jam selesai ≤ jam mulai (contoh `22:00 – 06:00`), shift dianggap **melewati tengah malam**; jam selesai berada pada hari berikutnya.
- Shift yang sudah dipakai di jadwal tidak boleh dihapus (hanya dinonaktifkan).

### 5.6 Jadwal Shift per Karyawan per Tanggal

- Setiap karyawan/atasan memiliki **satu shift per tanggal** (unique `user_id + date`).
- Admin dapat:
  - Menetapkan shift untuk satu user pada satu tanggal.
  - **Bulk assign**: beberapa user × rentang tanggal × satu shift (opsional: hanya hari kerja Senin–Jumat).
  - Mengubah atau menghapus jadwal.
- Jadwal yang sudah memiliki data absensi tidak boleh dihapus; hanya boleh diubah oleh koreksi admin.
- Tanggal yang berupa **hari libur** tetap dapat dijadwalkan, tetapi aturan hari libur (5.9) berlaku.

### 5.7 Absensi (Check-in)

Karyawan/atasan melakukan absen dengan **GPS + selfie**.

**Data yang dikirim frontend**

- `latitude`, `longitude`, `accuracy` (meter)
- `photo` (selfie dari kamera)

**Cara mendapatkan GPS**

- Frontend memakai Geolocation API browser (`navigator.geolocation.getCurrentPosition` dengan `enableHighAccuracy: true`).
- Membutuhkan izin lokasi dari pengguna. Di production membutuhkan **HTTPS** (di `localhost` tetap berjalan).

**Selfie**

- Diambil langsung dari kamera depan (`getUserMedia`, `facingMode: "user"`).
- **Tidak ada upload dari galeri.**
- Ada preview dan tombol ulangi sebelum kirim.
- Foto dikompres di frontend (sisi terpanjang ±800 px) sebelum dikirim.

**Validasi backend (berurutan, gagal di salah satu = absen ditolak)**

| No  | Pemeriksaan                                            | Pesan jika gagal                      |
| --- | ------------------------------------------------------ | ------------------------------------- |
| 1   | Role harus `karyawan` atau `atasan`                    | Akses ditolak                         |
| 2   | Hari ini bukan hari libur                              | Hari ini hari libur                   |
| 3   | Karyawan memiliki jadwal shift pada hari tersebut      | Belum ada jadwal shift hari ini       |
| 4   | Belum absen pada jadwal tersebut                       | Anda sudah absen                      |
| 5   | Waktu server berada di dalam **jendela absen**         | Absen belum dibuka / sudah ditutup    |
| 6   | Foto selfie ada, berformat jpg/jpeg/png, maksimal 2 MB | Selfie wajib diisi                    |
| 7   | Latitude/longitude valid                               | Lokasi tidak valid                    |
| 8   | Akurasi GPS ≤ batas akurasi (default 100 m)            | Akurasi GPS terlalu rendah, coba lagi |
| 9   | Jarak ke lokasi kantor (Haversine) ≤ radius            | Anda berada di luar radius kantor     |

**Jika valid:**

1. Foto disimpan pada storage **private**.
2. Data absensi disimpan (status, waktu, koordinat, akurasi, jarak, path foto, lokasi kantor yang cocok).
3. Seluruh proses dalam satu transaction; jika penyimpanan foto gagal, absen dibatalkan.

### 5.8 Status Absensi

| Status  | Arti              | Cara terbentuk                                                    |
| ------- | ----------------- | ----------------------------------------------------------------- |
| `hadir` | Absen tepat waktu | Check-in ≤ jam mulai + toleransi                                  |
| `telat` | Absen terlambat   | Check-in > jam mulai + toleransi (dicatat `late_minutes`)         |
| `alpa`  | Tidak absen       | Dibuat otomatis oleh sistem setelah shift berakhir tanpa check-in |
| `izin`  | Izin              | Diinput manual oleh admin                                         |
| `sakit` | Sakit             | Diinput manual oleh admin                                         |
| `cuti`  | Cuti              | Diinput manual oleh admin                                         |

**Status tampilan (tidak disimpan, dihitung saat ditampilkan):**

- `belum absen`: ada jadwal, shift belum berakhir, belum ada data absensi.
- `libur`: tanggal terdapat pada tabel hari libur.
- `tidak ada jadwal`: tidak ada jadwal shift pada tanggal tersebut.

**Aturan telat:**

- `late_minutes` = selisih menit antara waktu check-in dan **jam mulai shift** (bukan akhir toleransi).
- Contoh: shift 07:00, toleransi 15 menit. Check-in 07:10 → `hadir`. Check-in 07:20 → `telat` (20 menit).

### 5.9 Hari Libur

- Admin mengelola daftar hari libur: tanggal (unik), keterangan.
- Pada hari libur: absen **ditolak** dan sistem **tidak membuat status alpa**.
- Kalender menampilkan hari libur.

### 5.10 Jendela Absen

- Check-in dibuka **60 menit sebelum jam mulai shift** (nilai dapat diubah admin pada pengaturan).
- Check-in ditutup pada **jam selesai shift**.
- Untuk shift malam, jendela tetap berlaku setelah lewat tengah malam. Sistem harus memeriksa jadwal **kemarin dan hari ini** saat menentukan shift yang sedang aktif.
- Absen di luar jendela ditolak.

### 5.11 Karyawan Tanpa Jadwal

- Karyawan **tidak dapat absen** dan menerima pesan `Belum ada jadwal shift hari ini`.
- Sistem **tidak membuat alpa** untuk tanggal tanpa jadwal.
- Pada kalender, tanggal tersebut berstatus `tidak ada jadwal`.

### 5.12 Alpa Otomatis (Scheduled Job)

- Command Laravel `attendance:mark-absent` dijalankan **setiap 15 menit** oleh scheduler.
- Proses: untuk setiap jadwal yang jam selesai shift-nya sudah lewat, tidak ada data absensi, dan bukan hari libur → buat data absensi berstatus `alpa`.
- Command harus **idempotent** (aman dijalankan berulang, tidak membuat data ganda).
- Development: `php artisan schedule:work`. Production: cron `* * * * * php artisan schedule:run`.

### 5.13 Koreksi dan Input Manual oleh Admin

- Admin dapat membuat atau mengubah data absensi (misal ubah `alpa` menjadi `hadir`, atau input `izin`/`sakit`/`cuti`).
- **Alasan wajib diisi.**
- Setiap perubahan dicatat pada tabel `attendance_corrections` (siapa, kapan, status lama, status baru, alasan).
- Data hasil input manual ditandai `is_manual = true`; foto dan GPS boleh kosong.

### 5.14 Dashboard

Dashboard menampilkan data pada satu tanggal (default hari ini), sesuai role.

- **Admin**: seluruh karyawan.
- **Atasan**: bawahan langsung.
- **Karyawan**: ringkasan sendiri (status hari ini dan rekap bulan berjalan).

**Isi dashboard admin/atasan:**

- Ringkasan angka: total terjadwal, hadir, telat, alpa, izin/sakit/cuti, belum absen.
- Daftar absensi: nama, nomor karyawan, divisi, shift, jam absen, status.
- Filter: tanggal, divisi, status.
- Detail absensi: foto selfie, latitude/longitude, akurasi, jarak ke kantor.

### 5.15 Kalender Monitoring

- Tampilan bulanan; setiap tanggal menampilkan informasi sesuai konteks:
  - **Kalender pribadi** (karyawan/atasan): shift dan status per tanggal, hari libur.
  - **Kalender per user** (admin/atasan memilih user): sama dengan kalender pribadi.
  - **Ringkasan tim** (admin/atasan): jumlah hadir, telat, alpa, dst. per tanggal.
- Klik tanggal menampilkan detail absensi.

### 5.16 Titik GPS (Latitude/Longitude)

- Detail absensi menampilkan latitude, longitude, akurasi, dan jarak ke kantor.
- Titik absen ditampilkan pada **peta** (Leaflet + OpenStreetMap, gratis) bersama titik kantor dan lingkaran radius.
- Tidak ada live tracking; hanya titik saat check-in.

### 5.17 Laporan Rekap Bulanan

- Rekap per karyawan per bulan: jumlah hadir, telat, alpa, izin, sakit, cuti, total menit telat.
- Filter: bulan, divisi.
- Unduh **CSV** (dibuat dari backend tanpa library tambahan).
- Atasan hanya melihat bawahannya.

### 5.18 Pengaturan Sistem

| Pengaturan                                    | Nilai awal |
| --------------------------------------------- | ---------- |
| Jendela check-in dibuka sebelum shift (menit) | 60         |
| Batas akurasi GPS maksimal (meter)            | 100        |

Radius dan toleransi telat diatur pada lokasi dan shift masing-masing.

---

## 6. Alur Pengguna

### 6.1 Alur Login

```text
Halaman Login
     |
     v
Input Nomor Karyawan & Password
     |
     v
Backend verifikasi
     |
     +-- Salah --> "Nomor karyawan atau password salah"
     +-- Nonaktif --> "Akun tidak aktif, hubungi admin"
     |
     v
Terima token + data user
     |
     v
must_change_password ?
     |
     +-- Ya --> Halaman Ganti Password --> Lanjut
     |
     v
Redirect sesuai role
  admin    -> Dashboard
  atasan   -> Dashboard / Absen
  karyawan -> Halaman Absen
```

### 6.2 Alur Absen

```text
Halaman Absen
     |
     v
Ambil waktu server + jadwal hari ini
     |
     +-- Libur / tanpa jadwal / sudah absen --> Tampilkan pesan, tombol nonaktif
     |
     v
Ambil GPS  +  Ambil selfie
     |
     v
Tombol "Absen" aktif jika GPS & selfie siap
     |
     v
Kirim ke backend
     |
     v
Validasi backend (jendela, selfie, akurasi, radius)
     |
     +-- Gagal --> Tampilkan alasan
     |
     v
Simpan foto + data absensi
     |
     v
Tampilkan status (hadir / telat)
```

### 6.3 Alur Admin Menyiapkan Sistem

```text
Seeder membuat admin awal
     |
     v
Admin login -> ganti password
     |
     v
Buat Divisi -> Lokasi & Radius -> Shift -> Hari Libur
     |
     v
Buat akun karyawan/atasan (nomor karyawan otomatis)
     |
     v
Atur jadwal shift per user per tanggal
     |
     v
Karyawan mulai absen
```

---

## 7. Kebutuhan Backend API

Semua endpoint berprefix `/api`. Kecuali login, semua membutuhkan token.

### 7.1 Autentikasi

| Method | Endpoint                | Fungsi                      | Role   |
| ------ | ----------------------- | --------------------------- | ------ |
| POST   | `/auth/login`           | Login                       | Publik |
| POST   | `/auth/logout`          | Logout (hapus token)        | Semua  |
| GET    | `/auth/me`              | Data user login             | Semua  |
| POST   | `/auth/change-password` | Ganti password              | Semua  |
| GET    | `/server-time`          | Waktu server (Asia/Jakarta) | Semua  |

### 7.2 Master Data (Admin)

| Method              | Endpoint     | Fungsi                  |
| ------------------- | ------------ | ----------------------- |
| GET/POST/PUT/DELETE | `/divisions` | CRUD divisi             |
| GET/POST/PUT/DELETE | `/locations` | CRUD lokasi kantor      |
| GET/POST/PUT/DELETE | `/shifts`    | CRUD shift              |
| GET/POST/PUT/DELETE | `/holidays`  | CRUD hari libur         |
| GET/PUT             | `/settings`  | Lihat / ubah pengaturan |

### 7.3 User dan Jadwal (Admin)

| Method | Endpoint                     | Fungsi                                     |
| ------ | ---------------------------- | ------------------------------------------ |
| GET    | `/users`                     | Daftar user (filter divisi, role, aktif)   |
| POST   | `/users`                     | Buat user + nomor karyawan + password awal |
| GET    | `/users/{id}`                | Detail user                                |
| PUT    | `/users/{id}`                | Ubah nama, divisi, role, atasan, email     |
| PATCH  | `/users/{id}/active`         | Aktif / nonaktif                           |
| POST   | `/users/{id}/reset-password` | Reset password                             |
| GET    | `/schedules`                 | Daftar jadwal (filter bulan, user)         |
| POST   | `/schedules`                 | Buat / ubah jadwal satu user satu tanggal  |
| POST   | `/schedules/bulk`            | Bulk assign                                |
| DELETE | `/schedules/{id}`            | Hapus jadwal (jika belum ada absensi)      |

### 7.4 Absensi

| Method | Endpoint                                  | Fungsi                                                          | Role                           |
| ------ | ----------------------------------------- | --------------------------------------------------------------- | ------------------------------ |
| GET    | `/attendance/today`                       | Jadwal, status, dan kondisi jendela hari ini                    | Karyawan, Atasan               |
| POST   | `/attendance/check-in`                    | Absen (multipart: `photo`, `latitude`, `longitude`, `accuracy`) | Karyawan, Atasan               |
| GET    | `/attendance/history?month=YYYY-MM`       | Riwayat sendiri                                                 | Karyawan, Atasan               |
| GET    | `/attendances?date=&division_id=&status=` | Daftar absensi (sesuai scope role)                              | Admin, Atasan                  |
| GET    | `/attendances/{id}`                       | Detail absensi                                                  | Admin, Atasan (scope)          |
| GET    | `/attendances/{id}/photo`                 | Foto selfie                                                     | Admin, Atasan (scope), pemilik |
| POST   | `/admin/attendances`                      | Input manual status                                             | Admin                          |
| PUT    | `/admin/attendances/{id}`                 | Koreksi status                                                  | Admin                          |

### 7.5 Monitoring dan Laporan

| Method | Endpoint                                      | Fungsi                    | Role                    |
| ------ | --------------------------------------------- | ------------------------- | ----------------------- |
| GET    | `/dashboard/summary?date=`                    | Ringkasan angka           | Semua (isi sesuai role) |
| GET    | `/calendar/me?month=`                         | Kalender pribadi          | Karyawan, Atasan        |
| GET    | `/calendar/users/{id}?month=`                 | Kalender satu user        | Admin, Atasan (scope)   |
| GET    | `/calendar/summary?month=`                    | Ringkasan tim per tanggal | Admin, Atasan           |
| GET    | `/reports/monthly?month=&division_id=`        | Rekap bulanan             | Admin, Atasan           |
| GET    | `/reports/monthly/export?month=&division_id=` | Unduh CSV                 | Admin, Atasan           |

### 7.6 Format Respons Error

- `401` token tidak valid, `403` role tidak berhak, `422` validasi gagal (disertai pesan per field), `429` terlalu banyak percobaan.
- Pesan error dalam Bahasa Indonesia.

---

## 8. Rancangan Database

### 8.1 `divisions`

| Field      | Tipe         | Aturan       |
| ---------- | ------------ | ------------ |
| id         | BIGINT       | PK           |
| code       | CHAR(2)      | Unique       |
| name       | VARCHAR(100) | Not Null     |
| is_active  | BOOLEAN      | Default true |
| timestamps |              |              |

### 8.2 `users`

| Field                | Tipe         | Aturan                        |
| -------------------- | ------------ | ----------------------------- |
| id                   | BIGINT       | PK                            |
| employee_id          | VARCHAR(20)  | **Unique**, dipakai login     |
| name                 | VARCHAR(150) | Not Null                      |
| email                | VARCHAR(255) | Nullable, unique              |
| password             | VARCHAR(255) | Hash bcrypt                   |
| role                 | ENUM         | `admin`, `atasan`, `karyawan` |
| division_id          | BIGINT       | FK `divisions`, nullable      |
| supervisor_id        | BIGINT       | FK `users`, nullable          |
| join_year            | SMALLINT     | Tahun masuk                   |
| must_change_password | BOOLEAN      | Default true                  |
| is_active            | BOOLEAN      | Default true                  |
| deleted_at           | DATETIME     | Soft delete                   |
| timestamps           |              |                               |

### 8.3 `office_locations`

| Field      | Tipe          | Aturan                |
| ---------- | ------------- | --------------------- |
| id         | BIGINT        | PK                    |
| name       | VARCHAR(100)  | Not Null              |
| latitude   | DECIMAL(10,7) | Not Null              |
| longitude  | DECIMAL(10,7) | Not Null              |
| radius_m   | INT           | Not Null, default 100 |
| is_active  | BOOLEAN       | Default true          |
| timestamps |               |                       |

### 8.4 `shifts`

| Field              | Tipe         | Aturan       |
| ------------------ | ------------ | ------------ |
| id                 | BIGINT       | PK           |
| name               | VARCHAR(100) | Not Null     |
| start_time         | TIME         | Not Null     |
| end_time           | TIME         | Not Null     |
| late_tolerance_min | INT          | Default 0    |
| is_active          | BOOLEAN      | Default true |
| timestamps         |              |              |

> Shift dianggap melewati tengah malam jika `end_time <= start_time` (dihitung di kode, tidak perlu kolom).

### 8.5 `schedules`

| Field      | Tipe   | Aturan                  |
| ---------- | ------ | ----------------------- |
| id         | BIGINT | PK                      |
| user_id    | BIGINT | FK `users`              |
| shift_id   | BIGINT | FK `shifts`             |
| date       | DATE   | Tanggal **mulai** shift |
| timestamps |        |                         |

**Unique:** `(user_id, date)`

### 8.6 `holidays`

| Field      | Tipe         | Aturan   |
| ---------- | ------------ | -------- |
| id         | BIGINT       | PK       |
| date       | DATE         | Unique   |
| name       | VARCHAR(150) | Not Null |
| timestamps |              |          |

### 8.7 `attendances`

| Field              | Tipe          | Aturan                                                   |
| ------------------ | ------------- | -------------------------------------------------------- |
| id                 | BIGINT        | PK                                                       |
| user_id            | BIGINT        | FK `users`                                               |
| schedule_id        | BIGINT        | FK `schedules`, unique (satu absensi per jadwal)         |
| date               | DATE          | Tanggal jadwal                                           |
| status             | ENUM          | `hadir`, `telat`, `alpa`, `izin`, `sakit`, `cuti`        |
| checked_in_at      | DATETIME      | Nullable (kosong untuk alpa/izin/sakit/cuti)             |
| late_minutes       | INT           | Default 0                                                |
| latitude           | DECIMAL(10,7) | Nullable                                                 |
| longitude          | DECIMAL(10,7) | Nullable                                                 |
| accuracy_m         | DECIMAL(8,2)  | Nullable                                                 |
| distance_m         | DECIMAL(10,2) | Nullable                                                 |
| office_location_id | BIGINT        | FK, nullable                                             |
| photo_path         | VARCHAR(255)  | Wajib untuk absen normal, kosong untuk input manual/alpa |
| is_manual          | BOOLEAN       | Default false                                            |
| note               | VARCHAR(255)  | Nullable                                                 |
| timestamps         |               |                                                          |

**Unique:** `(user_id, date)` dan `schedule_id`

> Aturan: absensi berstatus `hadir`/`telat` hasil check-in karyawan **wajib** memiliki `photo_path`, GPS, dan `checked_in_at`. Hal ini dijaga di kode (service), bukan hanya di database, karena data alpa dan input manual tidak memiliki foto.

### 8.8 `attendance_corrections`

| Field         | Tipe         | Aturan                            |
| ------------- | ------------ | --------------------------------- |
| id            | BIGINT       | PK                                |
| attendance_id | BIGINT       | FK `attendances`                  |
| corrected_by  | BIGINT       | FK `users` (admin)                |
| old_status    | VARCHAR(20)  | Nullable (kosong jika input baru) |
| new_status    | VARCHAR(20)  | Not Null                          |
| reason        | VARCHAR(255) | Not Null                          |
| created_at    | DATETIME     |                                   |

### 8.9 `settings`

| Field | Tipe         | Aturan   |
| ----- | ------------ | -------- |
| key   | VARCHAR(100) | PK       |
| value | VARCHAR(255) | Not Null |

Nilai awal: `checkin_open_before_min = 60`, `max_accuracy_m = 100`.

### 8.10 Tabel bawaan

- `personal_access_tokens` (Sanctum, dibuat oleh `php artisan install:api`).
- `jobs`, `cache`, `sessions` bawaan Laravel 12 dapat dibiarkan.

---

## 9. Detail Teknis

### 9.1 Teknologi

| Komponen         | Teknologi                                    |
| ---------------- | -------------------------------------------- |
| Backend          | Laravel 12 (PHP)                             |
| Autentikasi      | Laravel Sanctum (Bearer token)               |
| Password         | bcrypt (bawaan Laravel)                      |
| Database         | MySQL                                        |
| Frontend         | React (Vite)                                 |
| Routing frontend | react-router-dom                             |
| HTTP client      | Axios                                        |
| Peta             | react-leaflet + Leaflet (OpenStreetMap)      |
| Penyimpanan foto | Disk `local` Laravel (`storage/app/private`) |
| Job terjadwal    | Laravel Scheduler                            |

### 9.2 Perhitungan Jarak (Haversine)

Jarak antara titik pengguna dan titik kantor dihitung di backend (satuan meter, jari-jari bumi 6.371.000 m). Hasil disimpan di `distance_m`. Perhitungan dibuat pada satu service (`GeoService`) agar mudah diuji.

### 9.3 Penentuan Shift Aktif

1. Ambil jadwal user pada **kemarin dan hari ini**.
2. Hitung `window_start = start_time − checkin_open_before_min` dan `window_end = end_time` (hari berikutnya bila shift malam).
3. Pilih jadwal yang `window_start ≤ sekarang ≤ window_end`.
4. Jika tidak ada: tentukan apakah belum dibuka, sudah ditutup, atau tidak ada jadwal.

### 9.4 Zona Waktu

- `.env`: `APP_TIMEZONE=Asia/Jakarta`.
- Seluruh waktu disimpan dan dihitung pada zona yang sama.
- Perbandingan waktu selalu memakai waktu server.

### 9.5 Penyimpanan dan Akses Foto

- Lokasi: `attendance-photos/{tahun}/{bulan}/{user_id}_{timestamp}.jpg` pada disk private.
- Foto **tidak** diakses lewat URL publik; hanya lewat endpoint ber-autentikasi dengan pemeriksaan role/scope.
- Frontend mengambil foto sebagai blob (axios `responseType: 'blob'`), karena tag `<img>` tidak dapat mengirim header token.

### 9.6 CORS

- Izinkan origin frontend (development: `http://localhost:5173`) pada `config/cors.php`.
- Origin diatur lewat environment variable.

---

## 10. Struktur Folder yang Direkomendasikan

Proyek Laravel 12 saat ini: `website_presensi_laravel/` (folder `app`, `bootstrap`, `config`, `database`, `routes`, `storage`, `vendor`, dll sudah tersedia).

### Backend (tambahan pada proyek yang ada)

```text
backend_Absensi_Laravel/
├── app/
│   ├── Console/Commands/
│   │   └── MarkAbsentCommand.php
│   ├── Http/
│   │   ├── Controllers/Api/
│   │   │   ├── AuthController.php
│   │   │   ├── DivisionController.php
│   │   │   ├── LocationController.php
│   │   │   ├── ShiftController.php
│   │   │   ├── HolidayController.php
│   │   │   ├── SettingController.php
│   │   │   ├── UserController.php
│   │   │   ├── ScheduleController.php
│   │   │   ├── AttendanceController.php
│   │   │   ├── AttendanceAdminController.php
│   │   │   ├── DashboardController.php
│   │   │   ├── CalendarController.php
│   │   │   └── ReportController.php
│   │   ├── Middleware/
│   │   │   ├── RoleMiddleware.php
│   │   │   └── EnsurePasswordChanged.php
│   │   └── Requests/          (Form Request per aksi)
│   ├── Models/
│   │   ├── User.php, Division.php, OfficeLocation.php, Shift.php
│   │   ├── Schedule.php, Holiday.php, Attendance.php
│   │   └── AttendanceCorrection.php, Setting.php
│   └── Services/
│       ├── EmployeeNumberService.php
│       ├── GeoService.php
│       ├── AttendanceService.php
│       └── ScheduleWindowService.php
├── database/
│   ├── migrations/
│   └── seeders/
├── routes/
│   ├── api.php
│   └── console.php            (jadwal scheduler)
└── .env
```

### Frontend (proyek baru, sejajar dengan folder Laravel)

```text
frontend_Absensi_React/
├── src/
│   ├── api/
│   │   ├── client.js          (axios + interceptor token & 401)
│   │   └── (auth, attendance, admin, monitoring).js
│   ├── context/
│   │   └── AuthContext.jsx
│   ├── hooks/
│   │   ├── useServerClock.js
│   │   ├── useGeolocation.js
│   │   └── useCamera.js
│   ├── components/
│   │   ├── ProtectedRoute.jsx
│   │   ├── RoleRoute.jsx
│   │   ├── CameraCapture.jsx
│   │   ├── MonthCalendar.jsx
│   │   └── LocationMap.jsx
│   ├── pages/
│   │   ├── auth/       (Login, ChangePassword)
│   │   ├── employee/   (Absen, Riwayat, KalenderSaya)
│   │   └── admin/      (Dashboard, Divisi, Lokasi, Shift, Libur, Pengaturan,
│   │                    User, Jadwal, DaftarAbsensi, DetailAbsensi,
│   │                    KalenderMonitoring, Koreksi, Laporan)
│   ├── App.jsx
│   └── main.jsx
├── .env
└── package.json
```

---

## 11. Langkah Pengerjaan (Berurutan: Backend → Frontend)

### A. Backend (Laravel)

| Tahap   | Pekerjaan                                                                                                                                                                                       | Hasil                                                    |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **B1**  | **Konfigurasi dasar.** Atur `.env` (MySQL, `APP_TIMEZONE=Asia/Jakarta`, `APP_LOCALE=id`), buat database, jalankan `php artisan install:api` (Sanctum + `routes/api.php`), atur CORS.            | Proyek terhubung ke database, API siap                   |
| **B2**  | **Migrasi dan model.** Buat migrasi sesuai bagian 8 (ubah migrasi `users` bawaan). Buat model + relasi (`User`↔`Division`, `User`↔supervisor, `Schedule`, `Attendance`, dll).                   | Tabel terbentuk lewat `php artisan migrate`              |
| **B3**  | **Seeder.** Divisi `00 Manajemen`, admin awal (nomor `002026001`, password dari `.env`, wajib ganti), contoh shift, satu lokasi kantor, pengaturan awal.                                        | `php artisan db:seed` menghasilkan data awal             |
| **B4**  | **Auth API.** `login` (rate limit 5/menit), `logout`, `me`, `change-password`, `server-time`. Middleware `role` dan `EnsurePasswordChanged`, daftarkan alias di `bootstrap/app.php`.            | Login dan proteksi role berfungsi (uji Postman)          |
| **B5**  | **Master data.** CRUD divisi, lokasi, shift, hari libur, dan pengaturan (khusus admin) + Form Request validasi.                                                                                 | Admin dapat mengelola master data                        |
| **B6**  | **Manajemen user.** `EmployeeNumberService`, buat user (nomor otomatis + password awal), ubah, aktif/nonaktif, reset password, daftar dengan filter.                                            | Akun dapat dibuat tanpa nomor kembar                     |
| **B7**  | **Jadwal shift.** CRUD jadwal dan bulk assign; larangan hapus jadwal yang sudah ada absensi.                                                                                                    | Jadwal per user per tanggal tersimpan                    |
| **B8**  | **Absensi inti.** `GeoService` (Haversine), `ScheduleWindowService` (jendela & shift malam), `AttendanceService` (9 validasi + simpan foto), endpoint `today`, `check-in`, `history`, `photo`.  | Karyawan dapat absen valid; absen di luar aturan ditolak |
| **B9**  | **Alpa otomatis.** `MarkAbsentCommand` (idempotent), daftarkan di `routes/console.php` setiap 15 menit.                                                                                         | Status alpa terbentuk otomatis                           |
| **B10** | **Koreksi admin.** Input manual / ubah status dengan alasan wajib + catatan di `attendance_corrections`.                                                                                        | Koreksi tercatat dan dapat ditelusuri                    |
| **B11** | **Monitoring.** Daftar absensi, detail, `dashboard/summary`, `calendar/me`, `calendar/users/{id}`, `calendar/summary` dengan scope per role (atasan hanya bawahan).                             | Data dashboard dan kalender sesuai role                  |
| **B12** | **Laporan.** Rekap bulanan dan ekspor CSV.                                                                                                                                                      | Rekap dapat diunduh                                      |
| **B13** | **Pengujian backend.** Uji Postman seluruh endpoint; Feature test minimal: Haversine, jendela absen, shift malam, status telat, penolakan di luar radius/tanpa foto/tanpa jadwal, scope atasan. | Skenario inti lulus                                      |

### B. Frontend (React) — sistem saja, tanpa desain UI/UX

> Halaman dibuat **fungsional dan polos** (form, tabel, tombol HTML dasar). Tidak ada styling/desain pada tahap ini.

| Tahap   | Pekerjaan                                                                                                                                                                                                                                                                      | Hasil                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **F0**  | **Setup proyek.** Buat proyek Vite React `website_presensi_react`, pasang `react-router-dom`, `axios`, `leaflet`, `react-leaflet`. Atur `.env` (`VITE_API_URL`).                                                                                                               | Frontend berjalan di `localhost:5173`        |
| **F1**  | **API layer dan AuthContext.** Axios client (sisipkan token, tangani `401` → logout), `AuthContext` (user, role, login, logout, muat ulang via `/auth/me`).                                                                                                                    | Status login terjaga saat refresh            |
| **F2**  | **Routing dan proteksi.** `ProtectedRoute`, `RoleRoute`, pengalihan ke ganti password bila `must_change_password`, pengalihan awal sesuai role.                                                                                                                                | Halaman hanya dapat diakses role yang berhak |
| **F3**  | **Login dan ganti password.** Form nomor karyawan + password, validasi aturan password, tampilkan error dari backend.                                                                                                                                                          | Alur login lengkap                           |
| **F4**  | **Halaman Absen (inti).** `useServerClock` (tanggal & jam server), tampilkan jadwal hari ini, `useGeolocation`, `CameraCapture` (kamera depan, preview, ulangi, kompres), tombol Absen aktif hanya jika GPS dan selfie siap, kirim multipart, tampilkan hasil/pesan penolakan. | Absen GPS + selfie berfungsi                 |
| **F5**  | **Riwayat dan kalender pribadi.** Daftar riwayat bulanan dan `MonthCalendar` (grid tabel sederhana: shift, status, libur).                                                                                                                                                     | Karyawan memantau data sendiri               |
| **F6**  | **Master data admin.** Halaman divisi, lokasi (+ radius), shift, hari libur, pengaturan (tabel + form tambah/ubah/hapus).                                                                                                                                                      | Admin mengatur master data                   |
| **F7**  | **Manajemen user.** Daftar + filter, form buat user, tampilkan nomor karyawan dan password awal sekali, reset password, aktif/nonaktif, ubah divisi/atasan.                                                                                                                    | Admin mengelola akun                         |
| **F8**  | **Jadwal shift.** Pilih user + tanggal + shift, bulk assign (user × rentang tanggal), lihat jadwal per bulan.                                                                                                                                                                  | Jadwal dapat diatur                          |
| **F9**  | **Dashboard dan daftar absensi.** Ringkasan angka, tabel absensi dengan filter tanggal/divisi/status (sesuai role).                                                                                                                                                            | Monitoring harian                            |
| **F10** | **Detail absensi.** Foto selfie (blob), latitude/longitude, akurasi, jarak, `LocationMap` (titik absen, titik kantor, lingkaran radius).                                                                                                                                       | Titik GPS terlihat                           |
| **F11** | **Kalender monitoring.** Ringkasan tim per tanggal dan kalender per user, klik tanggal membuka detail.                                                                                                                                                                         | Monitoring bentuk kalender                   |
| **F12** | **Koreksi dan laporan.** Form koreksi/input manual (alasan wajib), tabel rekap bulanan, tombol unduh CSV.                                                                                                                                                                      | Fitur admin lengkap                          |
| **F13** | **Integrasi dan pengujian menyeluruh.** Jalankan skenario pada bagian 12 dari awal sampai akhir.                                                                                                                                                                               | MVP siap dipakai                             |

### C. Setelah MVP (di luar PRD ini)

1. Desain UI/UX dan responsif untuk HP.
2. HTTPS (Let's Encrypt / Cloudflare) dan deployment, cron scheduler production.
3. Fitur tambahan: pengajuan izin/cuti, import karyawan/jadwal dari Excel, audit log lengkap, kebijakan retensi foto.

---

## 12. Kriteria Penerimaan (Acceptance Criteria)

### Login dan Akun

- [ ] Admin awal dapat login dari seeder dan diwajibkan ganti password.
- [ ] Tidak ada endpoint register publik.
- [ ] Nomor karyawan dibuat otomatis dengan format `kode divisi + tahun + urut 3 digit`.
- [ ] Dua pembuatan user bersamaan tidak menghasilkan nomor kembar.
- [ ] Password awal hanya tampil sekali dan tersimpan sebagai hash.
- [ ] Login salah menampilkan `Nomor karyawan atau password salah`.
- [ ] Login lebih dari 5 kali per menit ditolak (`429`).
- [ ] Akun nonaktif tidak dapat login.
- [ ] Pindah divisi tidak mengubah nomor karyawan.

### Master Data dan Jadwal

- [ ] Admin dapat mengelola divisi, lokasi, shift, dan hari libur.
- [ ] Satu user tidak dapat memiliki dua jadwal pada tanggal yang sama.
- [ ] Bulk assign membuat jadwal sesuai rentang tanggal.
- [ ] Jadwal yang sudah memiliki absensi tidak dapat dihapus.
- [ ] Non-admin tidak dapat mengakses endpoint master data (`403`).

### Absensi

- [ ] Absen berhasil jika di dalam radius, dalam jendela, dan membawa selfie.
- [ ] Absen di luar radius ditolak dengan pesan jelas.
- [ ] Absen tanpa selfie ditolak di backend.
- [ ] Absen dengan akurasi GPS di atas batas ditolak.
- [ ] Absen tanpa jadwal ditolak dengan pesan `Belum ada jadwal shift hari ini`.
- [ ] Absen pada hari libur ditolak.
- [ ] Absen di luar jendela (terlalu awal / setelah shift selesai) ditolak.
- [ ] Absen kedua pada hari yang sama ditolak.
- [ ] Check-in setelah jam mulai + toleransi berstatus `telat` dengan `late_minutes` benar.
- [ ] Shift malam (contoh 22:00–06:00) dapat absen setelah lewat tengah malam.
- [ ] Foto tersimpan di storage private dan tidak dapat dibuka tanpa login.
- [ ] Seluruh waktu memakai Asia/Jakarta.

### Alpa Otomatis dan Koreksi

- [ ] Jadwal yang sudah lewat tanpa absensi berubah menjadi `alpa` otomatis.
- [ ] Menjalankan command berulang tidak membuat data ganda.
- [ ] Hari libur tidak menghasilkan `alpa`.
- [ ] Koreksi admin mewajibkan alasan dan tercatat di `attendance_corrections`.

### Monitoring

- [ ] Admin melihat seluruh karyawan; atasan hanya bawahan; karyawan hanya data sendiri.
- [ ] Dashboard menampilkan ringkasan dan daftar sesuai filter.
- [ ] Kalender menampilkan shift, status, dan hari libur dengan benar.
- [ ] Detail absensi menampilkan foto, latitude, longitude, akurasi, dan jarak.
- [ ] Titik absen tampil pada peta.
- [ ] Rekap bulanan dan file CSV sesuai data.

---

## 13. Risiko dan Pertimbangan Keamanan

| Risiko                                       | Mitigasi                                                                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fake GPS / manipulasi lokasi                 | Batas akurasi, simpan jarak dan akurasi, selfie sebagai bukti pendukung, peninjauan manual admin/atasan. Pada web, pencegahan total tidak dimungkinkan |
| Selfie bukan wajah karyawan / foto dari foto | Peninjauan manual; selfie hanya dari kamera. Face recognition di luar MVP                                                                              |
| GPS tidak akurat di dalam gedung             | Radius tidak terlalu kecil (≥ 50 m), pesan agar coba lagi di dekat jendela                                                                             |
| Jam perangkat diubah                         | Semua validasi memakai waktu server                                                                                                                    |
| Brute-force login                            | Rate limiting, pesan error generik                                                                                                                     |
| Akses foto oleh pihak tidak berhak           | Storage private, endpoint dengan pemeriksaan role dan scope                                                                                            |
| Atasan melihat data di luar timnya           | Filter `supervisor_id` pada setiap query monitoring                                                                                                    |
| Nomor karyawan kembar                        | Transaction + lock + unique index                                                                                                                      |
| Data hilang saat karyawan resign             | Soft delete / nonaktif, bukan hapus                                                                                                                    |
| Token dicuri (XSS)                           | Validasi input, jangan render HTML dari data user; pertimbangkan cookie HttpOnly pada tahap lanjutan                                                   |
| GPS & kamera tidak berjalan di domain biasa  | Wajib HTTPS pada production (`localhost` aman untuk development)                                                                                       |
| Penyimpanan foto membengkak                  | Kompres di frontend, batas 2 MB, kebijakan retensi pada tahap lanjutan                                                                                 |

### Backlog Keamanan

- Rate limit pada endpoint absen.
- Audit log untuk perubahan user, jadwal, dan pengaturan.
- Backup rutin database dan folder foto.
- Cookie HttpOnly (Sanctum SPA mode) bila diperlukan.

---

## 14. Definition of Done

MVP dianggap selesai apabila:

- [ ] Seluruh tahap B1–B13 dan F0–F13 selesai.
- [ ] Alur lengkap berjalan: admin menyiapkan data → membuat user → mengatur jadwal → karyawan absen → admin/atasan memantau.
- [ ] Seluruh validasi absen (radius, selfie, jendela, jadwal, libur) berjalan di backend.
- [ ] Status hadir, telat, alpa, izin, sakit, cuti berfungsi.
- [ ] Dashboard dan kalender sesuai hak akses role.
- [ ] Titik GPS tampil pada detail absensi.
- [ ] Rekap bulanan dapat diunduh.
- [ ] Seluruh endpoint telah diuji dengan Postman dan Feature test inti lulus.
- [ ] Frontend terhubung penuh ke backend.
- [ ] README berisi cara instalasi, menjalankan backend, frontend, dan scheduler.

---

## 15. Rekomendasi Pengembangan

Kerjakan **berurutan dan bertahap**, jangan melompat. Prioritas pembuktian teknis:

```text
Login & Role
   |
   v
Master Data (lokasi, shift) + User + Jadwal
   |
   v
Absen: GPS + Selfie + Radius   <-- inti sistem, uji lebih awal
   |
   v
Alpa Otomatis + Koreksi
   |
   v
Dashboard + Kalender + Peta
   |
   v
Laporan
```

Setelah inti absensi stabil, lanjutkan ke desain UI/UX, HTTPS dan deployment, kemudian fitur tambahan (izin/cuti, import Excel, audit log).
