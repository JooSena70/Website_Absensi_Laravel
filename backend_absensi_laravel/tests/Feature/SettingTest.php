<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SettingTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $karyawan;

    protected function setUp(): void
    {
        parent::setUp();

        $division = Division::create([
            'code' => '01',
            'name' => 'Tata Usaha',
            'is_active' => true,
        ]);

        $location = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka No. 10',
            'latitude' => -6.917464,
            'longitude' => 107.619122,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'employee_id' => '010126001',
            'name' => 'Yosafat Napitupulu',
            'email' => 'yosafat@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $division->id,
            'office_location_id' => $location->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->karyawan = User::create([
            'employee_id' => '010126002',
            'name' => 'Karyawan Biasa',
            'email' => 'karyawan@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $division->id,
            'office_location_id' => $location->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        Setting::set('checkin_open_before_min', 45);
        Setting::set('login_lockout_min', 5);
        Setting::set('late_tolerance_min', 15);
        Setting::set('checkout_grace_period_min', 120);
    }

    public function test_admin_can_get_settings(): void
    {
        $response = $this->actingAs($this->admin)->getJson('/api/settings');

        $response->assertStatus(200)
            ->assertJsonPath('data.checkin_open_before_min', 45)
            ->assertJsonPath('data.login_lockout_min', 5)
            ->assertJsonPath('data.late_tolerance_min', 15)
            ->assertJsonPath('data.checkout_grace_period_min', 120)
            ->assertJsonPath('data.annual_leave_quota', 12)
            ->assertJsonPath('data.cuti_melahirkan_quota', 90);
    }

    public function test_admin_can_update_settings(): void
    {
        $response = $this->actingAs($this->admin)->putJson('/api/settings', [
            'checkin_open_before_min' => 60,
            'login_lockout_min' => 10,
            'late_tolerance_min' => 30,
            'checkout_grace_period_min' => 180,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('message', 'Pengaturan berhasil diperbarui.')
            ->assertJsonPath('data.checkin_open_before_min', 60)
            ->assertJsonPath('data.login_lockout_min', 10)
            ->assertJsonPath('data.late_tolerance_min', 30)
            ->assertJsonPath('data.checkout_grace_period_min', 180);

        $this->assertEquals('60', Setting::get('checkin_open_before_min'));
        $this->assertEquals('10', Setting::get('login_lockout_min'));
        $this->assertEquals('30', Setting::get('late_tolerance_min'));
        $this->assertEquals('180', Setting::get('checkout_grace_period_min'));
    }

    public function test_setting_validation_rejects_negative_integers(): void
    {
        $response = $this->actingAs($this->admin)->putJson('/api/settings', [
            'checkin_open_before_min' => -5,
            'login_lockout_min' => 0, // min:1
            'late_tolerance_min' => -10,
            'annual_leave_quota' => 0, // min:1
            'cuti_melahirkan_quota' => 0, // min:1
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors([
                'checkin_open_before_min',
                'login_lockout_min',
                'late_tolerance_min',
                'annual_leave_quota',
                'cuti_melahirkan_quota',
            ]);
    }

    public function test_admin_can_update_leave_settings(): void
    {
        $response = $this->actingAs($this->admin)->putJson('/api/settings', [
            'annual_leave_quota' => 15,
            'cuti_melahirkan_quota' => 100,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.annual_leave_quota', 15)
            ->assertJsonPath('data.cuti_melahirkan_quota', 100);

        $this->assertEquals('15', Setting::get('annual_leave_quota'));
        $this->assertEquals('100', Setting::get('cuti_melahirkan_quota'));
    }
}
