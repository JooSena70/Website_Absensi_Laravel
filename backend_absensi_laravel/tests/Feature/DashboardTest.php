<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Division;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $atasan;
    protected User $karyawan1;
    protected User $karyawan2;
    protected Division $divisi1;
    protected Division $divisi2;
    protected OfficeLocation $office;
    protected Shift $shift;

    protected function setUp(): void
    {
        parent::setUp();

        $this->divisi1 = Division::create(['code' => '01', 'name' => 'Tata Usaha', 'is_active' => true]);
        $this->divisi2 = Division::create(['code' => '02', 'name' => 'Operasional', 'is_active' => true]);

        $this->office = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka',
            'latitude' => -6.175,
            'longitude' => 106.827,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $this->shift = Shift::create([
            'division_id' => $this->divisi1->id,
            'name' => 'Shift Reguler',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'work_days' => '1,2,3,4,5',
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'employee_id' => 'AD1126001',
            'name' => 'Admin User',
            'email' => 'admin@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'employment_status' => 'tetap',
            'division_id' => null,
            'office_location_id' => null,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->atasan = User::create([
            'employee_id' => '010126002',
            'name' => 'Atasan User',
            'email' => 'atasan@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'atasan',
            'employment_status' => 'tetap',
            'division_id' => $this->divisi1->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->divisi1->update(['leader_id' => $this->atasan->id]);

        $this->karyawan1 = User::create([
            'employee_id' => '010126003',
            'name' => 'Karyawan Tetap',
            'email' => 'karyawan1@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->divisi1->id,
            'supervisor_id' => $this->atasan->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->karyawan2 = User::create([
            'employee_id' => '020126004',
            'name' => 'Karyawan Kontrak',
            'email' => 'karyawan2@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'kontrak',
            'division_id' => $this->divisi2->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);
    }

    public function test_dashboard_summary_returns_valid_structure_for_admin(): void
    {
        $token = $this->admin->createToken('test')->plainTextToken;
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        // Siapkan data presensi normal
        $attNormal = Attendance::create([
            'user_id' => $this->karyawan1->id,
            'date' => $today,
            'shift_id' => $this->shift->id,
            'status' => 'hadir',
            'checked_in_at' => $today . ' 07:55:00',
            'late_minutes' => 0,
            'checkin_distance_m' => 45.0,
            'checkin_accuracy_m' => 15.0,
            'checkout_status' => 'sudah',
            'checked_out_at' => $today . ' 17:05:00',
            'is_manual' => false,
        ]);

        // Siapkan usulan koreksi menunggu persetujuan
        AttendanceCorrection::create([
            'attendance_id' => $attNormal->id,
            'corrected_by' => $this->atasan->id,
            'old_status' => 'hadir',
            'new_status' => 'dinas',
            'reason' => 'Tugas lapangan mendadak',
            'status' => 'menunggu',
        ]);

        // Siapkan data presensi dengan anomali lokasi (presensi mencurigakan: jarak > 100m)
        Attendance::create([
            'user_id' => $this->atasan->id,
            'date' => $today,
            'shift_id' => $this->shift->id,
            'status' => 'hadir',
            'checked_in_at' => $today . ' 08:05:00',
            'late_minutes' => 5,
            'checkin_distance_m' => 250.0,
            'checkin_accuracy_m' => 20.0,
            'checkout_status' => 'belum',
            'checked_out_at' => null,
            'is_manual' => false,
        ]);

        // Siapkan leave request
        LeaveRequest::create([
            'user_id' => $this->karyawan2->id,
            'type' => 'sakit',
            'start_date' => $today,
            'end_date' => $today,
            'total_days' => 1,
            'reason' => 'Demam tinggi',
            'status' => 'menunggu',
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson("/api/dashboard/summary?date={$today}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'date',
                    'action_center' => [
                        'perizinan' => ['pending', 'total', 'processed'],
                        'presensi_manual' => ['count', 'hadir_count'],
                        'belum_absen_pulang' => ['count', 'hadir_count'],
                        'usulan_koreksi' => ['pending', 'total', 'processed'],
                        'presensi_mencurigakan' => ['count', 'hadir_count'],
                    ],
                    'kpi' => [
                        'alpha',
                        'hadir',
                        'terlambat',
                        'cuti',
                        'sakit',
                        'dinas',
                        'total_aktif',
                    ],
                    'annual_chart',
                    'employee_status' => [
                        'total_aktif',
                        'tetap',
                        'kontrak',
                        'persen_tetap',
                        'persen_kontrak',
                    ],
                ],
            ])
            ->assertJson([
                'success' => true,
                'data' => [
                    'action_center' => [
                        'perizinan' => [
                            'pending' => 1,
                        ],
                        'presensi_mencurigakan' => [
                            'count' => 1,
                            'hadir_count' => 2,
                        ],
                        'belum_absen_pulang' => [
                            'count' => 1,
                            'hadir_count' => 2,
                        ],
                        'usulan_koreksi' => [
                            'pending' => 1,
                            'total' => 1,
                            'processed' => 0,
                        ],
                    ],
                    'kpi' => [
                        'hadir' => 2,
                    ],
                ],
            ]);
    }

    public function test_dashboard_summary_scoped_to_division_for_supervisor(): void
    {
        $token = $this->atasan->createToken('test')->plainTextToken;
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson("/api/dashboard/summary?date={$today}");

        $response->assertStatus(200);

        // Karyawan aktif dalam divisi 1 (hanya atasan dan karyawan1; admin tidak ikut dihitung)
        $data = $response->json('data');
        $this->assertEquals(2, $data['employee_status']['total_aktif']);
    }
}
