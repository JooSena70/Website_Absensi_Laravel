<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Division;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Shift;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LeaveRequestTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;
    protected User $admin;
    protected User $supervisorA;
    protected User $supervisorB;
    protected User $employeeA;
    protected User $employeeB;
    protected Division $divisionA;
    protected Division $divisionB;
    protected OfficeLocation $location;
    protected Shift $shiftA;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');

        $this->divisionA = Division::create(['code' => '01', 'name' => 'Supplier', 'is_active' => true]);
        $this->divisionB = Division::create(['code' => '02', 'name' => 'Keuangan', 'is_active' => true]);

        $this->shiftA = Shift::create([
            'division_id' => $this->divisionA->id,
            'name' => 'Shift Pagi',
            'start_time' => '08:00:00',
            'end_time' => '16:00:00',
            'late_tolerance_min' => 15,
            'work_days' => 'Senin - Jumat',
            'is_active' => true,
        ]);

        $this->location = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Merdeka No. 1',
            'latitude' => -6.91,
            'longitude' => 107.61,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $this->superAdmin = User::create([
            'employee_id' => '010126001',
            'name' => 'Super Administrator',
            'email' => 'superadmin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->admin = User::create([
            'employee_id' => '010126002',
            'name' => 'Admin HRD',
            'email' => 'admin@example.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'division_id' => $this->divisionA->id,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->supervisorA = User::create([
            'employee_id' => '010126003',
            'name' => 'Rika Tio Sadewi',
            'email' => 'rikatio21@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->divisionA->id,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->supervisorB = User::create([
            'employee_id' => '020126001',
            'name' => 'Atasan B',
            'email' => 'atasanB@example.com',
            'password' => Hash::make('password123'),
            'role' => 'atasan',
            'division_id' => $this->divisionB->id,
            'join_date' => '2025-01-01',
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        // Karyawan senior (masa kerja > 12 bulan)
        $this->employeeA = User::create([
            'employee_id' => '010925001',
            'name' => 'Enzo Ferarri',
            'email' => 'enzoferarri10@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionA->id,
            'supervisor_id' => $this->supervisorA->id,
            'office_location_id' => $this->location->id,
            'join_date' => '2025-01-10', // Masa kerja > 12 bulan
            'annual_leave_balance' => 12,
            'employment_status' => 'tetap',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        // Karyawan baru (masa kerja < 12 bulan)
        $this->employeeB = User::create([
            'employee_id' => '020926001',
            'name' => 'Karyawan Baru',
            'email' => 'karyawan.baru@gmail.com',
            'password' => Hash::make('password123'),
            'role' => 'karyawan',
            'division_id' => $this->divisionB->id,
            'supervisor_id' => $this->supervisorB->id,
            'office_location_id' => $this->location->id,
            'join_date' => now()->subMonths(3)->toDateString(), // Baru 3 bulan
            'annual_leave_balance' => 12,
            'employment_status' => 'kontrak',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_can_list_leave_requests_with_summary_counts(): void
    {
        LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-16',
            'total_days' => 4,
            'reason' => 'Demam berdarah dan radang tenggorokan',
            'status' => 'menunggu',
        ]);

        LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'start_date' => '2026-10-20',
            'end_date' => '2026-10-21',
            'total_days' => 2,
            'reason' => 'Sakit migrain',
            'status' => 'disetujui',
            'approved_by' => $this->supervisorA->id,
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson('/api/leave-requests?type=sakit');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data',
                'summary' => [
                    'total',
                    'menunggu',
                    'disetujui',
                    'ditolak',
                ],
            ])
            ->assertJsonPath('summary.total', 2)
            ->assertJsonPath('summary.menunggu', 1)
            ->assertJsonPath('summary.disetujui', 1);
    }

    public function test_supervisor_is_scoped_to_their_division(): void
    {
        LeaveRequest::create([
            'user_id' => $this->employeeA->id, // Divisi A
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Sakit A',
            'status' => 'menunggu',
        ]);

        LeaveRequest::create([
            'user_id' => $this->employeeB->id, // Divisi B
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Sakit B',
            'status' => 'menunggu',
        ]);

        // Supervisor A (Divisi A) hanya melihat pengajuan dari Divisi A
        $response = $this->actingAs($this->supervisorA)
            ->getJson('/api/leave-requests?type=sakit');

        $response->assertStatus(200)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('data.0.user.name', 'Enzo Ferarri');
    }

    public function test_can_submit_sick_leave_with_attachment(): void
    {
        $file = UploadedFile::fake()->create('surat_dokter.pdf', 200, 'application/pdf');

        $response = $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'user_id' => $this->employeeA->id,
                'type' => 'sakit',
                'start_date' => '2026-10-13',
                'end_date' => '2026-10-15',
                'reason' => 'Demam tinggi dan flu',
                'attachment' => $file,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.type', 'sakit')
            ->assertJsonPath('data.total_days', 3)
            ->assertJsonPath('data.status', 'menunggu');

        $this->assertDatabaseHas('leave_requests', [
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'reason' => 'Demam tinggi dan flu',
        ]);
    }

    public function test_can_submit_official_duty_with_destination(): void
    {
        $file = UploadedFile::fake()->create('scan_spt.pdf', 300, 'application/pdf');

        $response = $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'user_id' => $this->employeeA->id,
                'type' => 'dinas',
                'start_date' => '2026-10-13',
                'end_date' => '2026-10-15',
                'destination' => 'Jakarta',
                'reason' => 'Rapat koordinasi teknis',
                'attachment' => $file,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.type', 'dinas')
            ->assertJsonPath('data.destination', 'Jakarta');
    }

    public function test_annual_leave_rejected_if_service_duration_under_12_months(): void
    {
        // employeeB baru bergabung 3 bulan yang lalu
        $response = $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'user_id' => $this->employeeB->id,
                'type' => 'cuti',
                'start_date' => '2026-10-13',
                'end_date' => '2026-10-15',
                'reason' => 'Liburan keluarga',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('message', 'Pegawai belum memiliki masa kerja minimal 12 bulan untuk mengajukan cuti tahunan.');
    }

    public function test_annual_leave_accepted_if_senior_and_sufficient_quota(): void
    {
        // employeeA masa kerja > 12 bulan
        $response = $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'user_id' => $this->employeeA->id,
                'type' => 'cuti',
                'start_date' => '2026-10-13',
                'end_date' => '2026-10-15', // 3 hari
                'reason' => 'Istirahat dan urusan keluarga',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.type', 'cuti')
            ->assertJsonPath('data.total_days', 3);
    }

    public function test_approving_leave_request_auto_creates_attendance_records(): void
    {
        $scheduled = Schedule::create([
            'user_id' => $this->employeeA->id,
            'shift_id' => $this->shiftA->id,
            'date' => '2026-10-13',
        ]);

        $leave = LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Demam berdarah',
            'status' => 'menunggu',
        ]);

        $response = $this->actingAs($this->supervisorA)
            ->patchJson("/api/leave-requests/{$leave->id}/approval", [
                'status' => 'disetujui',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'disetujui')
            ->assertJsonPath('data.approved_by', $this->supervisorA->id);

        // Verifikasi otomatis terbentuknya data kehadiran (sakit) untuk kedua tanggal & schedule_id tertaut
        $this->assertTrue(
            Attendance::where('user_id', $this->employeeA->id)
                ->whereDate('date', '2026-10-13')
                ->where('status', 'sakit')
                ->where('schedule_id', $scheduled->id)
                ->where('shift_id', $this->shiftA->id)
                ->exists()
        );

        $this->assertTrue(
            Attendance::where('user_id', $this->employeeA->id)
                ->whereDate('date', '2026-10-14')
                ->where('status', 'sakit')
                ->exists()
        );
    }

    public function test_rejecting_leave_request_requires_reason(): void
    {
        $leave = LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'cuti',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Cuti pribadi',
            'status' => 'menunggu',
        ]);

        // Reject tanpa alasan ditolak
        $resFail = $this->actingAs($this->admin)
            ->patchJson("/api/leave-requests/{$leave->id}/approval", [
                'status' => 'ditolak',
            ]);
        $resFail->assertStatus(422);

        // Reject dengan alasan
        $resSuccess = $this->actingAs($this->admin)
            ->patchJson("/api/leave-requests/{$leave->id}/approval", [
                'status' => 'ditolak',
                'rejection_reason' => 'Beban kerja divisi sedang padat.',
            ]);

        $resSuccess->assertStatus(200)
            ->assertJsonPath('data.status', 'ditolak')
            ->assertJsonPath('data.rejection_reason', 'Beban kerja divisi sedang padat.');
    }

    public function test_supervisor_cannot_approve_leave_request_from_other_division(): void
    {
        $leaveB = LeaveRequest::create([
            'user_id' => $this->employeeB->id, // Divisi B
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Sakit B',
            'status' => 'menunggu',
        ]);

        // Supervisor A (Divisi A) mencoba approve pengajuan Divisi B -> 403
        $response = $this->actingAs($this->supervisorA)
            ->patchJson("/api/leave-requests/{$leaveB->id}/approval", [
                'status' => 'disetujui',
            ]);

        $response->assertStatus(403);
    }

    public function test_can_download_leave_request_attachment(): void
    {
        $file = UploadedFile::fake()->create('surat_dokter.pdf', 100, 'application/pdf');
        $path = $file->store('leave_attachments', 'public');

        $leave = LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'start_date' => '2026-10-13',
            'end_date' => '2026-10-14',
            'total_days' => 2,
            'reason' => 'Sakit demam',
            'attachment_path' => $path,
            'status' => 'menunggu',
        ]);

        $response = $this->actingAs($this->admin)
            ->get("/api/leave-requests/{$leave->id}/attachment");

        $response->assertStatus(200);
        $this->assertTrue($response->headers->has('content-disposition'));
    }

    public function test_employee_can_submit_own_leave_request_without_user_id(): void
    {
        $response = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'start_date' => '2026-11-25',
                'end_date' => '2026-11-26',
                'reason' => 'Urusan keluarga penting',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.user_id', $this->employeeA->id)
            ->assertJsonPath('data.type', 'cuti')
            ->assertJsonPath('data.total_days', 2)
            ->assertJsonPath('data.status', 'menunggu');

        $this->assertDatabaseHas('leave_requests', [
            'user_id' => $this->employeeA->id,
            'type' => 'cuti',
            'reason' => 'Urusan keluarga penting',
        ]);
    }

    public function test_admin_can_submit_own_leave_request_without_user_id(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson('/api/leave-requests', [
                'type' => 'sakit',
                'start_date' => '2026-11-25',
                'end_date' => '2026-11-26',
                'reason' => 'Sakit demam',
                'attachment' => UploadedFile::fake()->create('surat_dokter.pdf', 100, 'application/pdf'),
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.user_id', $this->admin->id)
            ->assertJsonPath('data.type', 'sakit');
    }

    public function test_can_get_my_own_leave_requests_with_annual_leave_balance(): void
    {
        LeaveRequest::create([
            'user_id' => $this->employeeA->id,
            'type' => 'sakit',
            'start_date' => '2026-11-05',
            'end_date' => '2026-11-05',
            'total_days' => 1,
            'reason' => 'Izin Sakit',
            'status' => 'disetujui',
        ]);

        LeaveRequest::create([
            'user_id' => $this->employeeB->id,
            'type' => 'sakit',
            'start_date' => '2026-11-06',
            'end_date' => '2026-11-06',
            'total_days' => 1,
            'reason' => 'Izin Sakit B',
            'status' => 'menunggu',
        ]);

        // When employeeA requests with my_only=1 or as role karyawan
        $response = $this->actingAs($this->employeeA)
            ->getJson('/api/leave-requests?my_only=1');

        $response->assertStatus(200)
            ->assertJsonPath('annual_leave_balance', 12)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('data.0.reason', 'Izin Sakit');
    }

    public function test_attachment_is_required_for_sakit_and_dinas_but_optional_for_cuti(): void
    {
        // 1. Sakit tanpa lampiran -> ditolak 422
        $resSakit = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'sakit',
                'start_date' => '2026-11-28',
                'end_date' => '2026-11-28',
                'reason' => 'Demam tinggi',
            ]);
        $resSakit->assertStatus(422)->assertJsonValidationErrors(['attachment']);

        // 2. Dinas tanpa lampiran -> ditolak 422
        $resDinas = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'dinas',
                'start_date' => '2026-11-28',
                'end_date' => '2026-11-28',
                'destination' => 'Bandung',
                'reason' => 'Kunjungan kerja',
            ]);
        $resDinas->assertStatus(422)->assertJsonValidationErrors(['attachment']);

        // 3. Cuti tanpa lampiran (termasuk null) -> tetap 201 dan attachment_path null
        $resCuti = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'start_date' => '2026-11-28',
                'end_date' => '2026-11-28',
                'reason' => 'Keperluan keluarga',
                'attachment' => null,
            ]);
        $resCuti->assertStatus(201)
            ->assertJsonPath('data.attachment_path', null);
    }

    public function test_inactive_employee_cannot_submit_cuti_and_absence_does_not_forfeit_quota(): void
    {
        // Kehadiran sakit/alpha/dinas sebelumnya tidak menggugurkan kuota cuti tahunan 12 hari
        Attendance::create(['user_id' => $this->employeeA->id, 'date' => '2026-10-01', 'status' => 'alpha']);
        Attendance::create(['user_id' => $this->employeeA->id, 'date' => '2026-10-02', 'status' => 'sakit']);

        $resActive = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Tahunan',
                'start_date' => '2026-12-01',
                'end_date' => '2026-12-01',
                'reason' => 'Cuti tahunan normal',
            ]);
        $resActive->assertStatus(201);

        // Karyawan yang sudah berhenti / nonaktif (hubungan kerja terputus) ditolak
        $this->employeeA->update(['is_active' => false]);
        $resInactive = $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Tahunan',
                'start_date' => '2026-12-05',
                'end_date' => '2026-12-05',
                'reason' => 'Sudah nonaktif',
            ]);
        $resInactive->assertStatus(422);
    }

    public function test_annual_leave_resets_to_12_on_join_anniversary(): void
    {
        \Carbon\Carbon::setTestNow(\Carbon\Carbon::parse('2026-11-29 08:00:00', 'Asia/Jakarta'));
        try {
            // Pegawai A ulang tahun bergabung tepat hari ini (2024-11-29 -> 2026-11-29)
            $this->employeeA->update([
                'join_date' => '2024-11-29',
                'annual_leave_balance' => 3,
                'last_leave_reset_at' => '2025-11-29',
            ]);

            // Pegawai lain belum ulang tahun bergabung (2024-12-15)
            $other = User::create([
                'employee_id' => '011224099',
                'name' => 'Belum Anniversary',
                'email' => 'belum@example.com',
                'password' => Hash::make('password123'),
                'role' => 'karyawan',
                'division_id' => $this->divisionA->id,
                'join_date' => '2024-12-15',
                'annual_leave_balance' => 5,
                'last_leave_reset_at' => '2025-12-15',
                'employment_status' => 'tetap',
                'is_active' => true,
                'must_change_password' => false,
            ]);

            $this->artisan('leave:reset-anniversary')->assertExitCode(0);

            $this->assertEquals(12, $this->employeeA->fresh()->annual_leave_balance);
            $this->assertEquals('2026-11-29', $this->employeeA->fresh()->last_leave_reset_at?->toDateString());
            $this->assertEquals(5, $other->fresh()->annual_leave_balance);
        } finally {
            \Carbon\Carbon::setTestNow();
        }
    }

    public function test_cuti_melahirkan_requires_doctor_attachment_and_max_90_days_without_deducting_annual_quota(): void
    {
        // Tanpa surat dokter -> wajib 422
        $resNoFile = $this->actingAs($this->employeeB)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Melahirkan',
                'start_date' => '2026-11-01',
                'end_date' => '2026-11-30',
                'reason' => 'Persiapan melahirkan',
            ]);
        $resNoFile->assertStatus(422)->assertJsonValidationErrors(['attachment']);

        $file = UploadedFile::fake()->create('surat_dokter_kandungan.pdf', 150, 'application/pdf');

        // Lebih dari 90 hari -> ditolak 422
        $resOver90 = $this->actingAs($this->employeeB)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Melahirkan',
                'start_date' => '2026-11-01',
                'end_date' => '2027-02-15', // > 90 hari
                'reason' => 'Terlalu panjang',
                'attachment' => $file,
            ]);
        $resOver90->assertStatus(422);

        // Sah 90 hari dengan surat dokter (meski masa kerja employeeB baru 3 bulan)
        $resValid = $this->actingAs($this->employeeB)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Melahirkan',
                'start_date' => '2026-11-01',
                'end_date' => '2027-01-29', // 90 hari
                'reason' => 'Cuti melahirkan resmi',
                'attachment' => $file,
            ]);
        $resValid->assertStatus(201)
            ->assertJsonPath('data.leave_type_name', 'Cuti Melahirkan');

        $leaveId = $resValid->json('data.id');
        $this->actingAs($this->admin)
            ->patchJson("/api/leave-requests/{$leaveId}/approval", ['status' => 'disetujui'])
            ->assertStatus(200);

        $this->assertEquals(12, $this->employeeB->fresh()->annual_leave_balance);
        $this->assertTrue(
            Attendance::where('user_id', $this->employeeB->id)
                ->whereDate('date', '2026-11-01')
                ->where('status', 'cuti')
                ->where('leave_type_name', 'Cuti Melahirkan')
                ->exists()
        );
    }

    public function test_dynamic_leave_policy_from_settings_is_returned_and_enforced(): void
    {
        $this->actingAs($this->admin)->putJson('/api/settings', [
            'annual_leave_quota' => 14,
            'cuti_melahirkan_quota' => 100,
        ])->assertStatus(200);

        // Karyawan dapat membaca kebijakan cuti aktif lewat endpoint pengajuan cuti
        $this->actingAs($this->employeeA)
            ->getJson('/api/leave-requests')
            ->assertStatus(200)
            ->assertJsonPath('leave_policy.annual_leave_quota', 14)
            ->assertJsonPath('leave_policy.cuti_melahirkan_quota', 100);

        // Karyawan dapat membaca kebijakan cuti lewat endpoint presence/today
        $this->actingAs($this->employeeA)
            ->getJson('/api/presence/today')
            ->assertStatus(200)
            ->assertJsonPath('data.leave_policy.annual_leave_quota', 14)
            ->assertJsonPath('data.leave_policy.cuti_melahirkan_quota', 100);

        // Pengajuan Cuti Besar tidak lagi diterima setelah fitur dihapus
        $this->actingAs($this->employeeA)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Besar',
                'start_date' => '2026-11-01',
                'end_date' => '2026-11-05',
                'reason' => 'Sudah dihapus',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['leave_type_name']);

        $file = UploadedFile::fake()->create('surat_dokter_baru.pdf', 150, 'application/pdf');

        // Cuti Melahirkan 95 hari diterima karena batas dinaikkan menjadi 100 hari
        $this->actingAs($this->employeeB)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Melahirkan',
                'start_date' => '2026-11-01',
                'end_date' => '2027-02-03', // 95 hari
                'reason' => 'Sesuai aturan baru 100 hari',
                'attachment' => $file,
            ])
            ->assertStatus(201);

        // Cuti Melahirkan 105 hari ditolak
        $this->actingAs($this->employeeB)
            ->postJson('/api/leave-requests', [
                'type' => 'cuti',
                'leave_type_name' => 'Cuti Melahirkan',
                'start_date' => '2027-03-01',
                'end_date' => '2027-06-13', // 105 hari
                'reason' => 'Melebihi 100 hari',
                'attachment' => $file,
            ])
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Durasi pengajuan cuti melahirkan maksimal 100 hari (diajukan: 105 hari).']);
    }
}
