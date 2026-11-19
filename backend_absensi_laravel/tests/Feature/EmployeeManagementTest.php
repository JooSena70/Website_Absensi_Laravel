<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class EmployeeManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $supervisor;
    protected Division $division;
    protected OfficeLocation $location;

    protected function setUp(): void
    {
        parent::setUp();

        $this->division = Division::create([
            'code' => '01',
            'name' => 'Supplier',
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

        $this->admin = User::create([
            'employee_id' => '010126001',
            'name' => 'Admin HRD',
            'email' => 'admin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->supervisor = User::create([
            'employee_id' => '010126002',
            'name' => 'Rika Tio Sadewi',
            'email' => 'rikatio21@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_can_list_employees_with_summary_counts(): void
    {
        User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'phone' => '+6282122678890',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->supervisor->id,
            'join_date' => '2026-09-12',
            'is_active' => true,
            'must_change_password' => true,
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson('/api/users?role=karyawan');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data',
                'summary' => [
                    'total',
                    'tetap',
                    'kontrak',
                    'nonaktif',
                ],
            ])
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('summary.tetap', 1);
    }

    public function test_can_preview_generated_nik(): void
    {
        $response = $this->actingAs($this->admin)
            ->getJson("/api/users/generate-nik?division_id={$this->division->id}&join_date=2026-09-12");

        $response->assertStatus(200)
            ->assertJsonPath('data.nik', '010926001');
    }

    public function test_can_store_employee_with_auto_9_digit_nik(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson('/api/users', [
                'name' => 'Ahmad Reza Gautama',
                'email' => 'ahmad.reza@gmail.com',
                'phone' => '+628123456789',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
                'supervisor_id' => $this->supervisor->id,
                'employment_status' => 'kontrak',
                'join_date' => '2026-10-15',
                'role' => 'karyawan',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Ahmad Reza Gautama')
            ->assertJsonPath('data.employment_status', 'kontrak')
            ->assertJsonStructure(['data' => ['id', 'employee_id'], 'initial_password']);

        $employeeId = $response->json('data.employee_id');
        $this->assertEquals(9, strlen($employeeId));
        $this->assertStringStartsWith('011026', $employeeId); // 01 (division) + 10 (Oct) + 26 (year)
    }

    public function test_can_get_employee_detail_with_leave_calculation(): void
    {
        // 1. Karyawan baru (< 12 bulan)
        $newEmployee = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'phone' => '+6282122678890',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->supervisor->id,
            'join_date' => now()->subMonths(3)->toDateString(),
            'is_active' => true,
            'must_change_password' => true,
        ]);

        $resNew = $this->actingAs($this->admin)->getJson("/api/users/{$newEmployee->id}");
        $resNew->assertStatus(200)
            ->assertJsonPath('data.leave_entitlement.eligible', false);

        // 2. Karyawan senior (>= 12 bulan)
        $seniorEmployee = User::create([
            'employee_id' => '010124001',
            'name' => 'Senior Developer',
            'email' => 'senior@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => now()->subMonths(18)->toDateString(),
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $resSenior = $this->actingAs($this->admin)->getJson("/api/users/{$seniorEmployee->id}");
        $resSenior->assertStatus(200)
            ->assertJsonPath('data.leave_entitlement.eligible', true)
            ->assertJsonPath('data.leave_entitlement.total_balance', 12);
    }

    public function test_can_update_employee_data(): void
    {
        $employee = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-09-12',
            'is_active' => true,
            'must_change_password' => true,
        ]);

        $response = $this->actingAs($this->admin)
            ->putJson("/api/users/{$employee->id}", [
                'name' => 'Enzo Ferrari Updated',
                'email' => 'enzo.updated@gmail.com',
                'phone' => '+628999999999',
                'division_id' => $this->division->id,
                'office_location_id' => $this->location->id,
                'employment_status' => 'kontrak',
                'role' => 'karyawan',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.name', 'Enzo Ferrari Updated')
            ->assertJsonPath('data.employment_status', 'kontrak')
            ->assertJsonPath('data.employee_id', '010926021'); // NIK tidak boleh berubah
    }

    public function test_can_toggle_employee_active_status(): void
    {
        $employee = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-09-12',
            'is_active' => true,
            'must_change_password' => true,
        ]);

        $response = $this->actingAs($this->admin)
            ->patchJson("/api/users/{$employee->id}/active", [
                'is_active' => false,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.is_active', false);
    }

    public function test_can_export_and_import_employees_csv(): void
    {
        // Test Export
        $exportResponse = $this->actingAs($this->admin)
            ->get('/api/users/export');

        $exportResponse->assertStatus(200);
        $this->assertEquals('text/csv; charset=UTF-8', $exportResponse->headers->get('content-type'));

        // Test Import
        $csvContent = "name,email,phone,division_code,office_name,employment_status,join_date\n"
                    . "Karyawan Baru Import,import.baru@gmail.com,081234567,01,Kantor Pusat,tetap,2026-10-01\n";

        $file = UploadedFile::fake()->createWithContent('employees.csv', $csvContent);

        $importResponse = $this->actingAs($this->admin)
            ->postJson('/api/users/import', [
                'file' => $file,
            ]);

        $importResponse->assertStatus(200)
            ->assertJsonPath('imported_count', 1);

        $this->assertDatabaseHas('users', [
            'email' => 'import.baru@gmail.com',
            'name' => 'Karyawan Baru Import',
        ]);
    }
}
