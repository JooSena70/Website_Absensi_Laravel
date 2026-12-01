<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Division;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AnnouncementTest extends TestCase
{
    use RefreshDatabase;

    protected Division $divisionA;
    protected Division $divisionB;
    protected User $superAdmin;
    protected User $admin;
    protected User $supervisorA;
    protected User $employeeA;
    protected User $employeeB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->divisionA = Division::create([
            'code' => '01',
            'name' => 'Teknologi Informasi',
            'is_active' => true,
        ]);

        $this->divisionB = Division::create([
            'code' => '02',
            'name' => 'Pelayanan',
            'is_active' => true,
        ]);

        $this->superAdmin = User::create([
            'employee_id' => '011226001',
            'name' => 'Super Admin',
            'email' => 'sa@absensi.local',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->admin = User::create([
            'employee_id' => '011226002',
            'name' => 'Admin HRD',
            'email' => 'admin@absensi.local',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->supervisorA = User::create([
            'employee_id' => '011226003',
            'name' => 'Atasan TI',
            'email' => 'atasan@absensi.local',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->employeeA = User::create([
            'employee_id' => '011226004',
            'name' => 'Karyawan TI',
            'email' => 'empA@absensi.local',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->employeeB = User::create([
            'employee_id' => '021226001',
            'name' => 'Karyawan Pelayanan',
            'email' => 'empB@absensi.local',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionB->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_admin_and_super_admin_can_create_and_delete_announcements(): void
    {
        // 1. Admin buat pengumuman untuk semua karyawan (target_division_id = null) dengan tanggal terbit manual
        $resAll = $this->actingAs($this->admin)->postJson('/api/announcements', [
            'title' => 'Libur Nasional Desember',
            'content' => 'Kantor tutup pada hari libur nasional yang telah ditetapkan.',
            'target_division_id' => null,
            'published_at' => '2026-12-25',
        ]);

        $resAll->assertStatus(201)
            ->assertJsonPath('data.title', 'Libur Nasional Desember')
            ->assertJsonPath('data.target_division_id', null)
            ->assertJsonPath('data.published_at', '2026-12-25');

        $allId = $resAll->json('data.id');

        // 2. Super Admin buat pengumuman khusus Divisi A
        $resDiv = $this->actingAs($this->superAdmin)->postJson('/api/announcements', [
            'title' => 'Pemeliharaan Server',
            'content' => 'Tim TI harap stand by pukul 20:00 WIB.',
            'target_division_id' => $this->divisionA->id,
        ]);

        $resDiv->assertStatus(201)
            ->assertJsonPath('data.target_division_id', $this->divisionA->id)
            ->assertJsonPath('data.target_division.name', 'Teknologi Informasi');

        // 3. Validasi gagal jika judul/isi kosong
        $this->actingAs($this->admin)
            ->postJson('/api/announcements', ['title' => '', 'content' => ''])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title', 'content']);

        // 4. Admin dapat menghapus pengumuman
        $this->actingAs($this->admin)
            ->deleteJson("/api/announcements/{$allId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('announcements', ['id' => $allId]);
    }

    public function test_supervisor_and_employee_cannot_create_or_delete_announcements(): void
    {
        $ann = Announcement::create([
            'title' => 'Info Umum',
            'content' => 'Isi info umum.',
            'target_division_id' => null,
            'author_id' => $this->admin->id,
            'is_active' => true,
        ]);

        foreach ([$this->supervisorA, $this->employeeA] as $user) {
            $this->actingAs($user)->postJson('/api/announcements', [
                'title' => 'Coba Buat',
                'content' => 'Seharusnya ditolak.',
            ])->assertStatus(403);

            $this->actingAs($user)->deleteJson("/api/announcements/{$ann->id}")
                ->assertStatus(403);
        }
    }

    public function test_announcements_list_is_scoped_by_division_for_non_admins(): void
    {
        $all = Announcement::create([
            'title' => 'Untuk Semua',
            'content' => 'Berlaku untuk seluruh pegawai.',
            'target_division_id' => null,
            'author_id' => $this->admin->id,
            'is_active' => true,
        ]);

        $onlyA = Announcement::create([
            'title' => 'Khusus Divisi TI',
            'content' => 'Rapat tim TI.',
            'target_division_id' => $this->divisionA->id,
            'author_id' => $this->superAdmin->id,
            'is_active' => true,
        ]);

        $onlyB = Announcement::create([
            'title' => 'Khusus Pelayanan',
            'content' => 'Briefing loket pelayanan.',
            'target_division_id' => $this->divisionB->id,
            'author_id' => $this->admin->id,
            'is_active' => true,
        ]);

        // Admin & Super Admin melihat semua (3)
        $this->actingAs($this->admin)
            ->getJson('/api/announcements')
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');

        // Atasan & Karyawan Divisi A melihat 'Untuk Semua' dan 'Khusus Divisi TI' (2)
        foreach ([$this->supervisorA, $this->employeeA] as $userA) {
            $this->actingAs($userA)
                ->getJson('/api/announcements')
                ->assertStatus(200)
                ->assertJsonCount(2, 'data')
                ->assertJsonFragment(['title' => $all->title])
                ->assertJsonFragment(['title' => $onlyA->title])
                ->assertJsonMissing(['title' => $onlyB->title]);
        }

        // Karyawan Divisi B melihat 'Untuk Semua' dan 'Khusus Pelayanan' (2)
        $this->actingAs($this->employeeB)
            ->getJson('/api/announcements')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['title' => $all->title])
            ->assertJsonFragment(['title' => $onlyB->title])
            ->assertJsonMissing(['title' => $onlyA->title]);
    }
}
