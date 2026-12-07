<?php

namespace Tests\Unit;

use App\Models\Division;
use App\Models\Schedule;
use App\Models\Setting;
use App\Models\Shift;
use App\Models\User;
use App\Services\ScheduleWindowService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ScheduleWindowServiceTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Shift $morningShift;
    protected Shift $nightShift;

    protected function setUp(): void
    {
        parent::setUp();

        Setting::set('checkin_open_before_min', 60);

        $division = Division::create(['code' => '01', 'name' => 'IT']);

        $this->user = User::create([
            'employee_id' => '012026999',
            'name' => 'Test Employee',
            'email' => 'test@example.com',
            'password' => bcrypt('password'),
            'role' => 'karyawan',
            'division_id' => $division->id,
            'join_date' => '2026-01-01',
            'is_active' => true,
        ]);

        $this->morningShift = Shift::create([
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_tolerance_min' => 15,
            'is_active' => true,
        ]);

        $this->nightShift = Shift::create([
            'name' => 'Shift Malam',
            'start_time' => '22:00:00',
            'end_time' => '06:00:00',
            'late_tolerance_min' => 15,
            'is_active' => true,
        ]);
    }

    public function test_status_no_schedule(): void
    {
        $service = new ScheduleWindowService();
        $result = $service->resolveActiveSchedule($this->user, Carbon::parse('2026-10-12 08:30:00', 'Asia/Jakarta'));

        $this->assertEquals('no_schedule', $result['status']);
        $this->assertNull($result['schedule']);
    }

    public function test_morning_shift_window_states(): void
    {
        $date = '2026-10-12';
        Schedule::create([
            'user_id' => $this->user->id,
            'shift_id' => $this->morningShift->id,
            'date' => $date,
        ]);

        $service = new ScheduleWindowService();

        // 1. Sebelum jam 07:00 (belum dibuka)
        $before = $service->resolveActiveSchedule($this->user, Carbon::parse("{$date} 06:45:00", 'Asia/Jakarta'));
        $this->assertEquals('not_yet_open', $before['status']);

        // 2. Antara jam 07:00 - 17:00 (aktif)
        $active = $service->resolveActiveSchedule($this->user, Carbon::parse("{$date} 07:30:00", 'Asia/Jakarta'));
        $this->assertEquals('active', $active['status']);

        // 3. Setelah jam 17:00 (sudah ditutup)
        $closed = $service->resolveActiveSchedule($this->user, Carbon::parse("{$date} 17:05:00", 'Asia/Jakarta'));
        $this->assertEquals('closed', $closed['status']);
    }

    public function test_overnight_shift_window_active_next_morning(): void
    {
        $yesterday = '2026-10-11';
        $today = '2026-10-12';

        Schedule::create([
            'user_id' => $this->user->id,
            'shift_id' => $this->nightShift->id,
            'date' => $yesterday,
        ]);

        $service = new ScheduleWindowService();

        // Jam 04:00 subuh tanggal 12 (masih berada dalam shift malam kemarin 22:00 - 06:00)
        $active = $service->resolveActiveSchedule($this->user, Carbon::parse("{$today} 04:00:00", 'Asia/Jakarta'));

        $this->assertEquals('active', $active['status']);
        $this->assertEquals($yesterday, $active['schedule']->date->toDateString());
    }

    public function test_status_off_for_libur_shift(): void
    {
        $offShift = Shift::create([
            'name' => 'Libur',
            'is_off' => true,
            'start_time' => null,
            'end_time' => null,
            'late_tolerance_min' => 0,
            'is_active' => true,
        ]);

        Schedule::create([
            'user_id' => $this->user->id,
            'shift_id' => $offShift->id,
            'date' => '2026-10-13',
        ]);

        $service = new ScheduleWindowService();
        $result = $service->resolveActiveSchedule($this->user, Carbon::parse('2026-10-13 08:30:00', 'Asia/Jakarta'));

        $this->assertEquals('off', $result['status']);
        $this->assertTrue($result['shift']->is_off);
    }

    public function test_attendance_service_blocks_check_in_on_libur_shift(): void
    {
        $offShift = Shift::create([
            'name' => 'Libur',
            'is_off' => true,
            'start_time' => null,
            'end_time' => null,
            'late_tolerance_min' => 0,
            'is_active' => true,
        ]);

        Schedule::create([
            'user_id' => $this->user->id,
            'shift_id' => $offShift->id,
            'date' => '2026-10-14',
        ]);

        Carbon::setTestNow(Carbon::parse('2026-10-14 08:30:00', 'Asia/Jakarta'));
        try {
            $attendanceService = app(\App\Services\AttendanceService::class);
            $photo = \Illuminate\Http\UploadedFile::fake()->image('selfie.jpg', 200, 200);
            try {
                $attendanceService->checkIn($this->user, -6.91, 107.61, 10, $photo);
                $this->fail('Expected HttpResponseException for off shift');
            } catch (\Illuminate\Http\Exceptions\HttpResponseException $e) {
                $this->assertSame(422, $e->getResponse()->getStatusCode());
                $this->assertStringContainsString('Libur', $e->getResponse()->getContent());
            }
        } finally {
            Carbon::setTestNow();
        }
    }
}
