<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Division;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Setting;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EmployeePresenceTest extends TestCase
{
    use RefreshDatabase;

    protected User $karyawan;
    protected User $supervisor;
    protected Division $division;
    protected OfficeLocation $office;
    protected Shift $shift;

    protected function setUp(): void
    {
        parent::setUp();

        $this->division = Division::create([
            'code' => '09',
            'name' => 'Supplier & Logistik',
            'is_active' => true,
        ]);

        $this->office = OfficeLocation::create([
            'name' => 'Kantor Pusat Jakarta',
            'address' => 'Jl. Merdeka No. 10',
            'latitude' => -6.1754,
            'longitude' => 106.8271,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $this->shift = Shift::create([
            'division_id' => $this->division->id,
            'name' => 'Shift Reguler (08:00 - 17:00)',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'work_days' => '1,2,3,4,5',
            'is_active' => true,
        ]);

        $this->supervisor = User::create([
            'employee_id' => '010124001',
            'name' => 'Bambang S.',
            'email' => 'bambang@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'atasan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2024-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->karyawan = User::create([
            'employee_id' => '010926021',
            'name' => 'Enzo Ferarri',
            'email' => 'enzo@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'supervisor_id' => $this->supervisor->id,
            'join_date' => '2025-09-01',
            'annual_leave_balance' => 10,
            'must_change_password' => false,
            'is_active' => true,
        ]);
    }

    private function scheduleFor(User $user, string $date, ?Shift $shift = null): Schedule
    {
        return Schedule::updateOrCreate(
            ['user_id' => $user->id, 'date' => $date],
            ['shift_id' => ($shift ?? $this->shift)->id]
        );
    }

    public function test_employee_can_get_presence_today_dashboard_data(): void
    {
        $token = $this->karyawan->createToken('test')->plainTextToken;
        $now = Carbon::now('Asia/Jakarta');
        $this->scheduleFor($this->karyawan, $now->toDateString());

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/presence/today');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'data' => [
                    'user' => [
                        'id',
                        'name',
                        'employee_id',
                        'role',
                        'employment_status',
                        'is_active',
                        'join_date',
                        'annual_leave_balance',
                        'leave_quota' => ['eligible', 'total', 'used', 'remaining'],
                        'division',
                        'office_location',
                        'supervisor',
                    ],
                    'today' => [
                        'date',
                        'formatted_date',
                        'server_time',
                    ],
                    'shift' => [
                        'id',
                        'name',
                        'start_time',
                        'end_time',
                    ],
                    'attendance',
                    'monthly_summary' => [
                        'hadir',
                        'terlambat',
                        'izin_sakit',
                        'alpha',
                    ],
                    'recent_activities',
                ],
            ])
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'user' => [
                        'name' => 'Enzo Ferarri',
                        'employee_id' => '010926021',
                        'employment_status' => 'tetap',
                        'is_active' => true,
                        'join_date' => '2025-09-01',
                        'annual_leave_balance' => 10,
                        'leave_quota' => [
                            'eligible' => true,
                            'total' => 12,
                            'used' => 2,
                            'remaining' => 10,
                        ],
                        'division' => [
                            'name' => 'Supplier & Logistik',
                        ],
                        'office_location' => [
                            'name' => 'Kantor Pusat Jakarta',
                        ],
                        'supervisor' => [
                            'name' => 'Bambang S.',
                        ],
                    ],
                ],
            ]);
    }

    public function test_employee_gets_existing_attendance_if_already_checked_in(): void
    {
        $token = $this->karyawan->createToken('test')->plainTextToken;
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        Attendance::create([
            'user_id' => $this->karyawan->id,
            'date' => $today,
            'shift_id' => $this->shift->id,
            'status' => 'hadir',
            'checked_in_at' => $today . ' 07:54:12',
            'late_minutes' => 0,
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/presence/today');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'attendance' => [
                        'status' => 'hadir',
                        'checkout_status' => 'belum',
                    ],
                ],
            ]);
    }

    public function test_employee_can_check_in_with_selfie_and_valid_gps(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-11-30 08:05:00', 'Asia/Jakarta'));
        $this->scheduleFor($this->karyawan, '2026-11-30');
        try {
            $token = $this->karyawan->createToken('test')->plainTextToken;
            $photo = UploadedFile::fake()->image('selfie.jpg', 640, 480);

            $response = $this->withHeader('Authorization', 'Bearer ' . $token)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10.0,
                    'photo' => $photo,
                ]);

            $response->assertStatus(200)
                ->assertJson([
                    'status' => 'success',
                    'message' => 'Presensi masuk berhasil dicatat.',
                ]);

            $this->assertDatabaseHas('attendances', [
                'user_id' => $this->karyawan->id,
                'checkout_status' => 'belum',
                'is_manual' => false,
            ]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_employee_rejected_when_check_in_outside_office_radius(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-11-30 08:05:00', 'Asia/Jakarta'));
        $this->scheduleFor($this->karyawan, '2026-11-30');
        try {
            $token = $this->karyawan->createToken('test')->plainTextToken;
            $photo = UploadedFile::fake()->image('selfie.jpg', 640, 480);

            $response = $this->withHeader('Authorization', 'Bearer ' . $token)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.9175, // Bandung (jauh dari Jakarta)
                    'longitude' => 107.6191,
                    'accuracy' => 10.0,
                    'photo' => $photo,
                ]);

            $response->assertStatus(422)
                ->assertJsonStructure([
                    'status',
                    'message',
                ]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_employee_can_check_out_with_selfie(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-11-30 17:15:00', 'Asia/Jakarta'));
        $this->scheduleFor($this->karyawan, '2026-11-30');
        try {
            $token = $this->karyawan->createToken('test')->plainTextToken;
            $today = Carbon::now('Asia/Jakarta')->toDateString();

            $attendance = Attendance::create([
                'user_id' => $this->karyawan->id,
                'date' => $today,
                'shift_id' => $this->shift->id,
                'status' => 'hadir',
                'checked_in_at' => $today . ' 07:54:12',
                'late_minutes' => 0,
                'checkout_status' => 'belum',
                'is_manual' => false,
            ]);

            $photo = UploadedFile::fake()->image('checkout.jpg', 640, 480);

            $response = $this->withHeader('Authorization', 'Bearer ' . $token)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10.0,
                    'photo' => $photo,
                ]);

            $response->assertStatus(200)
                ->assertJson([
                    'status' => 'success',
                    'message' => 'Presensi pulang berhasil dicatat.',
                ]);

            $this->assertDatabaseHas('attendances', [
                'id' => $attendance->id,
                'checkout_status' => 'sudah',
            ]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_employee_can_submit_manual_presence(): void
    {
        $token = $this->karyawan->createToken('test')->plainTextToken;
        $this->scheduleFor($this->karyawan, Carbon::now('Asia/Jakarta')->toDateString());

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/presence/manual', [
                'type' => 'masuk',
                'reason' => 'Kamera Bermasalah',
                'notes' => 'Kamera smartphone error tidak bisa dibuka.',
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
            ]);

        $this->assertDatabaseHas('attendances', [
            'user_id' => $this->karyawan->id,
            'is_manual' => true,
            'manual_reason' => 'Kamera Bermasalah: Kamera smartphone error tidak bisa dibuka.',
        ]);
    }

    public function test_employee_can_get_monthly_presence_history(): void
    {
        $token = $this->karyawan->createToken('test')->plainTextToken;

        Attendance::create([
            'user_id' => $this->karyawan->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-11-02',
            'status' => 'hadir',
            'checked_in_at' => '2026-11-02 07:54:00',
            'late_minutes' => 0,
            'checkin_latitude' => -6.1754,
            'checkin_longitude' => 106.8271,
            'checkin_accuracy_m' => 6,
            'checkin_distance_m' => 38,
            'checkin_photo_path' => 'attendance-photos/test_selfie.jpg',
            'checked_out_at' => '2026-11-02 17:05:00',
            'checkout_status' => 'sudah',
        ]);

        Attendance::create([
            'user_id' => $this->karyawan->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-11-04',
            'status' => 'telat',
            'checked_in_at' => '2026-11-04 08:20:00',
            'late_minutes' => 20,
            'checkin_latitude' => -6.1754,
            'checkin_longitude' => 106.8271,
            'checkin_accuracy_m' => 8,
            'checkin_distance_m' => 45,
            'checkout_status' => 'belum',
        ]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/presence/history?month=11&year=2026');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'data' => [
                    'period' => ['month', 'year', 'month_name'],
                    'summary' => ['hadir', 'terlambat', 'sakit', 'cuti', 'dinas', 'alpha'],
                    'attendances',
                    'days_map',
                ],
            ])
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'period' => [
                        'month' => 11,
                        'year' => 2026,
                        'month_name' => 'November',
                    ],
                    'summary' => [
                        'hadir' => 1,
                        'terlambat' => 1,
                    ],
                ],
            ]);
    }

    public function test_new_employee_under_12_months_has_ineligible_leave_quota(): void
    {
        $newEmployee = User::create([
            'employee_id' => '010926099',
            'name' => 'Pegawai Baru',
            'email' => 'baru@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'kontrak',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => Carbon::now('Asia/Jakarta')->subMonths(3)->toDateString(),
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $token = $newEmployee->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/presence/today');

        $response->assertStatus(200)
            ->assertJsonPath('data.user.employment_status', 'kontrak')
            ->assertJsonPath('data.user.leave_quota.eligible', false)
            ->assertJsonPath('data.user.leave_quota.total', 0)
            ->assertJsonPath('data.user.leave_quota.used', 0)
            ->assertJsonPath('data.user.leave_quota.remaining', 0);
    }

    public function test_super_admin_and_admin_can_access_presence_and_check_in_out(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-11-30 08:05:00', 'Asia/Jakarta'));

        try {
            $superAdmin = User::create([
                'employee_id' => '011126080',
                'name' => 'Super Administrator',
                'email' => 'sa@absensi.local',
                'password' => Hash::make('Secret123!'),
                'role' => 'super_admin',
                'employment_status' => 'tetap',
                'division_id' => $this->division->id,
                'office_location_id' => $this->office->id,
                'join_date' => '2025-11-30',
                'annual_leave_balance' => 3,
                'must_change_password' => false,
                'is_active' => true,
            ]);

            $admin = User::create([
                'employee_id' => '011126081',
                'name' => 'Admin HRD',
                'email' => 'ad@absensi.local',
                'password' => Hash::make('Secret123!'),
                'role' => 'admin',
                'employment_status' => 'tetap',
                'division_id' => $this->division->id,
                'office_location_id' => $this->office->id,
                'join_date' => '2025-11-30',
                'annual_leave_balance' => 3,
                'must_change_password' => false,
                'is_active' => true,
            ]);

            // Reset cuti tahunan saat ulang tahun bergabung juga berlaku untuk Super Admin & Admin
            $this->artisan('leave:reset-anniversary')->assertExitCode(0);
            $this->assertEquals(12, $superAdmin->fresh()->annual_leave_balance);
            $this->assertEquals(12, $admin->fresh()->annual_leave_balance);

            foreach ([$superAdmin, $admin] as $account) {
                $this->scheduleFor($account, '2026-11-30');
                $this->actingAs($account)->getJson('/api/presence/today')->assertStatus(200);
                $this->actingAs($account)->getJson('/api/presence/history')->assertStatus(200);

                $this->actingAs($account)->postJson('/api/presence/check-in', [
                    'latitude' => -6.1753924,
                    'longitude' => 106.8271528,
                    'accuracy' => 10,
                    'photo' => UploadedFile::fake()->image('checkin.jpg', 300, 300),
                ])->assertStatus(200);
            }

            Carbon::setTestNow(Carbon::parse('2026-11-30 17:15:00', 'Asia/Jakarta'));
            foreach ([$superAdmin, $admin] as $account) {
                $this->actingAs($account)->postJson('/api/presence/check-out', [
                    'latitude' => -6.1753924,
                    'longitude' => 106.8271528,
                    'accuracy' => 10,
                    'photo' => UploadedFile::fake()->image('checkout.jpg', 300, 300),
                ])->assertStatus(200);
            }

            // Data presensi Super Admin & Admin masuk Dashboard KPI & Laporan Bulanan
            $this->actingAs($admin)
                ->getJson('/api/dashboard/summary?date=2026-11-30')
                ->assertStatus(200)
                ->assertJsonPath('data.kpi.hadir', 2);

            $this->actingAs($admin)
                ->getJson('/api/reports/monthly?month=2026-11')
                ->assertStatus(200)
                ->assertJsonFragment(['user_id' => $superAdmin->id])
                ->assertJsonFragment(['user_id' => $admin->id]);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_inactive_employee_cannot_record_presence_or_manual_attendance(): void
    {
        $this->karyawan->update(['is_active' => false]);
        $photo = UploadedFile::fake()->image('selfie.jpg', 300, 300);

        $this->actingAs($this->karyawan)
            ->postJson('/api/presence/check-in', [
                'latitude' => -6.1753924,
                'longitude' => 106.8271528,
                'accuracy' => 10,
                'photo' => $photo,
            ])
            ->assertStatus(403);

        $this->actingAs($this->karyawan)
            ->postJson('/api/presence/check-out', [
                'latitude' => -6.1753924,
                'longitude' => 106.8271528,
                'accuracy' => 10,
                'photo' => $photo,
            ])
            ->assertStatus(403);

        $this->actingAs($this->karyawan)
            ->postJson('/api/presence/manual', [
                'type' => 'masuk',
                'reason' => 'Kendala perangkat',
            ])
            ->assertStatus(403);

        $this->assertEquals(0, Attendance::where('user_id', $this->karyawan->id)->count());
    }

    public function test_check_in_rejected_outside_shift_window(): void
    {
        Storage::fake('local');
        $photo = UploadedFile::fake()->image('selfie.jpg', 300, 300);

        // Terlalu pagi (06:00 < 07:15) -> ditolak 422
        Carbon::setTestNow(Carbon::parse('2026-11-30 06:00:00', 'Asia/Jakarta'));
        $this->scheduleFor($this->karyawan, '2026-11-30');
        try {
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);

            // Sudah melewati jam pulang shift (17:05 > 17:00) -> ditolak 422
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:05:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_check_out_enforces_checkin_and_120_minute_grace_period(): void
    {
        Storage::fake('local');
        $photo = UploadedFile::fake()->image('selfie_out.jpg', 300, 300);

        try {
            // 1. Belum presensi masuk pada 17:15 -> tidak bisa absen pulang (422)
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:15:00', 'Asia/Jakarta'));
            $this->scheduleFor($this->karyawan, '2026-11-30');
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);

            // Catat presensi masuk hari ini
            Attendance::create([
                'user_id' => $this->karyawan->id,
                'date' => '2026-11-30',
                'shift_id' => $this->shift->id,
                'status' => 'hadir',
                'checked_in_at' => '2026-11-30 07:55:00',
                'late_minutes' => 0,
                'checkout_status' => 'belum',
                'is_manual' => false,
            ]);

            // 2. Belum jam pulang (16:30 < 17:00) -> ditolak 422
            Carbon::setTestNow(Carbon::parse('2026-11-30 16:30:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);

            // 3. Lewat batas 120 menit setelah jam pulang (19:05 > 19:00) -> ditutup (422)
            Carbon::setTestNow(Carbon::parse('2026-11-30 19:05:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);

            // 4. Di dalam rentang 17:00 - 19:00 (17:30) -> sukses (200)
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:30:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(200);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_manual_quota_returns_zero_for_new_user_and_blocks_checkout_without_checkin(): void
    {
        $res = $this->actingAs($this->karyawan)->getJson('/api/presence/today');
        $res->assertStatus(200)
            ->assertJsonPath('data.manual_quota.used', 0)
            ->assertJsonPath('data.manual_quota.limit', 2);

        $this->actingAs($this->karyawan)
            ->postJson('/api/presence/manual', [
                'type' => 'pulang',
                'reason' => 'Kendala Jaringan',
            ])
            ->assertStatus(422);
    }

    public function test_presence_rules_follow_dynamic_settings_values(): void
    {
        Storage::fake('local');
        Setting::set('checkin_open_before_min', 60);
        Setting::set('late_tolerance_min', 5);
        Setting::set('checkout_grace_period_min', 30);

        $photo = UploadedFile::fake()->image('selfie.jpg', 300, 300);

        try {
            // 07:05 harusnya sudah buka karena checkin_open_before_min = 60 (buka 07:00)
            Carbon::setTestNow(Carbon::parse('2026-11-30 07:05:00', 'Asia/Jakarta'));
            $this->scheduleFor($this->karyawan, '2026-11-30');
            $this->actingAs($this->karyawan)
                ->getJson('/api/presence/today')
                ->assertStatus(200)
                ->assertJsonPath('data.presence_windows.checkin.open', true)
                ->assertJsonPath('data.shift.late_tolerance_min', 5);

            // 08:10 terlambat karena toleransi diubah menjadi 5 menit (cutoff 08:05) -> telat 10 menit (positif)
            Carbon::setTestNow(Carbon::parse('2026-11-30 08:10:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(200)
                ->assertJsonPath('data.status', 'telat')
                ->assertJsonPath('data.late_minutes', 10);

            // 17:35 absen pulang ditolak karena checkout_grace_period_min = 30 (tutup 17:30)
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:35:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(422);

            // 17:25 di dalam batas 30 menit -> diterima 200
            Carbon::setTestNow(Carbon::parse('2026-11-30 17:25:00', 'Asia/Jakarta'));
            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-out', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => $photo,
                ])
                ->assertStatus(200);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_unscheduled_user_cannot_check_in_with_hubungi_atasan_message(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-12-07 08:05:00', 'Asia/Jakarta'));
        try {
            $this->actingAs($this->karyawan)
                ->getJson('/api/presence/today')
                ->assertStatus(200)
                ->assertJsonPath('data.shift', null)
                ->assertJsonPath('data.presence_windows.checkin.open', false)
                ->assertJsonPath('data.presence_windows.checkin.status', 'no_schedule')
                ->assertJsonPath('data.presence_windows.checkin.message', 'Belum ada jadwal, segera hubungi atasan');

            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
                ])
                ->assertStatus(422)
                ->assertJsonPath('message', 'Belum ada jadwal, segera hubungi atasan');

            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/manual', [
                    'type' => 'masuk',
                    'reason' => 'Kamera Bermasalah',
                ])
                ->assertStatus(422)
                ->assertJsonPath('message', 'Belum ada jadwal, segera hubungi atasan');
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_libur_shift_disables_presence_and_blocks_check_in(): void
    {
        Storage::fake('local');
        $shiftLibur = Shift::create([
            'name' => 'Libur',
            'is_off' => true,
            'start_time' => null,
            'end_time' => null,
            'late_tolerance_min' => 0,
            'is_active' => true,
        ]);

        Carbon::setTestNow(Carbon::parse('2026-12-07 08:05:00', 'Asia/Jakarta'));
        try {
            $this->scheduleFor($this->karyawan, '2026-12-07', $shiftLibur);

            $this->actingAs($this->karyawan)
                ->getJson('/api/presence/today')
                ->assertStatus(200)
                ->assertJsonPath('data.shift.is_off', true)
                ->assertJsonPath('data.presence_windows.checkin.open', false)
                ->assertJsonPath('data.presence_windows.checkin.status', 'off')
                ->assertJsonPath('data.presence_windows.checkout.open', false);

            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
                ])
                ->assertStatus(422);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_explicit_active_schedule_on_holiday_allows_check_in(): void
    {
        Storage::fake('local');
        Holiday::create(['date' => '2026-12-25', 'name' => 'Hari Raya Natal']);
        Carbon::setTestNow(Carbon::parse('2026-12-25 08:05:00', 'Asia/Jakarta'));
        try {
            $this->scheduleFor($this->karyawan, '2026-12-25', $this->shift);

            $this->actingAs($this->karyawan)
                ->postJson('/api/presence/check-in', [
                    'latitude' => -6.1754,
                    'longitude' => 106.8271,
                    'accuracy' => 10,
                    'photo' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
                ])
                ->assertStatus(200);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_user_can_fetch_personal_schedules_endpoint(): void
    {
        Holiday::create(['date' => '2026-12-25', 'name' => 'Hari Raya Natal']);
        $this->scheduleFor($this->karyawan, '2026-12-07', $this->shift);
        LeaveRequest::create([
            'user_id' => $this->karyawan->id,
            'type' => 'dinas',
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-10',
            'total_days' => 1,
            'reason' => 'Kunjungan',
            'destination' => 'Bandung',
            'status' => 'disetujui',
            'approved_by' => $this->supervisor->id,
        ]);

        $res = $this->actingAs($this->karyawan)
            ->getJson('/api/presence/schedules?month=2026-12')
            ->assertStatus(200);

        $this->assertCount(1, $res->json('data.schedules'));
        $this->assertCount(1, $res->json('data.holidays'));
        $this->assertCount(1, $res->json('data.leaves'));
    }

    public function test_recent_activities_only_returns_today_activities(): void
    {
        $yesterday = Carbon::now('Asia/Jakarta')->subDay()->toDateString();
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        Attendance::create([
            'user_id' => $this->karyawan->id,
            'date' => $yesterday,
            'shift_id' => $this->shift->id,
            'status' => 'telat',
            'checked_in_at' => $yesterday . ' 09:00:00',
            'late_minutes' => 60,
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        Attendance::create([
            'user_id' => $this->karyawan->id,
            'date' => $today,
            'shift_id' => $this->shift->id,
            'status' => 'sakit',
            'checkout_status' => '-',
            'is_manual' => false,
        ]);

        $res = $this->actingAs($this->karyawan)
            ->getJson('/api/presence/today')
            ->assertStatus(200);

        $this->assertCount(1, $res->json('data.recent_activities'));
        $this->assertSame('sakit', $res->json('data.recent_activities.0.status'));
    }
}
