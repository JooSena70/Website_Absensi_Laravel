<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Division;
use App\Models\User;
use App\Mail\NewUserWelcomeMail;
use App\Services\ActivityLogger;
use App\Services\EmployeeNumberService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use OpenApi\Annotations as OA;

/**
 * @OA\Tag(
 *     name="Dashboard User",
 *     description="Manajemen Akun Pengguna Dashboard (Super Admin, Admin, Atasan)"
 * )
 */
class DashboardUserController extends Controller
{
    public function __construct(
        protected EmployeeNumberService $employeeNumberService
    ) {}

    /**
     * @OA\Get(
     *     path="/api/dashboard-users",
     *     tags={"Dashboard User"},
     *     summary="Daftar Pengguna Dashboard",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="role", in="query", required=false, @OA\Schema(type="string", enum={"super_admin", "admin", "atasan"})),
     *     @OA\Parameter(name="division_id", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Parameter(name="search", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Response(response=200, description="Daftar akun dashboard berhasil diambil.")
     * )
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->with('division:id,name,code')
            ->whereIn('role', ['super_admin', 'admin', 'atasan']);

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }

        if ($request->filled('division_id')) {
            $query->where('division_id', $request->division_id);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('name')->get();

        return response()->json(['data' => $users]);
    }

    /**
     * @OA\Get(
     *     path="/api/dashboard-users/leaders",
     *     tags={"Dashboard User"},
     *     summary="Daftar kandidat Kepala Divisi / Atasan Langsung",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="role", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Parameter(name="division_id", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Daftar kandidat kepala divisi / atasan.")
     * )
     */
    public function leaders(Request $request): JsonResponse
    {
        $query = User::query()
            ->select('id', 'name', 'employee_id', 'role', 'division_id')
            ->where('is_active', true);

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        } else {
            $query->whereIn('role', ['super_admin', 'admin', 'atasan']);
        }

        if ($request->filled('division_id')) {
            $query->where('division_id', $request->division_id);
        }

        $leaders = $query->orderBy('name')->get();

        return response()->json(['data' => $leaders]);
    }

    /**
     * @OA\Post(
     *     path="/api/dashboard-users",
     *     tags={"Dashboard User"},
     *     summary="Tambah pengguna dashboard baru",
     *     security={{"bearerAuth":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"name", "email", "role"},
     *             @OA\Property(property="name", type="string", example="Luka Modric"),
     *             @OA\Property(property="email", type="string", format="email", example="luka@example.com"),
     *             @OA\Property(property="role", type="string", enum={"super_admin", "admin", "atasan"}, example="admin"),
     *             @OA\Property(property="division_id", type="integer", nullable=true, example=1),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=201, description="Pengguna dashboard berhasil dibuat."),
     *     @OA\Response(response=403, description="Tidak memiliki izin membuat peran ini."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function store(Request $request): JsonResponse
    {
        $currentUser = $request->user();

        // Aturan Hak Akses: Admin tidak boleh membuat Super Admin
        if ($currentUser->role === 'admin' && $request->role === 'super_admin') {
            return response()->json([
                'message' => 'Admin tidak memiliki hak akses untuk membuat Super Admin.',
            ], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in(['super_admin', 'admin', 'atasan'])],
            'division_id' => [Rule::requiredIf(fn () => $request->input('role') === 'atasan'), 'nullable', 'exists:divisions,id'],
            'is_active' => ['boolean'],
        ]);

        $role = $validated['role'];
        // Super Admin & Admin tidak terikat divisi dan memakai awalan SA/AD
        $divisionId = $role === 'atasan' ? ($validated['division_id'] ?? null) : null;
        $idPrefix = match ($role) {
            'super_admin' => 'SA',
            'admin' => 'AD',
            default => '01',
        };
        if ($role === 'atasan' && !empty($divisionId)) {
            $division = Division::find($divisionId);
            if ($division) {
                $idPrefix = $division->code;
            }
        }

        $result = DB::transaction(function () use ($validated, $idPrefix, $divisionId) {
            $now = now('Asia/Jakarta');
            $joinYear = $now->year;
            $employeeId = $this->employeeNumberService->generate($idPrefix, $joinYear, $now->month);
            $initialPassword = $this->employeeNumberService->generateInitialPassword();

            $user = User::create([
                'employee_id' => $employeeId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($initialPassword),
                'role' => $validated['role'],
                'division_id' => $divisionId,
                'join_year' => $joinYear,
                'join_date' => $now->toDateString(),
                'employment_status' => 'tetap',
                'must_change_password' => true,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            return [
                'user' => $user->load('division:id,name,code'),
                'initial_password' => $initialPassword,
            ];
        });

        // Kirim email sambutan jika email ada
        if ($result['user']->email) {
            try {
                $loginUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/') . '/login';
                Mail::to($result['user']->email)->send(
                    new NewUserWelcomeMail($result['user'], $result['initial_password'], $loginUrl, false)
                );
            } catch (\Throwable $e) {
                Log::error('Gagal mengirimkan email kredensial dashboard user: ' . $e->getMessage());
            }
        }

        ActivityLogger::log($currentUser, 'Menambah', 'Dashboard User', "{$result['user']->name} ({$result['user']->role})");

        return response()->json([
            'message' => 'Pengguna dashboard berhasil ditambahkan.',
            'data' => $result['user'],
            'initial_password' => $result['initial_password'],
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/dashboard-users/{user}",
     *     tags={"Dashboard User"},
     *     summary="Detail pengguna dashboard",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail pengguna."),
     *     @OA\Response(response=404, description="Tidak ditemukan.")
     * )
     */
    public function show(User $user): JsonResponse
    {
        return response()->json(['data' => $user->load('division:id,name,code')]);
    }

    /**
     * @OA\Put(
     *     path="/api/dashboard-users/{user}",
     *     tags={"Dashboard User"},
     *     summary="Perbarui data pengguna dashboard",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"name", "email", "role"},
     *             @OA\Property(property="name", type="string", example="Luka Modric"),
     *             @OA\Property(property="email", type="string", format="email", example="luka@example.com"),
     *             @OA\Property(property="role", type="string", enum={"super_admin", "admin", "atasan"}, example="admin"),
     *             @OA\Property(property="division_id", type="integer", nullable=true, example=1),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=200, description="Data pengguna berhasil diperbarui."),
     *     @OA\Response(response=403, description="Tidak memiliki izin mengubah pengguna ini."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function update(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        // Admin tidak boleh mengubah data Super Admin atau mengubah peran menjadi Super Admin
        if ($currentUser->role === 'admin' && ($user->role === 'super_admin' || $request->role === 'super_admin')) {
            return response()->json([
                'message' => 'Admin tidak memiliki hak akses untuk mengedit Super Admin.',
            ], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in(['super_admin', 'admin', 'atasan'])],
            'division_id' => [Rule::requiredIf(fn () => $request->input('role') === 'atasan'), 'nullable', 'exists:divisions,id'],
            'is_active' => ['boolean'],
        ]);

        if (in_array($validated['role'], ['super_admin', 'admin'])) {
            $validated['division_id'] = null;
        }

        $user->update($validated);
        ActivityLogger::log($currentUser, 'Mengubah', 'Dashboard User', "{$user->name} ({$user->role})");

        // Jika dinonaktifkan, hapus token
        if (isset($validated['is_active']) && !$validated['is_active']) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => 'Data pengguna dashboard berhasil diperbarui.',
            'data' => $user->fresh()->load('division:id,name,code'),
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/dashboard-users/{user}",
     *     tags={"Dashboard User"},
     *     summary="Hapus pengguna dashboard",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="user", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Pengguna berhasil dihapus."),
     *     @OA\Response(response=403, description="Tidak memiliki izin menghapus pengguna ini."),
     *     @OA\Response(response=422, description="Tidak dapat menghapus akun sendiri.")
     * )
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        // Tidak boleh menghapus diri sendiri
        if ($currentUser->id === $user->id) {
            return response()->json([
                'message' => 'Anda tidak dapat menghapus akun Anda sendiri.',
            ], 422);
        }

        // Admin tidak boleh menghapus Super Admin
        if ($currentUser->role === 'admin' && $user->role === 'super_admin') {
            return response()->json([
                'message' => 'Admin tidak memiliki hak akses untuk menghapus Super Admin.',
            ], 403);
        }

        $targetLabel = "{$user->name} ({$user->role})";
        $user->tokens()->delete();
        $user->delete();
        ActivityLogger::log($currentUser, 'Menghapus', 'Dashboard User', $targetLabel);

        return response()->json(['message' => 'Pengguna dashboard berhasil dihapus.']);
    }
}
