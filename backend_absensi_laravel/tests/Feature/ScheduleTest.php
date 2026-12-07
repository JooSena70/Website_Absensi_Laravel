<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Division;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use App\Services\AbsenceSyncService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ScheduleTest extends TestCase
{
    use RefreshDatabase;

    protected Division $divisionA;
    protected Division $divisionB;
    protected OfficeLocation $location;
    protected Shift $shiftPagi;
    protected Shift $shiftSiang;
    protected Shift $shiftLibur;
    protected User $superAdmin;
    protected User $admin;
    protected User $atasanA;
    protected User $karyawanA;
    protected User $karyawanB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->divisionA = Division::create(['code' => '01', 'name' => 'Divisi A', 'is_active' => true]);
        $this->divisionB = Division::create(['code' => '02', 'name' => 'Divisi B', 'is_active' => true]);
        $this->location = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka 1',
            'latitude' => -6.91,
            'longitude' => 107.61,
            'radius_m' => 150,
            'is_active' => true,
        ]);

        $this->shiftPagi = Shift::create([
            'name' => 'Shift Pagi',
            'is_off' => false,
            'start_time' => '08:00:00',
            'end_time' => '16:00:00',
            'late_tolerance_min' => 15,
            'is_active' => true,
        ]);

        $this->shiftSiang = Shift::create([
            'name' => 'Shift Siang',
            'is_off' => false,
            'start_time' => '13:00:00',
            'end_time' => '21:00:00',
            'late_tolerance_min' => 15,
            'is_active' => true,
        ]);

        $this->shiftLibur = Shift::create([
            'name' => 'Libur',
            'is_off' => true,
            'start_time' => null,
            'end_time' => null,
            'late_tolerance_min' => 0,
            'is_active' => true,
        ]);

        $this->superAdmin = $this->makeUser('011226001', 'super_admin', $this->divisionA->id, 'sa@example.com');
        $this->admin = $this->makeUser('011226002', 'admin', $this->divisionA->id, 'adm@example.com');
        $this->atasanA = $this->makeUser('011226003', 'atasan', $this->divisionA->id, 'ata@example.com');
        $this->karyawanA = $this->makeUser('011226004', 'karyawan', $this->divisionA->id, 'ka@example.com', $this->atasanA->id);
        $this->karyawanB = $this->makeUser('021226005', 'karyawan', $this->divisionB->id, 'kb@example.com');
    }

    private function makeUser(string $nik, string $role, int $divisionId, string $email, ?int $supervisorId = null): User
    {
        return User::create([
            'employee_id' => $nik,
            'name' => strtoupper($role) . ' ' . $nik,
            'email' => $email,
            'password' => Hash::make('password123'),
            'role' => $role,
            'division_id' => $divisionId,
            'office_location_id' => $this->location->id,
            'supervisor_id' => $supervisorId,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'annual_leave_balance' => 12,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_super_admin_and_admin_can_schedule_all_roles_and_atasan_is_scoped_to_division_karyawan(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-06 09:00:00', 'Asia/Jakarta'));
        try {
            // Super admin sees all 5 active roles
            $saIndex = $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->getJson('/api/schedules?month=2026-12')
                ->assertStatus(200);
            $this->assertCount(5, $saIndex->json('users'));

            // Atasan only sees karyawan in own division (not self, not admin, not other division), and receives global shifts
            $atasanIndex = $this->actingAs($this->atasanA)
                ->withHeader('X-Portal', 'admin')
                ->getJson('/api/schedules?month=2026-12')
                ->assertStatus(200);
            $userIds = collect($atasanIndex->json('users'))->pluck('id')->all();
            $this->assertEquals([$this->karyawanA->id], $userIds);
            $this->assertCount(3, $atasanIndex->json('shifts'));

            // Atasan without division cannot view or schedule any user
            $atasanNoDiv = $this->makeUser('011226099', 'atasan', $this->divisionA->id, 'atasan_nodiv@example.com');
            $atasanNoDiv->update(['division_id' => null]);
            $noDivIndex = $this->actingAs($atasanNoDiv)
                ->withHeader('X-Portal', 'admin')
                ->getJson('/api/schedules?month=2026-12')
                ->assertStatus(200);
            $this->assertCount(0, $noDivIndex->json('users'));
            $karyawanNoDiv = $this->makeUser('011226098', 'karyawan', $this->divisionA->id, 'knodiv@example.com');
            $karyawanNoDiv->update(['division_id' => null]);
            $this->actingAs($atasanNoDiv)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [['user_id' => $karyawanNoDiv->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id]],
                ])
                ->assertStatus(403);

            // Atasan can schedule karyawan in own division
            $this->actingAs($this->atasanA)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanA->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id],
                    ],
                ])
                ->assertStatus(200);

            $this->assertDatabaseHas('schedules', [
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-07',
                'shift_id' => $this->shiftPagi->id,
            ]);

            // Atasan cannot schedule karyawan from other division
            $this->actingAs($this->atasanA)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanB->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id],
                    ],
                ])
                ->assertStatus(403);

            // Atasan cannot schedule self
            $this->actingAs($this->atasanA)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->atasanA->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id],
                    ],
                ])
                ->assertStatus(403);

            // Karyawan rejected
            $this->actingAs($this->karyawanA)
                ->getJson('/api/schedules?month=2026-12')
                ->assertStatus(403);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_batch_commit_rejects_past_date_for_admin_and_atasan_and_requires_reason_for_super_admin(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-06 10:00:00', 'Asia/Jakarta'));
        try {
            $payload = [
                'changes' => [
                    ['user_id' => $this->karyawanA->id, 'date' => '2026-12-05', 'shift_id' => $this->shiftPagi->id],
                ],
            ];

            $this->actingAs($this->admin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', $payload)
                ->assertStatus(403);

            $this->actingAs($this->atasanA)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', $payload)
                ->assertStatus(403);

            // Super admin without reason -> 422
            $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', $payload)
                ->assertStatus(422)
                ->assertJsonValidationErrors(['reason']);

            // Super admin with reason -> 200 & logged
            $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => $payload['changes'],
                    'reason' => 'Koreksi jadwal lupa input kemarin',
                ])
                ->assertStatus(200);

            $this->assertDatabaseHas('schedules', [
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-05',
                'shift_id' => $this->shiftPagi->id,
            ]);

            $this->assertDatabaseHas('activity_logs', [
                'user_id' => $this->superAdmin->id,
                'module' => 'Jadwal',
            ]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_past_date_belum_absen_can_be_overridden_by_super_admin_while_real_attendance_is_locked(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-06 10:00:00', 'Asia/Jakarta'));
        try {
            // 1. Auto belum_absen without check-in on 2026-12-04 -> super_admin can override to Libur & auto-delete belum_absen
            $schBelum = Schedule::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-04',
                'shift_id' => $this->shiftPagi->id,
            ]);
            Attendance::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-04',
                'shift_id' => $this->shiftPagi->id,
                'schedule_id' => $schBelum->id,
                'status' => 'belum_absen',
                'checkout_status' => '-',
            ]);

            $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanA->id, 'date' => '2026-12-04', 'shift_id' => $this->shiftLibur->id],
                    ],
                    'reason' => 'Tukar jadwal libur tanggal 4',
                ])
                ->assertStatus(200)
                ->assertJsonPath('cleared_absence_count', 1);

            $this->assertDatabaseHas('schedules', [
                'id' => $schBelum->id,
                'shift_id' => $this->shiftLibur->id,
            ]);
            $this->assertDatabaseMissing('attendances', [
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-04',
            ]);

            // 2. Real checked-in attendance on 2026-12-03 -> strictly locked even for super_admin
            $schHadir = Schedule::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-03',
                'shift_id' => $this->shiftPagi->id,
            ]);
            Attendance::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-03',
                'shift_id' => $this->shiftPagi->id,
                'schedule_id' => $schHadir->id,
                'status' => 'hadir',
                'checked_in_at' => '2026-12-03 08:00:00',
                'checkout_status' => 'sudah',
            ]);

            $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanA->id, 'date' => '2026-12-03', 'shift_id' => $this->shiftSiang->id],
                    ],
                    'reason' => 'Ingin ubah jadwal hadir',
                ])
                ->assertStatus(422);

            // 3. Approved cuti attendance on 2026-12-02 -> strictly locked
            $schCuti = Schedule::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-02',
                'shift_id' => $this->shiftPagi->id,
            ]);
            Attendance::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-02',
                'shift_id' => $this->shiftPagi->id,
                'schedule_id' => $schCuti->id,
                'status' => 'cuti',
                'checkout_status' => '-',
            ]);

            $this->actingAs($this->superAdmin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanA->id, 'date' => '2026-12-02', 'shift_id' => $this->shiftSiang->id],
                    ],
                    'reason' => 'Ingin ubah jadwal cuti',
                ])
                ->assertStatus(422);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_index_returns_approved_leaves_and_holidays_for_month(): void
    {
        Holiday::create(['date' => '2026-12-25', 'name' => 'Hari Raya Natal']);
        LeaveRequest::create([
            'user_id' => $this->karyawanA->id,
            'type' => 'cuti',
            'leave_type_name' => 'Cuti Tahunan',
            'start_date' => '2026-12-14',
            'end_date' => '2026-12-15',
            'total_days' => 2,
            'reason' => 'Acara keluarga',
            'status' => 'disetujui',
            'approved_by' => $this->superAdmin->id,
        ]);

        $res = $this->actingAs($this->superAdmin)
            ->withHeader('X-Portal', 'admin')
            ->getJson('/api/schedules?month=2026-12')
            ->assertStatus(200);

        $this->assertCount(1, $res->json('holidays'));
        $this->assertCount(1, $res->json('leaves'));
    }

    public function test_absence_sync_calendar_and_report_follow_individual_schedules_including_holiday_override(): void
    {
        // Weekend & Holiday active schedules vs Libur vs unscheduled
        Holiday::create(['date' => '2026-12-25', 'name' => 'Hari Raya Natal']);

        // karyawanA dijadwalkan Libur pada 2026-12-11 (Jumat), aktif Pagi pada 2026-12-12 (Sabtu), dan aktif Pagi pada 2026-12-25 (Libur Nasional)
        Schedule::create(['user_id' => $this->karyawanA->id, 'date' => '2026-12-11', 'shift_id' => $this->shiftLibur->id]);
        Schedule::create(['user_id' => $this->karyawanA->id, 'date' => '2026-12-12', 'shift_id' => $this->shiftPagi->id]);
        Schedule::create(['user_id' => $this->karyawanA->id, 'date' => '2026-12-25', 'shift_id' => $this->shiftPagi->id]);

        // karyawanB tidak dijadwalkan sama sekali
        Carbon::setTestNow(Carbon::parse('2026-12-25 18:00:00', 'Asia/Jakarta'));
        try {
            app(AbsenceSyncService::class)->sync();

            // Libur & unscheduled TIDAK ditandai belum_absen
            $this->assertDatabaseMissing('attendances', ['user_id' => $this->karyawanA->id, 'date' => '2026-12-11']);
            $this->assertDatabaseMissing('attendances', ['user_id' => $this->karyawanB->id, 'date' => '2026-12-12']);

            // Jadwal aktif pada Sabtu (12) & Libur Nasional (25) tetap ditandai belum_absen setelah jam tutup
            $this->assertTrue(
                \App\Models\Attendance::where('user_id', $this->karyawanA->id)
                    ->whereDate('date', '2026-12-12')
                    ->where('status', 'belum_absen')
                    ->where('shift_id', $this->shiftPagi->id)
                    ->exists()
            );
            $this->assertTrue(
                \App\Models\Attendance::where('user_id', $this->karyawanA->id)
                    ->whereDate('date', '2026-12-25')
                    ->where('status', 'belum_absen')
                    ->where('shift_id', $this->shiftPagi->id)
                    ->exists()
            );

            // Calendar user: 11 (is_off) & 14 (unscheduled) berstatus 'libur', 12 berstatus 'belum_absen'
            $calRes = $this->actingAs($this->admin)
                ->withHeader('X-Portal', 'admin')
                ->getJson("/api/calendar/users/{$this->karyawanA->id}?month=2026-12")
                ->assertStatus(200);
            $days = collect($calRes->json('days'));
            $this->assertSame('libur', $days->firstWhere('date', '2026-12-11')['status']);
            $this->assertSame('libur', $days->firstWhere('date', '2026-12-14')['status']);
            $this->assertSame('belum_absen', $days->firstWhere('date', '2026-12-12')['status']);

            // ReportController: total_hari karyawanA = 2 (Sabtu 12 + Natal 25, Libur 11 tidak dihitung)
            $reportRes = $this->actingAs($this->admin)
                ->withHeader('X-Portal', 'admin')
                ->getJson('/api/reports/monthly?month=2026-12')
                ->assertStatus(200);
            $rowA = collect($reportRes->json('data'))->firstWhere('user_id', $this->karyawanA->id);
            $this->assertSame(2, $rowA['total_hari']);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_calendar_summary_counts_attendances_accurately_and_batch_blocks_approved_leaves(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-06 10:00:00', 'Asia/Jakarta'));
        try {
            Schedule::create(['user_id' => $this->karyawanA->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id]);
            Schedule::create(['user_id' => $this->karyawanB->id, 'date' => '2026-12-07', 'shift_id' => $this->shiftPagi->id]);
            Attendance::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-07',
                'shift_id' => $this->shiftPagi->id,
                'status' => 'hadir',
                'checked_in_at' => '2026-12-07 07:55:00',
            ]);
            Attendance::create([
                'user_id' => $this->karyawanB->id,
                'date' => '2026-12-07',
                'shift_id' => $this->shiftPagi->id,
                'status' => 'dinas',
            ]);

            Schedule::create(['user_id' => $this->karyawanA->id, 'date' => '2026-12-08', 'shift_id' => $this->shiftPagi->id]);
            Attendance::create([
                'user_id' => $this->karyawanA->id,
                'date' => '2026-12-08',
                'shift_id' => $this->shiftPagi->id,
                'status' => 'alpha',
            ]);

            $sumRes = $this->actingAs($this->admin)
                ->withHeader('X-Portal', 'admin')
                ->getJson('/api/calendar/summary?month=2026-12')
                ->assertStatus(200);

            $days = collect($sumRes->json('days'));
            $dec07 = $days->firstWhere('date', '2026-12-07');
            $dec08 = $days->firstWhere('date', '2026-12-08');
            $this->assertSame(1, $dec07['hadir']);
            $this->assertSame(1, $dec07['dinas']);
            $this->assertSame(0, $dec07['belum_absen']);
            $this->assertSame(1, $dec08['alpha']);

            // Batch rejects modifying approved leave day even without attendance row
            LeaveRequest::create([
                'user_id' => $this->karyawanA->id,
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Tahunan',
                'start_date' => '2026-12-20',
                'end_date' => '2026-12-21',
                'total_days' => 2,
                'reason' => 'Libur',
                'status' => 'disetujui',
                'approved_by' => $this->superAdmin->id,
            ]);

            $this->actingAs($this->admin)
                ->withHeader('X-Portal', 'admin')
                ->postJson('/api/schedules/batch', [
                    'changes' => [
                        ['user_id' => $this->karyawanA->id, 'date' => '2026-12-20', 'shift_id' => $this->shiftPagi->id],
                    ],
                ])
                ->assertStatus(422);
        } finally {
            Carbon::setTestNow();
        }
    }
}
