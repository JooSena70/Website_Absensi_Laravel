<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Attendance;
use App\Models\Division;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DualPortalAuthTest extends TestCase
{
    use RefreshDatabase;

    protected Division $division;
    protected OfficeLocation $office;
    protected Shift $shift;
    protected User $admin;
    protected User $karyawan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->division = Division::create([
            'code' => '01',
            'name' => 'Operasional',
            'is_active' => true,
        ]);

        $this->office = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka',
            'latitude' => -6.175,
            'longitude' => 106.827,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $this->shift = Shift::create([
            'division_id' => $this->division->id,
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'work_days' => '1,2,3,4,5',
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'employee_id' => '011226002',
            'name' => 'Administrator',
            'email' => 'admin@absensi.local',
            'password' => Hash::make('AdminPass123!'),
            'role' => 'admin',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2025-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->karyawan = User::create([
            'employee_id' => '010126010',
            'name' => 'Budi Karyawan',
            'email' => 'budi@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2025-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);
    }

    public function test_admin_with_presence_token_cannot_access_admin_endpoints(): void
    {
        $presenceToken = $this->admin->createToken('presensi_session', ['portal:presence'])->plainTextToken;

        $leave = LeaveRequest::create([
            'user_id' => $this->karyawan->id,
            'type' => 'sakit',
            'start_date' => '2026-12-05',
            'end_date' => '2026-12-05',
            'total_days' => 1,
            'reason' => 'Demam',
            'status' => 'menunggu',
        ]);

        $headers = ['Authorization' => 'Bearer ' . $presenceToken];

        $this->withHeaders($headers)->getJson('/api/dashboard/summary')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/attendances')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/users')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/settings')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/reports/monthly')->assertStatus(403);
        $this->withHeaders($headers)->postJson('/api/announcements', [
            'title' => 'Info',
            'content' => 'Isi',
        ])->assertStatus(403);
        $this->withHeaders($headers)->patchJson("/api/leave-requests/{$leave->id}/approval", [
            'action' => 'approve',
        ])->assertStatus(403);
    }

    public function test_admin_with_presence_token_is_restricted_to_own_data_on_shared_endpoints(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('attendances/other.jpg', 'fake-image');

        $otherLeave = LeaveRequest::create([
            'user_id' => $this->karyawan->id,
            'type' => 'sakit',
            'start_date' => '2026-12-05',
            'end_date' => '2026-12-05',
            'total_days' => 1,
            'reason' => 'Karyawan Sakit',
            'status' => 'menunggu',
        ]);

        $ownLeave = LeaveRequest::create([
            'user_id' => $this->admin->id,
            'type' => 'dinas',
            'start_date' => '2026-12-06',
            'end_date' => '2026-12-06',
            'total_days' => 1,
            'reason' => 'Dinas Admin',
            'status' => 'menunggu',
        ]);

        $otherAttendance = Attendance::create([
            'user_id' => $this->karyawan->id,
            'date' => '2026-12-04',
            'status' => 'hadir',
            'photo_path' => 'attendances/other.jpg',
        ]);

        Announcement::create([
            'title' => 'Pengumuman Umum',
            'content' => 'Untuk semua',
            'author_id' => $this->admin->id,
            'is_active' => true,
        ]);

        $presenceToken = $this->admin->createToken('presensi_session', ['portal:presence'])->plainTextToken;
        $headers = ['Authorization' => 'Bearer ' . $presenceToken];

        // Shared leave index only returns admin's own leave when called from presence portal
        $leaveListRes = $this->withHeaders($headers)->getJson('/api/leave-requests');
        $leaveListRes->assertStatus(200);
        $ids = collect($leaveListRes->json('data'))->pluck('id')->all();
        $this->assertSame([$ownLeave->id], $ids);

        // Cannot inspect other employee leave detail or attendance photo with presence token
        $this->withHeaders($headers)->getJson("/api/leave-requests/{$otherLeave->id}")->assertStatus(403);
        $this->withHeaders($headers)->getJson("/api/attendances/{$otherAttendance->id}/photo")->assertStatus(403);

        // Presence portal routes & announcements remain accessible
        $this->withHeaders($headers)->getJson('/api/presence/today')->assertStatus(200);
        $this->withHeaders($headers)->getJson('/api/announcements')->assertStatus(200);
    }

    public function test_admin_with_admin_token_cannot_call_presence_endpoints(): void
    {
        $adminToken = $this->admin->createToken('admin_session', ['portal:admin'])->plainTextToken;
        $headers = ['Authorization' => 'Bearer ' . $adminToken];

        $this->withHeaders($headers)->getJson('/api/presence/today')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/dashboard/summary')->assertStatus(200);
    }
}
