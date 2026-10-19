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
            'join_year' => 2026,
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
}
