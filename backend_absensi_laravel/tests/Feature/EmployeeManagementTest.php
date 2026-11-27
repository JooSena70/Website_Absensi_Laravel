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

    public function test_can_download_import_csv_template(): void
    {
        $response = $this->actingAs($this->admin)
            ->get('/api/users/import-template');

        $response->assertStatus(200);
        $this->assertStringContainsString('text/csv', $response->headers->get('content-type'));
        $content = $response->streamedContent();
        $this->assertStringContainsString('nama,email,hp,divisi,lokasi,status,tanggal_bergabung,nik,nik_atasan', $content);
    }

    public function test_can_export_and_import_employees_csv(): void
    {
        \Illuminate\Support\Facades\Mail::fake();

        // Test Export
        $exportResponse = $this->actingAs($this->admin)
            ->get('/api/users/export');

        $exportResponse->assertStatus(200);
        $this->assertEquals('text/csv; charset=UTF-8', $exportResponse->headers->get('content-type'));

        // Test Import with new columns & auto NIK using DD/MM/YY format
        $csvContent = "nama,email,hp,divisi,lokasi,status,tanggal_bergabung,nik,nik_atasan\n"
                    . "Karyawan Baru Import,import.baru@gmail.com,081234567,Supplier,Kantor Pusat,tetap,01/11/26,,\n";

        $file = UploadedFile::fake()->createWithContent('employees.csv', $csvContent);

        $importResponse = $this->actingAs($this->admin)
            ->postJson('/api/users/import', [
                'file' => $file,
            ]);

        $importResponse->assertStatus(200)
            ->assertJsonPath('imported_count', 1)
            ->assertJsonPath('skipped_count', 0)
            ->assertJsonStructure([
                'message',
                'imported_count',
                'skipped_count',
                'imported_users' => [
                    ['name', 'employee_id', 'email', 'initial_password']
                ]
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'import.baru@gmail.com',
            'name' => 'Karyawan Baru Import',
        ]);

        $importedUser = User::where('email', 'import.baru@gmail.com')->first();
        $this->assertNotNull($importedUser);
        $this->assertEquals(9, strlen($importedUser->employee_id));
        $this->assertStringStartsWith('011126', $importedUser->employee_id);

        \Illuminate\Support\Facades\Mail::assertSent(\App\Mail\NewUserWelcomeMail::class);
    }

    public function test_import_skips_invalid_and_duplicate_rows(): void
    {
        // Karyawan eksisting dengan email duplicate
        User::create([
            'employee_id' => '010926055',
            'name' => 'Existing User',
            'email' => 'existing@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-09-01',
            'employment_status' => 'tetap',
            'is_active' => true,
        ]);

        $csvContent = "nama,email,hp,divisi,lokasi,status,tanggal_bergabung,nik,nik_atasan\n"
                    . "Valid User,valid.import@example.com,081234567,Supplier,Kantor Pusat,tetap,2026-11-01,,\n"
                    . "Duplicate User,existing@example.com,081234567,Supplier,Kantor Pusat,tetap,2026-11-01,,\n"
                    . ",missingemail@example.com,081234567,Supplier,Kantor Pusat,tetap,2026-11-01,,\n";

        $file = UploadedFile::fake()->createWithContent('employees.csv', $csvContent);

        $response = $this->actingAs($this->admin)
            ->postJson('/api/users/import', [
                'file' => $file,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('imported_count', 1)
            ->assertJsonPath('skipped_count', 2);

        $this->assertCount(2, $response->json('errors'));
    }

    public function test_supervisor_must_have_role_atasan_and_belong_to_same_division(): void
    {
        $otherDivision = Division::create([
            'code' => '02',
            'name' => 'Teknologi Informasi',
            'is_active' => true,
        ]);

        $atasanOtherDiv = User::create([
            'employee_id' => '020126001',
            'name' => 'Atasan Divisi Lain',
            'email' => 'atasan.other@example.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $otherDivision->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
        ]);

        // 1. Gagal jika memilih user dengan role 'admin' sebagai supervisor
        $resAdminSup = $this->actingAs($this->admin)->postJson('/api/users', [
            'name' => 'Karyawan Baru',
            'email' => 'karyawan.baru1@example.com',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->admin->id, // Role admin
            'join_date' => '2026-11-01',
            'role' => 'karyawan',
        ]);
        $resAdminSup->assertStatus(422)
            ->assertJsonValidationErrors(['supervisor_id']);

        // 2. Gagal jika memilih atasan dari divisi lain
        $resOtherDiv = $this->actingAs($this->admin)->postJson('/api/users', [
            'name' => 'Karyawan Baru',
            'email' => 'karyawan.baru2@example.com',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $atasanOtherDiv->id, // Divisi 02, karyawan di Divisi 01
            'join_date' => '2026-11-01',
            'role' => 'karyawan',
        ]);
        $resOtherDiv->assertStatus(422)
            ->assertJsonValidationErrors(['supervisor_id']);

        // 3. Berhasil jika memilih atasan di divisi yang sama
        $resSuccess = $this->actingAs($this->admin)->postJson('/api/users', [
            'name' => 'Karyawan Baru',
            'email' => 'karyawan.baru3@example.com',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->supervisor->id, // Role atasan di Divisi 01
            'join_date' => '2026-11-01',
            'role' => 'karyawan',
        ]);
        $resSuccess->assertStatus(201);
    }

    public function test_can_filter_leaders_by_role_and_division(): void
    {
        $response = $this->actingAs($this->admin)
            ->getJson("/api/dashboard-users/leaders?role=atasan&division_id={$this->division->id}");

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertNotEmpty($data);
        foreach ($data as $item) {
            $this->assertEquals('atasan', $item['role']);
            $this->assertEquals($this->division->id, $item['division_id']);
        }
    }

    public function test_supervisor_can_list_and_view_division_employees_read_only(): void
    {
        $divisionOther = Division::create(['code' => '03', 'name' => 'Operasional', 'is_active' => true]);

        $empDiv1 = User::create([
            'employee_id' => '010926021',
            'name' => 'Pegawai Divisi Satu',
            'email' => 'div1@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->supervisor->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
        ]);

        $empDiv2 = User::create([
            'employee_id' => '030926022',
            'name' => 'Pegawai Divisi Tiga',
            'email' => 'div3@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'employment_status' => 'kontrak',
            'division_id' => $divisionOther->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
        ]);

        // 1. Atasan dapat melihat daftar karyawan divisinya sendiri (tidak termasuk divisi lain maupun admin)
        $listRes = $this->actingAs($this->supervisor)->getJson('/api/users');
        $listRes->assertStatus(200);
        $ids = collect($listRes->json('data'))->pluck('id')->all();
        $this->assertContains($empDiv1->id, $ids);
        $this->assertNotContains($empDiv2->id, $ids);
        $this->assertNotContains($this->admin->id, $ids);

        // 2. Atasan dapat melihat detail karyawan divisinya sendiri
        $this->actingAs($this->supervisor)
            ->getJson("/api/users/{$empDiv1->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $empDiv1->id);

        // 3. Atasan ditolak melihat detail karyawan divisi lain
        $this->actingAs($this->supervisor)
            ->getJson("/api/users/{$empDiv2->id}")
            ->assertStatus(403);

        // 4. Atasan ditolak untuk mutasi & export (read-only)
        $this->actingAs($this->supervisor)
            ->postJson('/api/users', ['name' => 'Test'])
            ->assertStatus(403);
        $this->actingAs($this->supervisor)
            ->putJson("/api/users/{$empDiv1->id}", ['name' => 'Edit'])
            ->assertStatus(403);
        $this->actingAs($this->supervisor)
            ->deleteJson("/api/users/{$empDiv1->id}")
            ->assertStatus(403);
        $this->actingAs($this->supervisor)
            ->get('/api/users/export')
            ->assertStatus(403);

        // 5. Karyawan biasa tetap ditolak mengakses daftar pegawai
        $this->actingAs($empDiv1)
            ->getJson('/api/users')
            ->assertStatus(403);
    }
}
