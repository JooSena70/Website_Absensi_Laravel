<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\Setting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Division $division;
    protected OfficeLocation $office;

    protected function setUp(): void
    {
        parent::setUp();

        $this->division = Division::create([
            'code' => '01',
            'name' => 'Tata Usaha',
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

        $this->user = User::create([
            'employee_id' => '010126001',
            'name' => 'Budi Santoso',
            'email' => 'budi@absensi.local',
            'phone' => '081234567890',
            'password' => Hash::make('Secret123!'),
            'role' => 'karyawan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => true,
            'is_active' => true,
        ]);

        Setting::create([
            'key' => 'max_login_attempts',
            'value' => '5',
            'description' => 'Batas percobaan login gagal',
        ]);

        Setting::create([
            'key' => 'login_lockout_min',
            'value' => '5',
            'description' => 'Menit akun terkunci',
        ]);
    }

    public function test_login_successful_with_valid_nik_and_password(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'employee_id' => '010126001',
            'password' => 'Secret123!',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    'token',
                    'user' => [
                        'id',
                        'employee_id',
                        'name',
                        'email',
                        'role',
                        'must_change_password',
                    ],
                ],
            ])
            ->assertJson([
                'success' => true,
                'data' => [
                    'user' => [
                        'employee_id' => '010126001',
                        'must_change_password' => true,
                    ],
                ],
            ]);
    }

    public function test_login_fails_with_invalid_credentials(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'employee_id' => '010126001',
            'password' => 'WrongPassword',
        ]);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
            ]);
    }

    public function test_login_fails_when_account_inactive(): void
    {
        $this->user->update(['is_active' => false]);

        $response = $this->postJson('/api/auth/login', [
            'employee_id' => '010126001',
            'password' => 'Secret123!',
        ]);

        $response->assertStatus(403)
            ->assertJson([
                'success' => false,
            ]);
    }

    public function test_user_with_must_change_password_is_blocked_on_other_endpoints(): void
    {
        $token = $this->user->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/attendances');

        $response->assertStatus(403)
            ->assertJson([
                'must_change_password' => true,
            ]);
    }

    public function test_user_can_change_password_and_clear_flag(): void
    {
        $token = $this->user->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/auth/change-password', [
                'current_password' => 'Secret123!',
                'password' => 'NewSecret456!',
                'password_confirmation' => 'NewSecret456!',
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $this->user->refresh();
        $this->assertFalse($this->user->must_change_password);
        $this->assertTrue(Hash::check('NewSecret456!', $this->user->password));
    }

    public function test_forgot_password_sends_email(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/auth/forgot-password', [
            'email' => 'budi@absensi.local',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        Mail::assertSent(ResetPasswordMail::class, function ($mail) {
            return $mail->hasTo('budi@absensi.local');
        });
    }

    public function test_reset_password_with_valid_token(): void
    {
        $token = Password::broker()->createToken($this->user);

        $response = $this->postJson('/api/auth/reset-password', [
            'email' => 'budi@absensi.local',
            'token' => $token,
            'password' => 'BrandNewPassword123!',
            'password_confirmation' => 'BrandNewPassword123!',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $this->user->refresh();
        $this->assertTrue(Hash::check('BrandNewPassword123!', $this->user->password));
        $this->assertFalse($this->user->must_change_password);
    }

    public function test_me_returns_authenticated_user_profile(): void
    {
        $token = $this->user->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'employee_id' => '010126001',
                    'name' => 'Budi Santoso',
                ],
            ]);
    }

    public function test_logout_revokes_current_token(): void
    {
        $token = $this->user->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/auth/logout');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $this->assertCount(0, $this->user->fresh()->tokens);
    }

    public function test_presence_login_issues_portal_presence_token(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'employee_id' => '010126001',
            'password' => 'Secret123!',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.portal', 'presence');

        $token = $this->user->tokens()->latest('id')->first();
        $this->assertNotNull($token);
        $this->assertSame('presensi_session', $token->name);
        $this->assertSame(['portal:presence'], $token->abilities);
    }

    public function test_admin_login_rejects_karyawan_with_403(): void
    {
        $response = $this->postJson('/api/auth/admin/login', [
            'employee_id' => '010126001',
            'password' => 'Secret123!',
        ]);

        $response->assertStatus(403)
            ->assertJson(['success' => false]);
        $this->assertCount(0, $this->user->fresh()->tokens);
    }

    public function test_admin_login_succeeds_for_admin_and_atasan_with_portal_admin_token(): void
    {
        $atasan = User::create([
            'employee_id' => '010126002',
            'name' => 'Kepala Bagian',
            'email' => 'kabag@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'atasan',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/auth/admin/login', [
            'employee_id' => '010126002',
            'password' => 'Secret123!',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.portal', 'admin')
            ->assertJsonPath('data.user.role', 'atasan');

        $token = $atasan->tokens()->latest('id')->first();
        $this->assertNotNull($token);
        $this->assertSame('admin_session', $token->name);
        $this->assertSame(['portal:admin'], $token->abilities);
    }

    public function test_logout_only_revokes_current_portal_token(): void
    {
        $adminUser = User::create([
            'employee_id' => '010126003',
            'name' => 'Admin Portal',
            'email' => 'adminportal@absensi.local',
            'password' => Hash::make('Secret123!'),
            'role' => 'admin',
            'employment_status' => 'tetap',
            'division_id' => $this->division->id,
            'office_location_id' => $this->office->id,
            'join_date' => '2026-01-01',
            'annual_leave_balance' => 12,
            'must_change_password' => false,
            'is_active' => true,
        ]);

        $presensiToken = $adminUser->createToken('presensi_session', ['portal:presence'])->plainTextToken;
        $adminToken = $adminUser->createToken('admin_session', ['portal:admin'])->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/auth/logout')
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();

        $this->assertCount(1, $adminUser->fresh()->tokens);
        $this->assertSame('presensi_session', $adminUser->fresh()->tokens->first()->name);

        $this->withHeader('Authorization', 'Bearer ' . $presensiToken)
            ->getJson('/api/auth/me')
            ->assertStatus(200);
    }

    public function test_idle_token_over_30_minutes_is_rejected_with_401(): void
    {
        $this->user->update(['must_change_password' => false]);
        Carbon::setTestNow(Carbon::parse('2026-12-04 09:00:00'));

        $token = $this->user->createToken('presensi_session', ['portal:presence'])->plainTextToken;

        // Active before 30 minutes
        Carbon::setTestNow(Carbon::parse('2026-12-04 09:29:00'));
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me')
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();

        // Idle for 30 minutes 1 second from last activity (09:29:00 -> 09:59:01)
        Carbon::setTestNow(Carbon::parse('2026-12-04 09:59:01'));
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me')
            ->assertStatus(401);

        Carbon::setTestNow();
    }
}
