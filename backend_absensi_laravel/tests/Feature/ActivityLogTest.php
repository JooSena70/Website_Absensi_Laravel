<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\Division;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ActivityLogTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;
    protected User $admin;
    protected User $atasan;
    protected User $karyawan;
    protected Division $division;
    protected OfficeLocation $location;
    protected Shift $shift;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');

        $this->division = Division::create(['code' => '01', 'name' => 'Supplier', 'is_active' => true]);
        $this->location = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka No. 1',
            'latitude' => -6.91,
            'longitude' => 107.61,
            'radius_m' => 150,
            'is_active' => true,
        ]);
        $this->shift = Shift::create([
            'division_id' => $this->division->id,
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        $this->superAdmin = User::create([
            'employee_id' => '010126001',
            'name' => 'Super Administrator',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2025-01-01',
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
            'office_location_id' => $this->location->id,
            'join_date' => '2025-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->atasan = User::create([
            'employee_id' => '010126003',
            'name' => 'Rusdi Bambang',
            'email' => 'rusdi@example.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2025-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->karyawan = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzo@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->division->id,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $this->atasan->id,
            'join_date' => '2025-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_only_super_admin_and_admin_can_view_activity_logs(): void
    {
        $this->actingAs($this->superAdmin)->getJson('/api/activity-logs')->assertStatus(200);
        $this->actingAs($this->admin)->getJson('/api/activity-logs')->assertStatus(200);
        $this->actingAs($this->atasan)->getJson('/api/activity-logs')->assertStatus(403);
        $this->actingAs($this->karyawan)->getJson('/api/activity-logs')->assertStatus(403);
    }

    public function test_dashboard_mutations_and_exports_are_logged_with_content(): void
    {
        // 1. Tambah Lokasi Kantor
        $this->actingAs($this->superAdmin)
            ->postJson('/api/locations', [
                'name' => 'Kantor Cabang Cimahi',
                'address' => 'Jl. Amir Mahmud No. 10',
                'latitude' => -6.87,
                'longitude' => 107.54,
                'radius_m' => 100,
            ])
            ->assertStatus(201);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $this->superAdmin->id,
            'user_name' => 'Super Administrator',
            'user_role' => 'super_admin',
            'action' => 'Menambah',
            'module' => 'Kantor',
            'content' => 'Kantor Cabang Cimahi',
        ]);

        // 2. Tambah Hari Libur
        $this->actingAs($this->admin)
            ->postJson('/api/holidays', [
                'date' => '2026-12-25',
                'description' => 'Hari Raya Natal',
            ])
            ->assertStatus(201);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $this->admin->id,
            'action' => 'Menambah',
            'module' => 'Hari Libur',
            'content' => 'Hari Raya Natal (2026-12-25)',
        ]);

        // 3. Export Karyawan CSV dicatat
        $this->actingAs($this->admin)->get('/api/users/export')->assertStatus(200);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $this->admin->id,
            'action' => 'Mengekspor',
            'module' => 'Karyawan',
        ]);

        // 4. Atasan menyetujui pengajuan & mengusulkan koreksi dicatat
        $leave = LeaveRequest::create([
            'user_id' => $this->karyawan->id,
            'type' => 'sakit',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-20',
            'total_days' => 1,
            'reason' => 'Demam',
            'status' => 'menunggu',
        ]);

        $this->actingAs($this->atasan)
            ->patchJson("/api/leave-requests/{$leave->id}/approval", ['status' => 'disetujui'])
            ->assertStatus(200);

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $this->atasan->id,
            'user_role' => 'atasan',
            'action' => 'Menyetujui',
            'module' => 'Pengajuan',
        ]);

        // 5. Filter by module & search via API
        $res = $this->actingAs($this->superAdmin)
            ->getJson('/api/activity-logs?module=Kantor&search=Cimahi');
        $res->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.content', 'Kantor Cabang Cimahi');
    }

    public function test_mobile_presence_and_login_are_not_logged(): void
    {
        // Login tidak dicatat
        $this->postJson('/api/auth/login', [
            'employee_id' => $this->admin->employee_id,
            'password' => 'password123',
        ])->assertStatus(200);

        // Karyawan check-in selfie tidak dicatat (pada jam shift aktif 08:05 WIB)
        Schedule::create([
            'user_id' => $this->karyawan->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-11-30',
        ]);
        Carbon::setTestNow(Carbon::parse('2026-11-30 08:05:00', 'Asia/Jakarta'));
        try {
            $photo = UploadedFile::fake()->image('selfie.jpg', 320, 320);
            $this->actingAs($this->karyawan)
                ->post('/api/presence/check-in', [
                    'latitude' => -6.91,
                    'longitude' => 107.61,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(200);
        } finally {
            Carbon::setTestNow();
        }

        // Karyawan maupun Admin yang mengajukan izin lewat portal mobile (source=mobile) tidak dicatat
        $this->actingAs($this->karyawan)
            ->postJson('/api/leave-requests', [
                'type' => 'sakit',
                'start_date' => '2026-11-28',
                'end_date' => '2026-11-28',
                'reason' => 'Flu berat',
                'attachment' => UploadedFile::fake()->create('surat_dokter_1.pdf', 100, 'application/pdf'),
                'source' => 'mobile',
            ])
            ->assertStatus(201);

        $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'type' => 'sakit',
                'start_date' => '2026-11-29',
                'end_date' => '2026-11-29',
                'reason' => 'Sakit kepala',
                'attachment' => UploadedFile::fake()->create('surat_dokter_2.pdf', 100, 'application/pdf'),
                'source' => 'mobile',
            ])
            ->assertStatus(201);

        $this->assertEquals(0, ActivityLog::count());
    }
}
