<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Holiday;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MasterDataTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;
    protected User $admin;
    protected Division $division;
    protected OfficeLocation $location;

    protected function setUp(): void
    {
        parent::setUp();

        $this->division = Division::create([
            'code' => '01',
            'name' => 'Teknologi Informasi',
            'is_active' => true,
        ]);

        $this->location = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Sumbawa No. 22 Bandung',
            'latitude' => -6.910372,
            'longitude' => 107.615727,
            'radius_m' => 150,
            'is_active' => true,
        ]);

        $this->superAdmin = User::create([
            'employee_id' => '010126001',
            'name' => 'Super Administrator',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $this->division->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->admin = User::create([
            'employee_id' => '010126002',
            'name' => 'Admin HRD',
            'email' => 'admin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'division_id' => $this->division->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_super_admin_can_list_and_create_division_without_auto_shift(): void
    {
        $response = $this->actingAs($this->superAdmin)
            ->postJson('/api/divisions', [
                'code' => '02',
                'name' => 'Keuangan & Akuntansi',
                'is_active' => true,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.code', '02')
            ->assertJsonPath('data.name', 'Keuangan & Akuntansi');

        $this->assertDatabaseHas('divisions', ['code' => '02']);
        $this->assertEquals(0, Shift::count());
    }

    public function test_can_update_division_without_code_and_code_is_immutable(): void
    {
        $response = $this->actingAs($this->superAdmin)
            ->putJson("/api/divisions/{$this->division->id}", [
                'name' => 'Teknologi Informasi & Komunikasi',
                'is_active' => true,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.name', 'Teknologi Informasi & Komunikasi')
            ->assertJsonPath('data.code', '01');

        $this->assertDatabaseHas('divisions', [
            'id' => $this->division->id,
            'name' => 'Teknologi Informasi & Komunikasi',
            'code' => '01',
        ]);
    }

    public function test_cannot_delete_division_if_has_users(): void
    {
        // $this->division contains $this->superAdmin and $this->admin
        $response = $this->actingAs($this->superAdmin)
            ->deleteJson("/api/divisions/{$this->division->id}");

        $response->assertStatus(422)
            ->assertJsonPath('message', 'Divisi tidak dapat dihapus karena masih memiliki user. Silakan nonaktifkan divisi.');
    }

    public function test_can_create_and_update_location(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson('/api/locations', [
                'name' => 'Kantor Cabang Cimahi',
                'address' => 'Jl. Jend. Sudirman No. 10 Cimahi',
                'latitude' => -6.872,
                'longitude' => 107.543,
                'radius_m' => 100,
                'is_active' => true,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Kantor Cabang Cimahi');

        $locId = $response->json('data.id');

        $updateResponse = $this->actingAs($this->admin)
            ->putJson("/api/locations/{$locId}", [
                'name' => 'Kantor Cabang Cimahi Baru',
                'address' => 'Jl. Jend. Sudirman No. 15 Cimahi',
                'latitude' => -6.872,
                'longitude' => 107.543,
                'radius_m' => 120,
                'is_active' => true,
            ]);

        $updateResponse->assertStatus(200)
            ->assertJsonPath('data.name', 'Kantor Cabang Cimahi Baru')
            ->assertJsonPath('data.radius_m', 120);

        // Unused location can be deleted without attendances.office_location_id SQL error
        $this->actingAs($this->admin)
            ->deleteJson("/api/locations/{$locId}")
            ->assertStatus(200);
        $this->assertDatabaseMissing('office_locations', ['id' => $locId]);

        // Location assigned to an employee returns 422
        $assignedUser = User::create([
            'employee_id' => '010126099',
            'name' => 'Pegawai Kantor Pusat',
            'email' => 'pegawaikp@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($this->admin)
            ->deleteJson("/api/locations/{$this->location->id}")
            ->assertStatus(422);

        // Once user is reassigned or detached, location can be deleted
        $assignedUser->update(['office_location_id' => null]);
        $this->actingAs($this->admin)
            ->deleteJson("/api/locations/{$this->location->id}")
            ->assertStatus(200);
    }

    public function test_can_update_shift(): void
    {
        $shift = Shift::create([
            'name' => 'Shift Pagi',
            'start_time' => '08:00',
            'end_time' => '16:00',
            'late_tolerance_min' => 15,
        ]);

        $response = $this->actingAs($this->admin)
            ->putJson("/api/shifts/{$shift->id}", [
                'name' => 'Shift Siang',
                'start_time' => '13:00',
                'end_time' => '21:00',
                'late_tolerance_min' => 10,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.name', 'Shift Siang')
            ->assertJsonPath('data.start_time', '13:00');
    }

    public function test_global_shifts_require_unique_name_and_support_is_off_without_times(): void
    {
        $offRes = $this->actingAs($this->admin)
            ->postJson('/api/shifts', [
                'name' => 'Libur',
                'is_off' => true,
                'is_active' => true,
            ]);

        $offRes->assertStatus(201)
            ->assertJsonPath('data.name', 'Libur')
            ->assertJsonPath('data.is_off', true);

        $shiftId = $offRes->json('data.id');

        $dupRes = $this->actingAs($this->admin)
            ->postJson('/api/shifts', [
                'name' => 'Libur',
                'is_off' => true,
            ]);

        $dupRes->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        Schedule::create([
            'user_id' => $this->superAdmin->id,
            'shift_id' => $shiftId,
            'date' => '2026-12-10',
        ]);

        $this->actingAs($this->admin)
            ->deleteJson("/api/shifts/{$shiftId}")
            ->assertStatus(422);
    }

    public function test_holiday_crud(): void
    {
        $createResponse = $this->actingAs($this->admin)
            ->postJson('/api/holidays', [
                'date' => '2026-12-25',
                'description' => 'Hari Raya Natal',
            ]);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.name', 'Hari Raya Natal');

        $holidayId = $createResponse->json('data.id');

        $listResponse = $this->actingAs($this->admin)->getJson('/api/holidays');
        $listResponse->assertStatus(200)
            ->assertJsonFragment(['name' => 'Hari Raya Natal']);

        $deleteResponse = $this->actingAs($this->admin)->deleteJson("/api/holidays/{$holidayId}");
        $deleteResponse->assertStatus(200);

        $this->assertDatabaseMissing('holidays', ['id' => $holidayId]);
    }

    public function test_dashboard_user_creation_and_role_restrictions(): void
    {
        // 1. Super Admin can create Admin
        $response = $this->actingAs($this->superAdmin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Elisabet Agustina',
                'email' => 'elisabet@example.com',
                'role' => 'admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
                'is_active' => true,
            ]);

        $response->assertStatus(201)
            ->assertJsonStructure(['data' => ['id', 'employee_id', 'name'], 'initial_password']);
        
        $newAdminId = $response->json('data.id');
        $this->assertEquals(9, strlen($response->json('data.employee_id')));

        // 2. Admin CANNOT create Super Admin or Admin (HTTP 403), CAN create Atasan (HTTP 201)
        $forbiddenResponse = $this->actingAs($this->admin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Illicit Super Admin',
                'email' => 'illicit@example.com',
                'role' => 'super_admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
            ]);

        $forbiddenResponse->assertStatus(403);

        $forbiddenAdminResponse = $this->actingAs($this->admin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Illicit Admin',
                'email' => 'illicit.admin@example.com',
                'role' => 'admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
            ]);

        $forbiddenAdminResponse->assertStatus(403);

        $atasanResponse = $this->actingAs($this->admin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Atasan Baru',
                'email' => 'atasan.baru@example.com',
                'role' => 'atasan',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
            ]);

        $atasanResponse->assertStatus(201);
        $newAtasanId = $atasanResponse->json('data.id');

        // Admin CANNOT promote Atasan to Admin (HTTP 403)
        $this->actingAs($this->admin)
            ->putJson("/api/dashboard-users/{$newAtasanId}", [
                'name' => 'Atasan Baru',
                'email' => 'atasan.baru@example.com',
                'role' => 'admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
            ])
            ->assertStatus(403);

        // 3. Admin CANNOT edit Super Admin
        $editSuperAdminForbidden = $this->actingAs($this->admin)
            ->putJson("/api/dashboard-users/{$this->superAdmin->id}", [
                'name' => 'Hacked Name',
                'email' => 'hacked@example.com',
                'role' => 'super_admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
            ]);

        $editSuperAdminForbidden->assertStatus(403);

        // 4. User cannot delete self (HTTP 422)
        $selfDeleteResponse = $this->actingAs($this->admin)
            ->deleteJson("/api/dashboard-users/{$this->admin->id}");

        $selfDeleteResponse->assertStatus(422);

        // 5. Super Admin can delete other dashboard users
        $deleteResponse = $this->actingAs($this->superAdmin)
            ->deleteJson("/api/dashboard-users/{$newAdminId}");

        $deleteResponse->assertStatus(200);
    }

    public function test_dashboard_users_require_division_and_location_with_9_digit_nik_and_leave_balance(): void
    {
        \App\Models\Setting::set('annual_leave_quota', 15);
        $mmyy = now('Asia/Jakarta')->format('my');

        // 1. Tanpa division_id & office_location_id -> ditolak 422 untuk super_admin & admin
        $this->actingAs($this->superAdmin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Super Admin Tanpa Divisi',
                'email' => 'sa.fail@example.com',
                'role' => 'super_admin',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['division_id', 'office_location_id']);

        $this->actingAs($this->superAdmin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Admin Tanpa Lokasi',
                'email' => 'ad.fail@example.com',
                'role' => 'admin',
                'division_id' => $this->division->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['office_location_id']);

        // 2. Super Admin baru -> NIK 9 digit kode divisi (01 + MMYY + 001), divisi, lokasi & kuota cuti sesuai pengaturan
        $resSa = $this->actingAs($this->superAdmin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Super Admin Dua',
                'email' => 'sa2@example.com',
                'role' => 'super_admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
                'is_active' => true,
            ]);

        $resSa->assertStatus(201)
            ->assertJsonPath('data.employee_id', "01{$mmyy}001")
            ->assertJsonPath('data.division_id', $this->division->id)
            ->assertJsonPath('data.office_location_id', $this->location->id)
            ->assertJsonPath('data.division.name', $this->division->name)
            ->assertJsonPath('data.office_location.name', $this->location->name)
            ->assertJsonPath('data.annual_leave_balance', 15);

        // 3. Admin baru -> NIK 9 digit berikutnya (01 + MMYY + 002) & tampil di daftar dashboard users
        $resAd = $this->actingAs($this->superAdmin)
            ->postJson('/api/dashboard-users', [
                'name' => 'Admin Baru',
                'email' => 'ad1@example.com',
                'role' => 'admin',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
                'is_active' => true,
            ]);

        $resAd->assertStatus(201)
            ->assertJsonPath('data.employee_id', "01{$mmyy}002")
            ->assertJsonPath('data.division_id', $this->division->id)
            ->assertJsonPath('data.office_location_id', $this->location->id);

        $this->actingAs($this->superAdmin)
            ->getJson('/api/dashboard-users')
            ->assertStatus(200)
            ->assertJsonFragment(['name' => $this->location->name]);
    }
}
