<?php

namespace Database\Seeders;

use App\Models\Division;
use App\Models\Holiday;
use App\Models\OfficeLocation;
use App\Models\Setting;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Master Divisi
        $divisiTU = Division::create([
            'code' => '01',
            'name' => 'Sekretariat & Tata Usaha',
        ]);

        $divisiYanwas = Division::create([
            'code' => '02',
            'name' => 'Bidang Pelayanan & Pengawasan',
        ]);

        $divisiTeknis = Division::create([
            'code' => '03',
            'name' => 'Bidang Teknis & Operasional',
        ]);

        // 2. Master Lokasi Kantor
        $office = OfficeLocation::create([
            'name' => 'Kantor Dinas Pusat',
            'address' => 'Jl. Pemuda No. 10, Jakarta Pusat',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        // 3. Master Template Shift Global (tanpa terikat divisi)
        Shift::create([
            'name' => 'Shift Pagi',
            'is_off' => false,
            'start_time' => '08:00:00',
            'end_time' => '16:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        Shift::create([
            'name' => 'Shift Siang',
            'is_off' => false,
            'start_time' => '13:00:00',
            'end_time' => '21:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        Shift::create([
            'name' => 'Shift Malam',
            'is_off' => false,
            'start_time' => '21:00:00',
            'end_time' => '05:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        Shift::create([
            'name' => 'Libur',
            'is_off' => true,
            'start_time' => null,
            'end_time' => null,
            'late_tolerance_min' => 0,
            'work_days' => 'Fleksibel',
            'is_active' => true,
        ]);

        // 4. Akun Default (Super Admin, Admin, Atasan, Karyawan) memakai format NIK 9 digit (Kode Divisi + MMYY + Urut)
        $now = now('Asia/Jakarta');
        $mmyy = $now->format('my');

        $superAdmin = User::create([
            'employee_id' => "01{$mmyy}001",
            'name' => 'Super Administrator',
            'email' => 'superadmin@absensi.local',
            'phone' => '081200000001',
            'password' => Hash::make(env('INITIAL_SUPER_ADMIN_PASSWORD', 'SuperAdmin123!')),
            'role' => 'super_admin',
            'employment_status' => 'tetap',
            'division_id' => $divisiTU->id,
            'office_location_id' => $office->id,
            'supervisor_id' => null,
            'join_date' => $now->toDateString(),
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $admin = User::create([
            'employee_id' => "01{$mmyy}002",
            'name' => 'Administrator Kepegawaian',
            'email' => 'admin@absensi.local',
            'phone' => '081200000002',
            'password' => Hash::make(env('INITIAL_ADMIN_PASSWORD', 'AdminPass123!')),
            'role' => 'admin',
            'employment_status' => 'tetap',
            'division_id' => $divisiTU->id,
            'office_location_id' => $office->id,
            'supervisor_id' => null,
            'join_date' => $now->toDateString(),
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $atasan = User::create([
            'employee_id' => "01{$mmyy}003",
            'name' => 'Kepala Tata Usaha',
            'email' => 'atasan@absensi.local',
            'phone' => '081200000003',
            'password' => Hash::make(env('INITIAL_SUPERVISOR_PASSWORD', 'AtasanPass123!')),
            'role' => 'atasan',
            'employment_status' => 'tetap',
            'division_id' => $divisiTU->id,
            'office_location_id' => $office->id,
            'supervisor_id' => null,
            'join_date' => '2026-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => true,
            'is_active' => true,
        ]);

        // Hubungkan Kepala Divisi definitif
        $divisiTU->update(['leader_id' => $atasan->id]);

        User::create([
            'employee_id' => "01{$mmyy}004",
            'name' => 'Budi Pratama',
            'email' => 'karyawan@absensi.local',
            'phone' => '081200000004',
            'password' => Hash::make('KaryawanPass123!'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $divisiTU->id,
            'office_location_id' => $office->id,
            'supervisor_id' => $atasan->id,
            'join_date' => '2026-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => true,
            'is_active' => true,
        ]);

        // 5. Hari Libur Awal
        Holiday::create([
            'date' => '2026-01-01',
            'name' => 'Tahun Baru 2026 Masehi',
            'type' => 'nasional',
        ]);

        Holiday::create([
            'date' => '2026-08-17',
            'name' => 'Hari Kemerdekaan Republik Indonesia ke-81',
            'type' => 'nasional',
        ]);

        // 6. Parameter Pengaturan Global (Settings)
        $settings = [
            [
                'key' => 'checkin_open_before_min',
                'value' => '45',
                'description' => 'Jendela presensi dibuka sebelum shift (menit)',
            ],
            [
                'key' => 'late_tolerance_min',
                'value' => '15',
                'description' => 'Toleransi keterlambatan check-in (menit)',
            ],
            [
                'key' => 'checkout_grace_period_min',
                'value' => '120',
                'description' => 'Batas waktu toleransi absen pulang setelah shift berakhir (menit)',
            ],
            [
                'key' => 'max_login_attempts',
                'value' => '5',
                'description' => 'Batas maksimal gagal login sebelum akun dikunci',
            ],
            [
                'key' => 'login_lockout_min',
                'value' => '5',
                'description' => 'Durasi akun terkunci akibat gagal login (menit)',
            ],
        ];

        foreach ($settings as $setting) {
            Setting::create($setting);
        }
    }
}
