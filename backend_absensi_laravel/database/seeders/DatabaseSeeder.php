<?php

namespace Database\Seeders;

use App\Models\Division;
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
        // 1. Divisi Awal: 01 Manajemen
        $managementDivision = Division::updateOrCreate(
            ['code' => '01'],
            [
                'name' => 'Manajemen',
                'is_active' => true,
            ]
        );

        // 2. Admin Awal (nomor 012026001, password dari .env, wajib ganti)
        User::updateOrCreate(
            ['employee_id' => '012026001'],
            [
                'name' => 'Administrator',
                'email' => 'admin@absensi.local',
                'password' => Hash::make(env('INITIAL_ADMIN_PASSWORD', 'AdminPass123!')),
                'role' => 'admin',
                'division_id' => $managementDivision->id,
                'supervisor_id' => null,
                'join_year' => 2026,
                'must_change_password' => true,
                'is_active' => true,
            ]
        );

        // 3. Contoh Shift (Pagi & Shift Malam melewati tengah malam)
        Shift::updateOrCreate(
            ['name' => 'Shift Pagi'],
            [
                'start_time' => '07:00:00',
                'end_time' => '17:00:00',
                'late_tolerance_min' => 15,
                'is_active' => true,
            ]
        );

        Shift::updateOrCreate(
            ['name' => 'Shift Malam'],
            [
                'start_time' => '22:00:00',
                'end_time' => '06:00:00',
                'late_tolerance_min' => 15,
                'is_active' => true,
            ]
        );

        // 4. Satu Lokasi Kantor (Radius 100m)
        OfficeLocation::updateOrCreate(
            ['name' => 'Kantor Pusat'],
            [
                'latitude' => -6.9444025,
                'longitude' => 107.6633059,
                'radius_m' => 150,
                'is_active' => true,
            ]
        );

        // 5. Pengaturan Awal (Settings)
        Setting::updateOrCreate(
            ['key' => 'checkin_open_before_min'],
            ['value' => '60']
        );

        Setting::updateOrCreate(
            ['key' => 'max_accuracy_m'],
            ['value' => '100']
        );
    }
}
