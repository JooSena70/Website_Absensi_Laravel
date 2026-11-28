<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('division_id')->nullable()->change();
        });

        // Hapus akun lama super_admin & admin yang masih memakai format ID divisi lama, lalu buat ulang dengan format SA / AD
        $legacyAdminIds = DB::table('users')
            ->whereIn('role', ['super_admin', 'admin'])
            ->where('employee_id', 'not like', 'SA%')
            ->where('employee_id', 'not like', 'AD%')
            ->pluck('id');

        if ($legacyAdminIds->isNotEmpty()) {
            DB::table('personal_access_tokens')
                ->whereIn('tokenable_id', $legacyAdminIds)
                ->delete();

            DB::table('users')->whereIn('id', $legacyAdminIds)->delete();

            $now = Carbon::now('Asia/Jakarta');
            $mmyy = $now->format('my');

            if (!DB::table('users')->where('email', 'superadmin@absensi.local')->exists()) {
                DB::table('users')->insert([
                    'employee_id' => "SA{$mmyy}001",
                    'name' => 'Super Administrator',
                    'email' => 'superadmin@absensi.local',
                    'phone' => '081200000001',
                    'password' => Hash::make(env('INITIAL_SUPER_ADMIN_PASSWORD', 'SuperAdmin123!')),
                    'role' => 'super_admin',
                    'employment_status' => 'tetap',
                    'division_id' => null,
                    'office_location_id' => null,
                    'supervisor_id' => null,
                    'join_date' => $now->toDateString(),
                    'annual_leave_balance' => 12,
                    'must_change_password' => false,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            if (!DB::table('users')->where('email', 'admin@absensi.local')->exists()) {
                DB::table('users')->insert([
                    'employee_id' => "AD{$mmyy}001",
                    'name' => 'Administrator Kepegawaian',
                    'email' => 'admin@absensi.local',
                    'phone' => '081200000002',
                    'password' => Hash::make(env('INITIAL_ADMIN_PASSWORD', 'AdminPass123!')),
                    'role' => 'admin',
                    'employment_status' => 'tetap',
                    'division_id' => null,
                    'office_location_id' => null,
                    'supervisor_id' => null,
                    'join_date' => $now->toDateString(),
                    'annual_leave_balance' => 12,
                    'must_change_password' => false,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        // Biarkan nullable pada rollback agar tidak gagal jika ada admin tanpa divisi
    }
};
