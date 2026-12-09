<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Division;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SupervisorScopeTest extends TestCase
{
    use RefreshDatabase;

    protected User $supervisorA;
    protected User $supervisorB;
    protected User $subordinateA;
    protected User $subordinateB;
    protected Shift $shift;

    protected function setUp(): void
    {
        parent::setUp();

        $division = Division::create(['code' => '01', 'name' => 'Operasional']);
        $divisionB = Division::create(['code' => '02', 'name' => 'Keuangan']);

        $this->supervisorA = User::create([
            'employee_id' => '012026001',
            'name' => 'Atasan A',
            'email' => 'atasanA@example.com',
            'password' => bcrypt('password'),
            'role' => 'atasan',
            'division_id' => $division->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->supervisorB = User::create([
            'employee_id' => '022026001',
            'name' => 'Atasan B',
            'email' => 'atasanB@example.com',
            'password' => bcrypt('password'),
            'role' => 'atasan',
            'division_id' => $divisionB->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->subordinateA = User::create([
            'employee_id' => '012026003',
            'name' => 'Bawahan Atasan A',
            'email' => 'subA@example.com',
            'password' => bcrypt('password'),
            'role' => 'karyawan',
            'supervisor_id' => $this->supervisorA->id,
            'division_id' => $division->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->subordinateB = User::create([
            'employee_id' => '022026002',
            'name' => 'Bawahan Atasan B',
            'email' => 'subB@example.com',
            'password' => bcrypt('password'),
            'role' => 'karyawan',
            'supervisor_id' => $this->supervisorB->id,
            'division_id' => $divisionB->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'employment_status' => 'tetap',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->shift = Shift::create([
            'division_id' => $division->id,
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_minutes' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);
    }

    public function test_supervisor_only_sees_own_subordinates_in_attendance_list(): void
    {
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $scheduleA = Schedule::create(['user_id' => $this->subordinateA->id, 'shift_id' => $this->shift->id, 'date' => $today]);
        $scheduleB = Schedule::create(['user_id' => $this->subordinateB->id, 'shift_id' => $this->shift->id, 'date' => $today]);

        Attendance::create([
            'user_id' => $this->subordinateA->id,
            'schedule_id' => $scheduleA->id,
            'date' => $today,
            'status' => 'hadir',
            'is_manual' => false,
        ]);

        Attendance::create([
            'user_id' => $this->subordinateB->id,
            'schedule_id' => $scheduleB->id,
            'date' => $today,
            'status' => 'hadir',
            'is_manual' => false,
        ]);

        // Atasan A membuka daftar absensi
        $response = $this->actingAs($this->supervisorA)->getJson('/api/attendances');

        $response->assertStatus(200);
        // Harus hanya muncul 1 data milik bawahan Atasan A
        $response->assertJsonCount(1, 'data');
        $response->assertJsonPath('data.0.user.id', $this->subordinateA->id);
    }

    public function test_supervisor_forbidden_from_viewing_other_subordinate_calendar(): void
    {
        // Atasan A mencoba membuka kalender bawahan Atasan B
        $response = $this->actingAs($this->supervisorA)->getJson("/api/calendar/users/{$this->subordinateB->id}");

        $response->assertStatus(403);
        $response->assertJson(['message' => 'Akses ditolak. Anda hanya dapat melihat kalender bawahan langsung.']);
    }
}
