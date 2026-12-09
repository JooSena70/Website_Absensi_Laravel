<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Holiday;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Setting;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AttendanceValidationTest extends TestCase
{
    use RefreshDatabase;

    protected User $employee;
    protected User $admin;
    protected Shift $shift;
    protected OfficeLocation $office;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        Setting::set('checkin_open_before_min', 60);
        Setting::set('max_accuracy_m', 100);

        $division = Division::create(['code' => '01', 'name' => 'IT']);

        $this->employee = User::create([
            'employee_id' => '012026002',
            'name' => 'Budi Karyawan',
            'email' => 'budi@example.com',
            'password' => bcrypt('password'),
            'role' => 'karyawan',
            'division_id' => $division->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->admin = User::create([
            'employee_id' => '012026001',
            'name' => 'Admin',
            'email' => 'admin@example.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'division_id' => $division->id,
            'join_year' => 2026,
            'join_date' => '2026-01-01',
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $this->shift = Shift::create([
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'is_active' => true,
        ]);

        $this->office = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Jenderal Sudirman No. 1',
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'radius_m' => 100,
            'is_active' => true,
        ]);
    }

    public function test_admin_cannot_check_in(): void
    {
        $today = Carbon::now('Asia/Jakarta')->toDateString();
        Schedule::create([
            'user_id' => $this->admin->id,
            'shift_id' => $this->shift->id,
            'date' => $today,
        ]);

        $file = UploadedFile::fake()->image('selfie.jpg');

        $response = $this->actingAs($this->admin)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'accuracy' => 10,
            'photo' => $file,
        ]);

        $response->assertStatus(403);
        $response->assertJson(['message' => 'Akses ditolak. Admin tidak melakukan absensi.']);
    }

    public function test_rejected_without_schedule(): void
    {
        $file = UploadedFile::fake()->image('selfie.jpg');

        $response = $this->actingAs($this->employee)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'accuracy' => 10,
            'photo' => $file,
        ]);

        $response->assertStatus(422);
        $response->assertJson(['message' => 'Belum ada jadwal, segera hubungi atasan']);
    }

    public function test_rejected_on_holiday(): void
    {
        $today = Carbon::now('Asia/Jakarta')->toDateString();

        Schedule::create([
            'user_id' => $this->employee->id,
            'shift_id' => $this->shift->id,
            'date' => $today,
        ]);

        Holiday::create([
            'date' => $today,
            'name' => 'Hari Libur Nasional',
        ]);

        $file = UploadedFile::fake()->image('selfie.jpg');

        $response = $this->actingAs($this->employee)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'accuracy' => 10,
            'photo' => $file,
        ]);

        $response->assertStatus(422);
        $response->assertJson(['message' => 'Hari ini hari libur.']);
    }

    public function test_rejected_outside_office_radius(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-10-12 08:10:00', 'Asia/Jakarta'));

        Schedule::create([
            'user_id' => $this->employee->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-10-12',
        ]);

        $file = UploadedFile::fake()->image('selfie.jpg');

        // Koordinat berjarak ~1.1 km dari kantor
        $response = $this->actingAs($this->employee)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2100000,
            'longitude' => 106.8166667,
            'accuracy' => 10,
            'photo' => $file,
        ]);

        $response->assertStatus(422);
        $this->assertStringContainsString('Anda berada di luar radius kantor', $response->json('message'));

        Carbon::setTestNow();
    }

    public function test_successful_check_in_on_time(): void
    {
        // Jam 08:10 (di bawah batas toleransi 15 menit dari jam 08:00)
        Carbon::setTestNow(Carbon::parse('2026-10-12 08:10:00', 'Asia/Jakarta'));

        Schedule::create([
            'user_id' => $this->employee->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-10-12',
        ]);

        $file = UploadedFile::fake()->image('selfie.jpg');

        $response = $this->actingAs($this->employee)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'accuracy' => 15,
            'photo' => $file,
        ]);

        $response->assertStatus(201);
        $response->assertJsonPath('data.status', 'hadir');
        $response->assertJsonPath('data.late_minutes', 0);

        Carbon::setTestNow();
    }

    public function test_successful_check_in_late(): void
    {
        // Jam 08:25 (lewat dari batas toleransi 15 menit dari 08:00 -> telat 25 menit)
        Carbon::setTestNow(Carbon::parse('2026-10-12 08:25:00', 'Asia/Jakarta'));

        Schedule::create([
            'user_id' => $this->employee->id,
            'shift_id' => $this->shift->id,
            'date' => '2026-10-12',
        ]);

        $file = UploadedFile::fake()->image('selfie.jpg');

        $response = $this->actingAs($this->employee)->postJson('/api/attendance/check-in', [
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'accuracy' => 15,
            'photo' => $file,
        ]);

        $response->assertStatus(201);
        $response->assertJsonPath('data.status', 'telat');
        $response->assertJsonPath('data.late_minutes', 25);

        Carbon::setTestNow();
    }
}
