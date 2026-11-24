<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Division;
use App\Models\OfficeLocation;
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
            ->assertJsonPath('data.is_manual', true);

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
}
