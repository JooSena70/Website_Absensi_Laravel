<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\User;
use App\Mail\NewUserWelcomeMail;
use App\Services\EmployeeNumberService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use OpenApi\Annotations as OA;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @OA\Tag(
 *     name="Manajemen Karyawan",
 *     description="Manajemen Data Pegawai Kedinasan, NIK 9 Digit, dan Kredensial Akun"
 * )
 */
class UserController extends Controller
{
    public function __construct(
        protected EmployeeNumberService $employeeNumberService
    ) {}

    /**
     * @OA\Get(
     *     path="/api/users",
     *     tags={"Manajemen Karyawan"},
     *     summary="Daftar Karyawan dengan Ringkasan Status",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="role", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Parameter(name="division_id", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Parameter(name="employment_status", in="query", required=false, @OA\Schema(type="string", enum={"tetap", "kontrak"})),
     *     @OA\Parameter(name="is_active", in="query", required=false, @OA\Schema(type="boolean")),
     *     @OA\Parameter(name="search", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Response(response=200, description="Daftar karyawan berhasil diambil.")
     * )
     */
    public function index(Request $request): JsonResponse
    {
        $baseQuery = User::query();

        if ($request->filled('role')) {
            $baseQuery->where('role', $request->role);
        }

        // Summary counts untuk filter pills di atas tabel
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'tetap' => (clone $baseQuery)->where('employment_status', 'tetap')->count(),
            'kontrak' => (clone $baseQuery)->where('employment_status', 'kontrak')->count(),
            'nonaktif' => (clone $baseQuery)->where('is_active', false)->count(),
        ];

        $query = (clone $baseQuery)->with([
            'division:id,name,code',
            'officeLocation:id,name,address',
            'supervisor:id,name,email,employee_id',
        ]);

        if ($request->filled('division_id')) {
            $query->where('division_id', $request->division_id);
        }

        if ($request->filled('employment_status')) {
            $query->where('employment_status', $request->employment_status);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('name')->get();

        return response()->json([
            'data' => $users,
            'summary' => $summary,
        ]);
    }

    /**
     * @OA\Get(
     *     path="/api/users/generate-nik",
     *     tags={"Manajemen Karyawan"},
     *     summary="Pratinjau NIK 9 Digit otomatis berdasarkan Divisi dan Tanggal Masuk",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="division_id", in="query", required=true, @OA\Schema(type="integer")),
     *     @OA\Parameter(name="join_date", in="query", required=true, @OA\Schema(type="string", format="date")),
     *     @OA\Response(response=200, description="NIK berhasil di-generate.")
     * )
     */
    public function generateNik(Request $request): JsonResponse
    {
        $request->validate([
            'division_id' => ['required', 'exists:divisions,id'],
            'join_date' => ['required', 'date'],
        ]);

        $division = Division::findOrFail($request->division_id);
        $date = Carbon::parse($request->join_date);

        $nik = $this->employeeNumberService->generate(
            $division->code,
            $date->year,
            $date->month
        );

        return response()->json([
            'data' => ['nik' => $nik],
        ]);
    }

    /**
     * @OA\Post(
     *     path="/api/users",
     *     tags={"Manajemen Karyawan"},
     *     summary="Tambah Karyawan Baru (NIK & Password Otomatis)",
     *     security={{"bearerAuth":{}}},
     *     @OA\Response(response=201, description="Karyawan berhasil dibuat.")
     * )
     */
    public function store(StoreUserRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $result = DB::transaction(function () use ($validated) {
            $division = Division::findOrFail($validated['division_id']);
            $joinDate = Carbon::parse($validated['join_date']);

            // Buat nomor karyawan otomatis (9 digit: DDMMYYNNN) dengan lock
            $employeeId = $this->employeeNumberService->generate(
                $division->code,
                $joinDate->year,
                $joinDate->month
            );

            // Buat password awal acak sesuai aturan PRD
            $initialPassword = $this->employeeNumberService->generateInitialPassword();

            $user = User::create([
                'employee_id' => $employeeId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($initialPassword),
                'role' => $validated['role'] ?? 'karyawan',
                'employment_status' => $validated['employment_status'] ?? 'tetap',
                'division_id' => $division->id,
                'office_location_id' => $validated['office_location_id'] ?? null,
                'supervisor_id' => $validated['supervisor_id'] ?? null,
                'join_date' => $joinDate->toDateString(),
                'annual_leave_balance' => 12,
                'must_change_password' => true,
                'is_active' => true,
            ]);

            return [
                'user' => $user->load([
                    'division:id,name,code',
                    'officeLocation:id,name,address',
                    'supervisor:id,name,email,employee_id',
                ]),
                'initial_password' => $initialPassword,
            ];
        });

        // Kirim email sambutan jika user didaftarkan beserta email
        if ($result['user']->email) {
            try {
                $loginUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/') . '/login';
                Mail::to($result['user']->email)->send(
                    new NewUserWelcomeMail($result['user'], $result['initial_password'], $loginUrl, false)
                );
            } catch (\Throwable $e) {
                Log::error('Gagal mengirimkan email sambutan user baru: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message' => 'Karyawan berhasil dibuat.',
            'data' => $result['user'],
            'initial_password' => $result['initial_password'],
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/users/{user}",
     *     tags={"Manajemen Karyawan"},
     *     summary="Detail Profil & Hak Cuti Karyawan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail profil karyawan.")
     * )
     */
    public function show(User $user): JsonResponse
    {
        $user->load([
            'division:id,name,code',
            'officeLocation:id,name,address',
            'supervisor:id,name,email,employee_id',
            'subordinates:id,name,employee_id,role',
        ]);

        // Perhitungan Masa Kerja & Hak Cuti Tahunan (PRD 6.4: Minimal 12 bulan)
        $serviceMonths = 0;
        $eligibleForLeave = false;
        if ($user->join_date) {
            $serviceMonths = (int) Carbon::parse($user->join_date)->diffInMonths(now());
            $eligibleForLeave = $serviceMonths >= 12;
        }

        // Hitung cuti yang sudah terpakai di tahun ini (jika ada relasi leaveRequests)
        $usedLeaveDays = 0;
        if (method_exists($user, 'leaveRequests')) {
            $usedLeaveDays = (int) $user->leaveRequests()
                ->where('type', 'cuti')
                ->where('status', 'approved')
                ->whereYear('start_date', now()->year)
                ->sum('total_days');
        }

        $leaveEntitlement = [
            'eligible' => $eligibleForLeave,
            'service_months' => $serviceMonths,
            'total_balance' => $eligibleForLeave ? 12 : 0,
            'used_days' => $usedLeaveDays,
            'remaining_days' => $eligibleForLeave ? max(0, 12 - $usedLeaveDays) : 0,
            'status_label' => $eligibleForLeave
                ? "{$usedLeaveDays} dari 12 hari"
                : 'Belum berhak cuti (Masa kerja < 12 bulan)',
        ];

        $userData = $user->toArray();
        $userData['leave_entitlement'] = $leaveEntitlement;

        return response()->json(['data' => $userData]);
    }

    /**
     * @OA\Put(
     *     path="/api/users/{user}",
     *     tags={"Manajemen Karyawan"},
     *     summary="Perbarui Data Karyawan (NIK Permanen)",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Data karyawan berhasil diperbarui.")
     * )
     */
    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $validated = $request->validated();

        $user->update([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? $user->phone,
            'division_id' => $validated['division_id'],
            'office_location_id' => $validated['office_location_id'] ?? $user->office_location_id,
            'supervisor_id' => $validated['supervisor_id'] ?? $user->supervisor_id,
            'role' => $validated['role'] ?? $user->role,
            'employment_status' => $validated['employment_status'] ?? $user->employment_status,
            'join_date' => $validated['join_date'] ?? $user->join_date,
        ]);

        return response()->json([
            'message' => 'Data karyawan berhasil diperbarui.',
            'data' => $user->fresh()->load([
                'division:id,name,code',
                'officeLocation:id,name,address',
                'supervisor:id,name,email,employee_id',
            ]),
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/users/{user}",
     *     tags={"Manajemen Karyawan"},
     *     summary="Hapus Karyawan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Karyawan berhasil dihapus.")
     * )
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak dapat menghapus akun Anda sendiri.',
            ], 422);
        }

        // Cabut token dan hapus
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['message' => 'Karyawan berhasil dihapus.']);
    }

    /**
     * @OA\Patch(
     *     path="/api/users/{user}/active",
     *     tags={"Manajemen Karyawan"},
     *     summary="Aktifkan / Nonaktifkan Akun Karyawan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Status akun berhasil diubah.")
     * )
     */
    public function toggleActive(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak dapat menonaktifkan akun sendiri.',
            ], 422);
        }

        $isActive = $request->has('is_active') 
            ? $request->boolean('is_active') 
            : ! $user->is_active;

        $user->update(['is_active' => $isActive]);

        if (! $isActive) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => $isActive ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.',
            'data' => [
                'id' => $user->id,
                'employee_id' => $user->employee_id,
                'is_active' => $user->is_active,
            ],
        ]);
    }

    /**
     * @OA\Post(
     *     path="/api/users/{user}/reset-password",
     *     tags={"Manajemen Karyawan"},
     *     summary="Reset Password Karyawan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Password berhasil di-reset.")
     * )
     */
    public function resetPassword(User $user): JsonResponse
    {
        $newPassword = $this->employeeNumberService->generateInitialPassword();

        $user->update([
            'password' => Hash::make($newPassword),
            'must_change_password' => true,
        ]);

        if ($user->email) {
            try {
                $loginUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/') . '/login';
                Mail::to($user->email)->send(
                    new NewUserWelcomeMail($user, $newPassword, $loginUrl, true)
                );
            } catch (\Throwable $e) {
                Log::error('Gagal mengirimkan email reset password admin: ' . $e->getMessage());
            }
        }

        $user->tokens()->delete();

        return response()->json([
            'message' => 'Password user berhasil di-reset.',
            'data' => [
                'id' => $user->id,
                'employee_id' => $user->employee_id,
                'name' => $user->name,
            ],
            'new_password' => $newPassword,
        ]);
    }

    /**
     * @OA\Get(
     *     path="/api/users/export",
     *     tags={"Manajemen Karyawan"},
     *     summary="Ekspor Daftar Karyawan ke Format CSV",
     *     security={{"bearerAuth":{}}},
     *     @OA\Response(response=200, description="File CSV berhasil diunduh.")
     * )
     */
    public function export(): StreamedResponse
    {
        $users = User::with(['division', 'officeLocation', 'supervisor'])
            ->where('role', 'karyawan')
            ->orderBy('name')
            ->get();

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="data_karyawan_' . date('Ymd_His') . '.csv"',
        ];

        return response()->stream(function () use ($users) {
            $handle = fopen('php://output', 'w');
            // Menulis BOM untuk kompatibilitas Excel Windows
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            
            fputcsv($handle, [
                'NIK', 'Nama Lengkap', 'Email', 'No Telepon', 'Divisi', 'Lokasi Kantor', 'Atasan', 'Status Kepegawaian', 'Tanggal Bergabung', 'Status Akun'
            ]);

            foreach ($users as $u) {
                fputcsv($handle, [
                    $u->employee_id,
                    $u->name,
                    $u->email,
                    $u->phone ?? '-',
                    $u->division?->name ?? '-',
                    $u->officeLocation?->name ?? '-',
                    $u->supervisor?->name ?? '-',
                    ucfirst($u->employment_status ?? 'tetap'),
                    $u->join_date ? Carbon::parse($u->join_date)->format('Y-m-d') : '-',
                    $u->is_active ? 'Aktif' : 'Nonaktif',
                ]);
            }

            fclose($handle);
        }, 200, $headers);
    }

    /**
     * @OA\Post(
     *     path="/api/users/import",
     *     tags={"Manajemen Karyawan"},
     *     summary="Impor Data Karyawan Massal dari CSV",
     *     security={{"bearerAuth":{}}},
     *     @OA\Response(response=200, description="Impor berhasil diproses.")
     * )
     */
    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt'],
        ]);

        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');
        $header = fgetcsv($handle);

        if (!$header) {
            return response()->json(['message' => 'File CSV kosong atau tidak valid.'], 422);
        }

        $imported = 0;
        $errors = [];

        DB::beginTransaction();
        try {
            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) < 5) continue;
                
                // Format: name, email, phone, division_code, office_name, employment_status, join_date
                $name = trim($row[0] ?? '');
                $email = trim($row[1] ?? '');
                $phone = trim($row[2] ?? '');
                $divCode = trim($row[3] ?? '');
                $officeName = trim($row[4] ?? '');
                $empStatus = strtolower(trim($row[5] ?? 'tetap'));
                $joinDateStr = trim($row[6] ?? now()->toDateString());

                if (empty($name) || empty($email) || empty($divCode)) continue;

                if (User::where('email', $email)->exists()) {
                    continue; // Skip jika email sudah ada
                }

                $division = Division::where('code', $divCode)->first() ?? Division::first();
                $location = OfficeLocation::where('name', $officeName)->first() ?? OfficeLocation::first();
                $joinDate = Carbon::parse($joinDateStr);

                $employeeId = $this->employeeNumberService->generate($division->code, $joinDate->year, $joinDate->month);
                $initialPassword = $this->employeeNumberService->generateInitialPassword();

                User::create([
                    'employee_id' => $employeeId,
                    'name' => $name,
                    'email' => $email,
                    'phone' => $phone ?: null,
                    'password' => Hash::make($initialPassword),
                    'role' => 'karyawan',
                    'employment_status' => in_array($empStatus, ['tetap', 'kontrak']) ? $empStatus : 'tetap',
                    'division_id' => $division->id,
                    'office_location_id' => $location?->id,
                    'join_date' => $joinDate->toDateString(),
                    'annual_leave_balance' => 12,
                    'must_change_password' => true,
                    'is_active' => true,
                ]);

                $imported++;
            }

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Gagal memproses impor CSV: ' . $e->getMessage(),
            ], 422);
        } finally {
            fclose($handle);
        }

        return response()->json([
            'message' => "Berhasil mengimpor {$imported} data karyawan.",
            'imported_count' => $imported,
        ]);
    }
}
