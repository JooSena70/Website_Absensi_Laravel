<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Models\Division;
use App\Models\OfficeLocation;
use App\Models\User;
use App\Mail\NewUserWelcomeMail;
use App\Services\ActivityLogger;
use App\Services\EmployeeNumberService;
use App\Services\LeaveQuotaService;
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
        $currentUser = $request->user();
        if (!in_array($currentUser->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak.');
        }

        $baseQuery = User::query();

        // Atasan hanya dapat melihat karyawan di divisinya sendiri (atau bawahan langsung)
        if ($currentUser->role === 'atasan') {
            $baseQuery->whereIn('role', ['karyawan', 'atasan'])
                ->where(function ($q) use ($currentUser) {
                    $q->where('division_id', $currentUser->division_id)
                      ->orWhere('supervisor_id', $currentUser->id);
                });
        }

        if ($request->filled('role')) {
            $baseQuery->where('role', $request->role);
        } else {
            $baseQuery->whereIn('role', ['karyawan', 'atasan']);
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

        if ($request->filled('division_id') && in_array($currentUser->role, ['super_admin', 'admin'])) {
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
                'annual_leave_balance' => app(LeaveQuotaService::class)->policy()['annual_leave_quota'],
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

        ActivityLogger::log($request->user(), 'Menambah', 'Karyawan', "{$result['user']->name} ({$result['user']->employee_id})");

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
    public function show(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();
        if (!in_array($currentUser->role, ['super_admin', 'admin', 'atasan'])) {
            abort(403, 'Akses ditolak.');
        }

        if ($currentUser->role === 'atasan') {
            $inDivision = $user->division_id === $currentUser->division_id || $user->supervisor_id === $currentUser->id;
            if (!$inDivision || !in_array($user->role, ['karyawan', 'atasan'])) {
                abort(403, 'Akses ditolak. Anda hanya dapat melihat detail pegawai di divisi Anda.');
            }
        }

        $user->load([
            'division:id,name,code',
            'officeLocation:id,name,address',
            'supervisor:id,name,email,employee_id',
            'subordinates:id,name,employee_id,role',
        ]);

        $leaveQuotaService = app(LeaveQuotaService::class);
        $policy = $leaveQuotaService->policy();
        $user = $leaveQuotaService->syncAnniversaryReset($user);

        // Perhitungan Masa Kerja & Hak Cuti (Tahunan >= 12 bln)
        $serviceMonths = 0;
        $eligibleForLeave = false;
        if ($user->join_date) {
            $joinCarbon = Carbon::parse($user->join_date);
            $serviceMonths = (int) $joinCarbon->diffInMonths(now());
            $eligibleForLeave = (bool) $user->is_active && $serviceMonths >= 12;
        }

        // Hitung kuota tahunan tersisa & terpakai untuk siklus berjalan
        $remainingDays = $eligibleForLeave ? max(0, (int) ($user->annual_leave_balance ?? $policy['annual_leave_quota'])) : 0;
        $totalBalance = $eligibleForLeave ? max($policy['annual_leave_quota'], $remainingDays) : 0;
        $usedLeaveDays = $eligibleForLeave ? max(0, $totalBalance - $remainingDays) : 0;

        $leaveEntitlement = [
            'eligible' => $eligibleForLeave,
            'service_months' => $serviceMonths,
            'total_balance' => $totalBalance,
            'used_days' => $usedLeaveDays,
            'remaining_days' => $remainingDays,
            'status_label' => $eligibleForLeave
                ? "{$usedLeaveDays} dari {$totalBalance} hari"
                : ($user->is_active ? 'Masa kerja kurang dari 12 bulan' : 'Akun nonaktif (Tidak berhak cuti)'),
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

        ActivityLogger::log($request->user(), 'Mengubah', 'Karyawan', "{$user->name} ({$user->employee_id})");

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

        $targetLabel = "{$user->name} ({$user->employee_id})";
        // Cabut token dan hapus
        $user->tokens()->delete();
        $user->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Karyawan', $targetLabel);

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

        $statusText = $isActive ? 'Mengaktifkan' : 'Menonaktifkan';
        ActivityLogger::log($request->user(), 'Mengubah', 'Karyawan', "{$statusText} akun {$user->name} ({$user->employee_id})");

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
    public function resetPassword(Request $request, User $user): JsonResponse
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
        ActivityLogger::log($request->user(), 'Mengubah', 'Karyawan', "Reset kata sandi {$user->name} ({$user->employee_id})");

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
    public function export(Request $request): StreamedResponse
    {
        ActivityLogger::log($request->user(), 'Mengekspor', 'Karyawan', 'Data Karyawan CSV');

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
     * @OA\Get(
     *     path="/api/users/import-template",
     *     tags={"Manajemen Karyawan"},
     *     summary="Unduh Template Format CSV untuk Impor Karyawan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Response(response=200, description="File template CSV berhasil diunduh.")
     * )
     */
    public function importTemplate(): StreamedResponse
    {
        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_impor_karyawan.csv"',
        ];

        return response()->stream(function () {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF)); // BOM for Excel

            // Header kolom
            fputcsv($handle, [
                'nama', 'email', 'hp', 'divisi', 'lokasi', 'status', 'tanggal_bergabung', 'nik', 'nik_atasan'
            ]);

            // Baris contoh 1: Pegawai baru (NIK dikosongkan agar dibuat otomatis oleh sistem)
            fputcsv($handle, [
                'Budi Santoso', 'budi.santoso@example.com', '081234567890', 'Teknologi Informasi', 'Kantor Pusat', 'tetap', '01/11/26', '', ''
            ]);

            // Baris contoh 2: Pegawai kontrak dengan atasan
            fputcsv($handle, [
                'Siti Aminah', 'siti.aminah@example.com', '081987654321', 'Supplier', 'Kantor Pusat', 'kontrak', '15/11/26', '', '010126002'
            ]);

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
        $rawHeader = fgetcsv($handle);

        if (!$rawHeader) {
            return response()->json(['message' => 'File CSV kosong atau tidak valid.'], 422);
        }

        // Normalisasi header (hilangkan BOM jika ada dan ubah ke lowercase)
        $header = array_map(function ($col) {
            return strtolower(trim(preg_replace('/[\x00-\x1F\x80-\xFF]/', '', $col)));
        }, $rawHeader);

        // Map header index
        $map = [
            'name' => null,
            'email' => null,
            'phone' => null,
            'division' => null,
            'location' => null,
            'status' => null,
            'join_date' => null,
            'nik' => null,
            'supervisor' => null,
        ];

        foreach ($header as $idx => $col) {
            if (in_array($col, ['nama', 'name', 'nama_lengkap'])) $map['name'] = $idx;
            elseif (in_array($col, ['email'])) $map['email'] = $idx;
            elseif (in_array($col, ['hp', 'phone', 'telepon', 'no_hp', 'no_telepon'])) $map['phone'] = $idx;
            elseif (in_array($col, ['divisi', 'division', 'unit', 'division_code', 'kode_divisi'])) $map['division'] = $idx;
            elseif (in_array($col, ['lokasi', 'location', 'kantor', 'office_name', 'lokasi_kantor'])) $map['location'] = $idx;
            elseif (in_array($col, ['status', 'employment_status', 'status_kepegawaian'])) $map['status'] = $idx;
            elseif (in_array($col, ['tanggal_bergabung', 'join_date', 'tgl_masuk', 'join_date_str'])) $map['join_date'] = $idx;
            elseif (in_array($col, ['nik', 'nip', 'employee_id'])) $map['nik'] = $idx;
            elseif (in_array($col, ['nik_atasan', 'supervisor_nik', 'atasan_nik', 'atasan', 'supervisor'])) $map['supervisor'] = $idx;
        }

        // Fallback positional jika header tidak cocok dengan nama standar
        if ($map['name'] === null) $map['name'] = 0;
        if ($map['email'] === null) $map['email'] = 1;
        if ($map['phone'] === null) $map['phone'] = 2;
        if ($map['division'] === null) $map['division'] = 3;
        if ($map['location'] === null) $map['location'] = 4;
        if ($map['status'] === null) $map['status'] = 5;
        if ($map['join_date'] === null) $map['join_date'] = 6;
        if ($map['nik'] === null) $map['nik'] = 7;
        if ($map['supervisor'] === null) $map['supervisor'] = 8;

        $imported = 0;
        $skipped = 0;
        $errors = [];
        $importedUsers = [];

        $divisionsCache = Division::all();
        $locationsCache = OfficeLocation::all();
        $loginUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/') . '/login';

        $rowNumber = 1; // Header adalah baris 1
        while (($row = fgetcsv($handle)) !== false) {
            $rowNumber++;
            if (empty(array_filter($row))) continue; // Lewati baris kosong

            $name = trim($row[$map['name']] ?? '');
            $email = trim($row[$map['email']] ?? '');
            $phone = trim($row[$map['phone']] ?? '');
            $divVal = trim($row[$map['division']] ?? '');
            $locVal = trim($row[$map['location']] ?? '');
            $statusVal = strtolower(trim($row[$map['status']] ?? 'tetap'));
            $joinDateVal = trim($row[$map['join_date']] ?? '');
            $nikVal = trim($row[$map['nik']] ?? '');
            $supervisorVal = trim($row[$map['supervisor']] ?? '');

            if (empty($name)) {
                $skipped++;
                $errors[] = ['row' => $rowNumber, 'name' => '-', 'reason' => 'Nama tidak boleh kosong'];
                continue;
            }

            if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $skipped++;
                $errors[] = ['row' => $rowNumber, 'name' => $name, 'reason' => 'Format email tidak valid atau kosong'];
                continue;
            }

            if (User::where('email', $email)->exists()) {
                $skipped++;
                $errors[] = ['row' => $rowNumber, 'name' => $name, 'reason' => "Email {$email} sudah terdaftar"];
                continue;
            }

            // Resolve Division (dukung match berdasarkan code atau name)
            $division = null;
            if (!empty($divVal)) {
                $division = $divisionsCache->first(function ($d) use ($divVal) {
                    return strcasecmp($d->code, $divVal) === 0 || strcasecmp($d->name, $divVal) === 0;
                });
            }
            if (!$division) {
                $division = $divisionsCache->first();
            }

            // Resolve Location
            $location = null;
            if (!empty($locVal)) {
                $location = $locationsCache->first(function ($l) use ($locVal) {
                    return strcasecmp($l->name, $locVal) === 0;
                });
            }
            if (!$location) {
                $location = $locationsCache->first();
            }

            // Resolve Join Date (Prioritaskan format DD/MM/YY, misal 01/11/26)
            $joinDate = now();
            if (!empty($joinDateVal)) {
                $parsed = null;
                $formats = ['d/m/y', 'd/m/Y', 'd-m-y', 'd-m-Y', 'Y-m-d'];
                foreach ($formats as $fmt) {
                    try {
                        $p = Carbon::createFromFormat($fmt, $joinDateVal);
                        if ($p !== false) {
                            $parsed = $p;
                            break;
                        }
                    } catch (\Throwable) {
                        // Lanjut ke format berikutnya
                    }
                }

                if ($parsed) {
                    $joinDate = $parsed;
                } else {
                    try {
                        $joinDate = Carbon::parse($joinDateVal);
                    } catch (\Throwable $e) {
                        $joinDate = now();
                    }
                }
            }

            // Resolve NIK: jika ada validasi duplikat, jika kosong generate otomatis
            if (!empty($nikVal)) {
                if (User::where('employee_id', $nikVal)->exists()) {
                    $skipped++;
                    $errors[] = ['row' => $rowNumber, 'name' => $name, 'reason' => "NIK {$nikVal} sudah terdaftar"];
                    continue;
                }
                $employeeId = $nikVal;
            } else {
                $employeeId = $this->employeeNumberService->generate($division->code, $joinDate->year, $joinDate->month);
            }

            // Resolve Supervisor
            $supervisorId = null;
            if (!empty($supervisorVal)) {
                $sup = User::where('employee_id', $supervisorVal)
                    ->orWhere('email', $supervisorVal)
                    ->first();
                if ($sup) {
                    $supervisorId = $sup->id;
                }
            }

            $empStatus = in_array($statusVal, ['tetap', 'kontrak']) ? $statusVal : 'tetap';
            $initialPassword = $this->employeeNumberService->generateInitialPassword();

            try {
                $user = User::create([
                    'employee_id' => $employeeId,
                    'name' => $name,
                    'email' => $email,
                    'phone' => $phone ?: null,
                    'password' => Hash::make($initialPassword),
                    'role' => 'karyawan',
                    'employment_status' => $empStatus,
                    'division_id' => $division->id,
                    'office_location_id' => $location?->id,
                    'supervisor_id' => $supervisorId,
                    'join_date' => $joinDate->toDateString(),
                    'annual_leave_balance' => app(LeaveQuotaService::class)->policy()['annual_leave_quota'],
                    'must_change_password' => true,
                    'is_active' => true,
                ]);

                // Kirim email sambutan
                try {
                    Mail::to($email)->send(
                        new NewUserWelcomeMail($user, $initialPassword, $loginUrl, false)
                    );
                } catch (\Throwable $mailErr) {
                    Log::warning("Gagal mengirim email welcome pada import massal ke {$email}: " . $mailErr->getMessage());
                }

                $imported++;
                $importedUsers[] = [
                    'name' => $user->name,
                    'employee_id' => $user->employee_id,
                    'email' => $user->email,
                    'initial_password' => $initialPassword,
                    'division' => $division->name,
                ];
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = ['row' => $rowNumber, 'name' => $name, 'reason' => 'Gagal menyimpan: ' . $e->getMessage()];
            }
        }

        fclose($handle);
        ActivityLogger::log($request->user(), 'Mengimpor', 'Karyawan', "Impor CSV ({$imported} berhasil, {$skipped} dilewati)");

        return response()->json([
            'message' => "Proses impor selesai. {$imported} data berhasil diimpor, {$skipped} baris dilewati.",
            'imported_count' => $imported,
            'skipped_count' => $skipped,
            'errors' => $errors,
            'imported_users' => $importedUsers,
        ]);
    }
}
