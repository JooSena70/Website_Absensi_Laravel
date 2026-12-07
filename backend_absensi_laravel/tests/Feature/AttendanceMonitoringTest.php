<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AttendanceMonitoringTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;
    protected User $admin;
    protected User $supervisorA;
    protected User $employeeA;
    protected User $employeeB;
    protected Division $divisionA;
    protected Division $divisionB;
    protected Shift $shiftPagi;
    protected OfficeLocation $locationPusat;

    protected function setUp(): void
    {
        parent::setUp();

        $this->divisionA = Division::create(['code' => '01', 'name' => 'Supplier', 'is_active' => true]);
        $this->divisionB = Division::create(['code' => '02', 'name' => 'Keuangan', 'is_active' => true]);

        $this->shiftPagi = Shift::create([
            'division_id' => $this->divisionA->id,
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '16:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        $this->locationPusat = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka No. 1',
            'latitude' => -6.944323,
            'longitude' => 107.663327,
            'radius_m' => 150,
            'is_active' => true,
        ]);

        $this->superAdmin = User::create([
            'employee_id' => '010126001',
            'name' => 'Super Administrator',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->admin = User::create([
            'employee_id' => '010126002',
            'name' => 'Administrator Kepegawaian',
            'email' => 'admin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->supervisorA = User::create([
            'employee_id' => '010126003',
            'name' => 'Rusdi Bambang',
            'email' => 'rusdi@example.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->employeeA = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionA->id,
            'supervisor_id' => $this->supervisorA->id,
            'office_location_id' => $this->locationPusat->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->employeeB = User::create([
            'employee_id' => '020926002',
            'name' => 'Budi Santoso',
            'email' => 'budi@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionB->id,
            'office_location_id' => $this->locationPusat->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_can_list_daily_attendances_with_summary_counters(): void
    {
        $today = '2026-11-15';

        // Hadir Tepat Waktu
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'shift_id' => $this->shiftPagi->id,
            'status' => 'hadir',
            'checked_in_at' => "{$today} 07:55:00",
            'checkout_status' => 'sudah',
            'checked_out_at' => "{$today} 16:05:00",
            'is_manual' => false,
        ]);

        // Terlambat
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => $today,
            'shift_id' => $this->shiftPagi->id,
            'status' => 'telat',
            'checked_in_at' => "{$today} 08:25:00",
            'late_minutes' => 25,
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson("/api/attendances?date={$today}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data',
                'summary' => [
                    'semua',
                    'tepat_waktu',
                    'terlambat',
                    'belum_absen_pulang',
                    'presensi_manual',
                    'sakit',
                    'cuti',
                    'dinas',
                    'alpha',
                ],
            ])
            ->assertJsonPath('summary.semua', 2)
            ->assertJsonPath('summary.tepat_waktu', 1)
            ->assertJsonPath('summary.terlambat', 1)
            ->assertJsonPath('summary.belum_absen_pulang', 1);
    }

    public function test_can_filter_suspicious_attendances(): void
    {
        $today = '2026-11-15';

        // Hadir Normal (Akurasi 10m, Jarak 20m)
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'shift_id' => $this->shiftPagi->id,
            'status' => 'hadir',
            'checked_in_at' => "{$today} 07:55:00",
            'checkin_distance_m' => 20,
            'checkin_accuracy_m' => 10,
        ]);

        // Hadir Mencurigakan (Akurasi 150m)
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => $today,
            'shift_id' => $this->shiftPagi->id,
            'status' => 'hadir',
            'checked_in_at' => "{$today} 08:00:00",
            'checkin_distance_m' => 30,
            'checkin_accuracy_m' => 150,
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson("/api/attendances?date={$today}&status=suspicious");

        $response->assertStatus(200)
            ->assertJsonPath('summary.mencurigakan', 1)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.is_suspicious', true);
    }

    public function test_supervisor_is_scoped_to_their_division_subordinates(): void
    {
        $today = '2026-11-15';

        // Divisi A (Enzo)
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'hadir',
            'shift_id' => $this->shiftPagi->id,
        ]);

        // Divisi B (Budi)
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => $today,
            'status' => 'hadir',
            'shift_id' => $this->shiftPagi->id,
        ]);

        // Supervisor A hanya melihat Enzo Ferarri
        $response = $this->actingAs($this->supervisorA)
            ->getJson("/api/attendances?date={$today}");

        $response->assertStatus(200)
            ->assertJsonPath('summary.semua', 1)
            ->assertJsonPath('data.0.user.name', 'Enzo Ferarri');
    }

    public function test_can_view_attendance_detail(): void
    {
        $today = '2026-11-15';
        $att = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'hadir',
            'shift_id' => $this->shiftPagi->id,
            'checkin_latitude' => -6.944323,
            'checkin_longitude' => 107.663327,
            'checkin_distance_m' => 45.5,
            'checkout_status' => 'sudah',
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson("/api/attendances/{$att->id}");

        $response->assertStatus(200)
            ->assertJsonPath('data.id', $att->id)
            ->assertJsonPath('data.user.name', 'Enzo Ferarri')
            ->assertJsonPath('data.checkin_latitude', -6.944323);
    }

    public function test_can_correct_attendance_with_reason(): void
    {
        $today = '2026-11-15';
        $att = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'alpha',
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        // Gagal tanpa alasan
        $resFail = $this->actingAs($this->admin)
            ->putJson("/api/admin/attendances/{$att->id}", [
                'status' => 'hadir',
                'checkout_status' => 'sudah',
            ]);
        $resFail->assertStatus(422);

        // Berhasil dengan alasan koreksi
        $resSuccess = $this->actingAs($this->admin)
            ->putJson("/api/admin/attendances/{$att->id}", [
                'status' => 'hadir',
                'checkout_status' => 'sudah',
                'reason' => 'Pegawai hadir di kantor namun terkendala jaringan saat check-in.',
            ]);

        $resSuccess->assertStatus(200)
            ->assertJsonPath('data.status', 'hadir')
            ->assertJsonPath('data.checkout_status', 'sudah')
            ->assertJsonPath('data.is_manual', false);

        // Terverifikasi tersimpan di attendance_corrections
        $this->assertDatabaseHas('attendance_corrections', [
            'attendance_id' => $att->id,
            'old_status' => 'alpha',
            'new_status' => 'hadir',
            'reason' => 'Pegawai hadir di kantor namun terkendala jaringan saat check-in.',
        ]);
    }

    public function test_can_fetch_monthly_attendance_report(): void
    {
        $month = '2026-11';
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => "{$month}-02",
            'status' => 'hadir',
            'checkout_status' => 'sudah',
        ]);
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => "{$month}-03",
            'status' => 'telat',
            'checkout_status' => 'sudah',
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson("/api/reports/monthly?month={$month}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'month',
                'total_users',
                'data' => [
                    '*' => [
                        'user_id',
                        'name',
                        'employee_id',
                        'division_name',
                        'hadir',
                        'telat',
                        'total_hadir',
                    ],
                ],
            ]);
    }

    public function test_can_export_daily_attendance_csv(): void
    {
        $today = '2026-11-15';
        Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'hadir',
        ]);

        $response = $this->actingAs($this->admin)
            ->get("/api/attendances/export?date={$today}");

        $response->assertStatus(200);
        $this->assertTrue($response->headers->has('content-disposition'));
    }

    public function test_user_calendar_does_not_mark_unworked_or_future_days_as_attended(): void
    {
        // Karyawan baru gabung 20 November 2026
        $newEmployee = User::create([
            'employee_id' => '011126003',
            'name' => 'Rudolf',
            'email' => 'rudolf@example.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionA->id,
            'join_date' => '2026-11-20',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson("/api/calendar/users/{$newEmployee->id}?month=2026-11");

        $response->assertStatus(200);
        $days = collect($response->json('days'));

        // Tanggal 1-19 Nov (sebelum join_date) TIDAK BOLEH berstatus hadir
        $day10 = $days->firstWhere('date', '2026-11-10');
        $this->assertNotEquals('hadir', $day10['status']);

        // Tanggal 25 Nov (di masa depan) TIDAK BOLEH berstatus hadir
        $day25 = $days->firstWhere('date', '2026-11-25');
        $this->assertNotEquals('hadir', $day25['status']);
    }

    public function test_supervisor_proposes_correction_pending_admin_approval(): void
    {
        $today = '2026-11-15';
        $attA = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'alpha',
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        $attB = Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => $today,
            'status' => 'alpha',
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        // Atasan tidak boleh koreksi pegawai divisi lain
        $this->actingAs($this->supervisorA)
            ->putJson("/api/admin/attendances/{$attB->id}", [
                'status' => 'hadir',
                'checkout_status' => 'sudah',
                'reason' => 'Lintas divisi harus ditolak.',
            ])
            ->assertStatus(403);

        // Atasan mengajukan usulan koreksi divisinya -> 201, status kehadiran BELUM berubah
        $res = $this->actingAs($this->supervisorA)
            ->putJson("/api/admin/attendances/{$attA->id}", [
                'status' => 'hadir',
                'checkout_status' => 'sudah',
                'reason' => 'Pegawai hadir lapangan dengan bukti foto.',
            ]);

        $res->assertStatus(201)
            ->assertJsonPath('pending_approval', true);

        $this->assertDatabaseHas('attendances', [
            'id' => $attA->id,
            'status' => 'alpha',
            'checkout_status' => 'belum',
        ]);

        $this->assertDatabaseHas('attendance_corrections', [
            'attendance_id' => $attA->id,
            'corrected_by' => $this->supervisorA->id,
            'old_status' => 'alpha',
            'new_status' => 'hadir',
            'status' => 'menunggu',
        ]);

        // Tidak boleh mengirim usulan ganda saat masih menunggu
        $this->actingAs($this->supervisorA)
            ->putJson("/api/admin/attendances/{$attA->id}", [
                'status' => 'sakit',
                'reason' => 'Usulan ganda.',
            ])
            ->assertStatus(422);
    }

    public function test_admin_can_list_and_approve_or_reject_correction_proposal(): void
    {
        $today = '2026-11-15';
        $att1 = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => $today,
            'status' => 'alpha',
            'checkout_status' => 'belum',
        ]);
        $att2 = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => '2026-11-16',
            'status' => 'telat',
            'checkout_status' => 'belum',
        ]);

        $corr1 = AttendanceCorrection::create([
            'attendance_id' => $att1->id,
            'corrected_by' => $this->supervisorA->id,
            'old_status' => 'alpha',
            'new_status' => 'hadir',
            'old_checkout_status' => 'belum',
            'new_checkout_status' => 'sudah',
            'reason' => 'Lupa absen karena rapat pagi.',
            'status' => 'menunggu',
        ]);

        $corr2 = AttendanceCorrection::create([
            'attendance_id' => $att2->id,
            'corrected_by' => $this->supervisorA->id,
            'old_status' => 'telat',
            'new_status' => 'hadir',
            'old_checkout_status' => 'belum',
            'new_checkout_status' => 'sudah',
            'reason' => 'Kendala GPS.',
            'status' => 'menunggu',
        ]);

        // Atasan dilarang memutuskan usulan
        $this->actingAs($this->supervisorA)
            ->patchJson("/api/attendance-corrections/{$corr1->id}/approval", [
                'status' => 'disetujui',
            ])
            ->assertStatus(403);

        // Admin mengambil daftar usulan koreksi
        $this->actingAs($this->admin)
            ->getJson('/api/attendance-corrections')
            ->assertStatus(200)
            ->assertJsonPath('summary.menunggu', 2)
            ->assertJsonCount(2, 'data');

        // Tolak tanpa alasan gagal 422
        $this->actingAs($this->admin)
            ->patchJson("/api/attendance-corrections/{$corr2->id}/approval", [
                'status' => 'ditolak',
            ])
            ->assertStatus(422);

        // Admin menolak corr2 dengan alasan -> Attendance tetap 'telat'
        $this->actingAs($this->admin)
            ->patchJson("/api/attendance-corrections/{$corr2->id}/approval", [
                'status' => 'ditolak',
                'rejection_reason' => 'Tidak ada bukti pendukung.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'ditolak');

        $this->assertDatabaseHas('attendances', [
            'id' => $att2->id,
            'status' => 'telat',
        ]);

        // Admin menyetujui corr1 -> Attendance berubah ke 'hadir' & 'sudah'
        $this->actingAs($this->admin)
            ->patchJson("/api/attendance-corrections/{$corr1->id}/approval", [
                'status' => 'disetujui',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'disetujui')
            ->assertJsonPath('data.approved_by', $this->admin->id);

        $this->assertDatabaseHas('attendances', [
            'id' => $att1->id,
            'status' => 'hadir',
            'checkout_status' => 'sudah',
            'is_manual' => false,
        ]);
    }

    public function test_supervisor_can_cancel_pending_correction_proposal(): void
    {
        $att = Attendance::create([
            'user_id' => $this->employeeA->id,
            'date' => '2026-11-17',
            'status' => 'alpha',
            'checkout_status' => 'belum',
        ]);

        $pending = AttendanceCorrection::create([
            'attendance_id' => $att->id,
            'corrected_by' => $this->supervisorA->id,
            'old_status' => 'alpha',
            'new_status' => 'hadir',
            'reason' => 'Salah klik status.',
            'status' => 'menunggu',
        ]);

        // Karyawan biasa tidak berhak membatalkan usulan atasan
        $this->actingAs($this->employeeA)
            ->deleteJson("/api/attendance-corrections/{$pending->id}")
            ->assertStatus(403);

        // Atasan pengusul berhasil membatalkan usulan yang masih menunggu
        $this->actingAs($this->supervisorA)
            ->deleteJson("/api/attendance-corrections/{$pending->id}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('attendance_corrections', [
            'id' => $pending->id,
        ]);

        // Usulan yang sudah disetujui tidak dapat dibatalkan
        $approved = AttendanceCorrection::create([
            'attendance_id' => $att->id,
            'corrected_by' => $this->supervisorA->id,
            'old_status' => 'alpha',
            'new_status' => 'sakit',
            'reason' => 'Sudah disetujui.',
            'status' => 'disetujui',
            'approved_by' => $this->admin->id,
        ]);

        $this->actingAs($this->supervisorA)
            ->deleteJson("/api/attendance-corrections/{$approved->id}")
            ->assertStatus(422);
    }

    public function test_monthly_report_supports_discipline_and_late_ranking_sorts(): void
    {
        $month = '2026-11';

        // Employee A: 3 hari hadir tepat waktu -> 100% disiplin, 3 hadir
        foreach (['02', '03', '04'] as $day) {
            Attendance::create([
                'user_id' => $this->employeeA->id,
                'date' => "{$month}-{$day}",
                'status' => 'hadir',
                'late_minutes' => 0,
            ]);
        }

        // Supervisor A: 2 hari hadir tepat waktu -> 100% disiplin, 2 hadir
        foreach (['02', '03'] as $day) {
            Attendance::create([
                'user_id' => $this->supervisorA->id,
                'date' => "{$month}-{$day}",
                'status' => 'hadir',
                'late_minutes' => 0,
            ]);
        }

        // Employee B (Divisi B): 1 hadir, 2 telat (25+40=65 menit), 1 alpha -> 25% disiplin
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => "{$month}-02",
            'status' => 'hadir',
            'late_minutes' => 0,
        ]);
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => "{$month}-03",
            'status' => 'telat',
            'late_minutes' => 25,
        ]);
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => "{$month}-04",
            'status' => 'telat',
            'late_minutes' => 40,
        ]);
        Attendance::create([
            'user_id' => $this->employeeB->id,
            'date' => "{$month}-05",
            'status' => 'alpha',
            'late_minutes' => 0,
        ]);

        // 1. Sort paling disiplin
        $resDiscipline = $this->actingAs($this->admin)
            ->getJson("/api/reports/monthly?month={$month}&sort=discipline");

        $resDiscipline->assertStatus(200)
            ->assertJsonPath('data.0.user_id', $this->employeeA->id)
            ->assertJsonPath('data.0.discipline_rate', 100)
            ->assertJsonPath('data.1.user_id', $this->supervisorA->id)
            ->assertJsonPath('data.2.user_id', $this->employeeB->id)
            ->assertJsonPath('data.2.discipline_rate', 25);

        // 2. Sort keterlambatan tertinggi
        $resLate = $this->actingAs($this->admin)
            ->getJson("/api/reports/monthly?month={$month}&sort=late");

        $resLate->assertStatus(200)
            ->assertJsonPath('data.0.user_id', $this->employeeB->id)
            ->assertJsonPath('data.0.total_late_minutes', 65);

        // 3. Supervisor hanya melihat divisinya sendiri
        $resSup = $this->actingAs($this->supervisorA)
            ->getJson("/api/reports/monthly?month={$month}&sort=discipline");

        $resSup->assertStatus(200)
            ->assertJsonMissing(['user_id' => $this->employeeB->id]);
    }

    public function test_auto_alpha_marks_absent_employees_after_shift_ends_and_syncs_across_views(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-30 09:00:00', 'Asia/Jakarta'));
        try {
            $createdAtTarget = Carbon::parse('2026-11-30 09:00:00', 'Asia/Jakarta');
            User::whereIn('id', [$this->admin->id, $this->superAdmin->id])->update([
                'created_at' => $createdAtTarget,
            ]);
            $absentUser = User::create([
                'employee_id' => '011126090',
                'name' => 'Pegawai Tidak Absen',
                'email' => 'absent@gmail.com',
                'password' => Hash::make('password123'),
                'role' => 'karyawan',
                'division_id' => $this->divisionA->id,
                'office_location_id' => $this->locationPusat->id,
                'join_date' => '2026-11-01',
                'is_active' => true,
            ]);

            $inactiveUser = User::create([
                'employee_id' => '011126091',
                'name' => 'Pegawai Nonaktif',
                'email' => 'nonaktif@gmail.com',
                'password' => Hash::make('password123'),
                'role' => 'karyawan',
                'division_id' => $this->divisionA->id,
                'office_location_id' => $this->locationPusat->id,
                'join_date' => '2026-11-01',
                'is_active' => false,
            ]);

            foreach ([$absentUser, $this->admin, $this->superAdmin, $inactiveUser] as $schUser) {
                Schedule::create([
                    'user_id' => $schUser->id,
                    'shift_id' => $this->shiftPagi->id,
                    'date' => '2026-11-30',
                ]);
            }

            // Sebelum 17:00 belum tercatat belum_absen maupun alpha
            $this->actingAs($this->admin)
                ->getJson('/api/attendances?date=2026-11-30')
                ->assertStatus(200)
                ->assertJsonPath('summary.alpha', 0)
                ->assertJsonPath('summary.belum_absen', 0);

            // Setelah jam kerja selesai (17:05 > 17:00)
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:05:00', 'Asia/Jakarta'));

            // Command console tetap berjalan bersih tanpa model Schedule lama
            $this->artisan('attendance:mark-absent')->assertExitCode(0);

            // Aktif (termasuk Admin & Super Admin) tercatat belum_absen (bukan alpha otomatis), nonaktif TIDAK tercatat
            foreach ([$absentUser, $this->admin, $this->superAdmin] as $expectedAbsentUser) {
                $this->assertTrue(
                    Attendance::where('user_id', $expectedAbsentUser->id)
                        ->whereDate('date', '2026-11-30')
                        ->where('status', 'belum_absen')
                        ->exists()
                );
            }
            $this->assertFalse(
                Attendance::where('user_id', $inactiveUser->id)
                    ->whereDate('date', '2026-11-30')
                    ->exists()
            );

            // Sinkron di halaman karyawan & monitoring/dashboard admin (KPI alpha tetap 0 sebelum diputuskan)
            $this->actingAs($absentUser)
                ->getJson('/api/presence/today')
                ->assertStatus(200)
                ->assertJsonPath('data.attendance.status', 'belum_absen');

            $this->actingAs($this->admin)
                ->getJson('/api/attendances?date=2026-11-30&status=belum_absen')
                ->assertStatus(200)
                ->assertJsonFragment(['user_id' => $absentUser->id]);

            $expectedBelumAbsenCount = Attendance::whereDate('date', '2026-11-30')
                ->where('status', 'belum_absen')
                ->count();
            $this->assertGreaterThanOrEqual(1, $expectedBelumAbsenCount);

            $this->actingAs($this->admin)
                ->getJson('/api/dashboard/summary?date=2026-11-30')
                ->assertStatus(200)
                ->assertJsonPath('data.kpi.alpha', 0);

            // Atasan mengajukan koreksi status belum_absen -> alpha, lalu Admin menyetujui
            $absentAtt = Attendance::where('user_id', $absentUser->id)
                ->whereDate('date', '2026-11-30')
                ->firstOrFail();

            $proposeRes = $this->actingAs($this->supervisorA)
                ->putJson("/api/admin/attendances/{$absentAtt->id}", [
                    'status' => 'alpha',
                    'checkout_status' => '-',
                    'reason' => 'Pegawai tidak hadir tanpa keterangan',
                ]);
            $proposeRes->assertStatus(201);
            $correctionId = $proposeRes->json('data.id');

            $this->actingAs($this->admin)
                ->patchJson("/api/attendance-corrections/{$correctionId}/approval", [
                    'status' => 'disetujui',
                ])
                ->assertStatus(200);

            $this->assertSame('alpha', $absentAtt->fresh()->status);

            // Admin juga dapat langsung memutuskan belum_absen -> alpha
            $adminAtt = Attendance::where('user_id', $this->admin->id)
                ->whereDate('date', '2026-11-30')
                ->firstOrFail();
            $this->actingAs($this->superAdmin)
                ->putJson("/api/admin/attendances/{$adminAtt->id}", [
                    'status' => 'alpha',
                    'checkout_status' => '-',
                    'reason' => 'Konfirmasi Alpha langsung',
                ])
                ->assertStatus(200);

            $this->assertSame('alpha', $adminAtt->fresh()->status);
            $this->actingAs($this->admin)
                ->getJson('/api/dashboard/summary?date=2026-11-30')
                ->assertStatus(200)
                ->assertJsonPath('data.kpi.alpha', 2);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_correction_to_telat_requires_check_in_time_and_calculates_late_minutes(): void
    {
        $att = Attendance::create([
            'user_id' => $this->employeeA->id,
            'shift_id' => $this->shiftPagi->id,
            'date' => '2026-12-04',
            'status' => 'belum_absen',
            'checkout_status' => '-',
            'is_manual' => false,
        ]);

        // Gagal jika status telat tanpa jam masuk
        $this->actingAs($this->admin)
            ->putJson("/api/admin/attendances/{$att->id}", [
                'status' => 'telat',
                'reason' => 'Terlambat datang',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['check_in_time']);

        // Berhasil dengan jam masuk 08:25 & jam pulang 17:05 -> late_minutes = 25 (shift 08:00)
        $res = $this->actingAs($this->admin)
            ->putJson("/api/admin/attendances/{$att->id}", [
                'status' => 'telat',
                'check_in_time' => '08:25',
                'check_out_time' => '17:05',
                'reason' => 'Terlambat datang ke kantor',
            ]);

        $res->assertStatus(200)
            ->assertJsonPath('data.status', 'telat')
            ->assertJsonPath('data.late_minutes', 25)
            ->assertJsonPath('data.checkout_status', 'sudah')
            ->assertJsonPath('data.is_manual', false);

        $fresh = $att->fresh();
        $this->assertSame('08:25', $fresh->checked_in_at->timezone('Asia/Jakarta')->format('H:i'));
        $this->assertSame('17:05', $fresh->checked_out_at->timezone('Asia/Jakarta')->format('H:i'));
    }

    public function test_supervisor_proposal_carries_check_in_and_out_times_to_approval(): void
    {
        $att = Attendance::create([
            'user_id' => $this->employeeA->id,
            'shift_id' => $this->shiftPagi->id,
            'date' => '2026-12-04',
            'status' => 'belum_absen',
            'checkout_status' => '-',
            'is_manual' => false,
        ]);

        $propose = $this->actingAs($this->supervisorA)
            ->putJson("/api/admin/attendances/{$att->id}", [
                'status' => 'telat',
                'check_in_time' => '08:18',
                'check_out_time' => '',
                'checkout_status' => 'belum',
                'reason' => 'Lupa absen pulang, masuk jam 08:18',
            ]);

        $propose->assertStatus(201);
        $correctionId = $propose->json('data.id');
        $this->assertNotNull($propose->json('data.new_checked_in_at'));
        $this->assertNull($propose->json('data.new_checked_out_at'));

        $this->actingAs($this->admin)
            ->patchJson("/api/attendance-corrections/{$correctionId}/approval", [
                'status' => 'disetujui',
            ])
            ->assertStatus(200);

        $fresh = $att->fresh();
        $this->assertSame('telat', $fresh->status);
        $this->assertSame(18, $fresh->late_minutes);
        $this->assertSame('08:18', $fresh->checked_in_at->timezone('Asia/Jakarta')->format('H:i'));
        $this->assertNull($fresh->checked_out_at);
        $this->assertSame('belum', $fresh->checkout_status);
        $this->assertFalse((bool) $fresh->is_manual);
    }
}
