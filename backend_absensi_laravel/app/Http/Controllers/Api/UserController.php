<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Models\Division;
use App\Models\User;
use App\Mail\NewUserWelcomeMail;
use App\Services\EmployeeNumberService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class UserController extends Controller
{
    public function __construct(
        protected EmployeeNumberService $employeeNumberService
    ) {}

    /**
     * Daftar user dengan filter divisi, role, aktif, dan pencarian nama/nomor karyawan.
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::with(['division', 'supervisor:id,name,employee_id']);

        if ($request->filled('division_id')) {
            $query->where('division_id', $request->division_id);
        }

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('name')->get();

        return response()->json(['data' => $users]);
    }

    /**
     * Buat user baru (nomor otomatis & password awal acak).
     */
    public function store(StoreUserRequest $request): JsonResponse
    {
        $result = DB::transaction(function () use ($request) {
            $division = Division::findOrFail($request->division_id);

            // Buat nomor karyawan otomatis (dengan lock agar tidak kembar)
            $employeeId = $this->employeeNumberService->generate(
                $division->code,
                $request->join_year
            );

            // Buat password awal acak sesuai aturan PRD
            $initialPassword = $this->employeeNumberService->generateInitialPassword();

            $user = User::create([
                'employee_id' => $employeeId,
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($initialPassword),
                'role' => $request->role,
                'division_id' => $division->id,
                'supervisor_id' => $request->supervisor_id,
                'join_year' => $request->join_year,
                'must_change_password' => true,
                'is_active' => true,
            ]);

            return [
                'user' => $user->load(['division', 'supervisor:id,name,employee_id']),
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
                Log::info("Email kredensial user baru berhasil dikirim ke: {$result['user']->email}");
            } catch (\Throwable $e) {
                Log::error('Gagal mengirimkan email sambutan user baru: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message' => 'User berhasil dibuat.',
            'data' => $result['user'],
            // Ditampilkan satu kali kepada admin untuk diserahkan ke karyawan (PRD 5.2)
            'initial_password' => $result['initial_password'],
        ], 201);
    }

    /**
     * Detail user.
     */
    public function show(User $user): JsonResponse
    {
        return response()->json([
            'data' => $user->load([
                'division',
                'supervisor:id,name,employee_id',
                'subordinates:id,name,employee_id,role',
            ]),
        ]);
    }

    /**
     * Ubah data user (nomor karyawan permanen).
     */
    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $user->update($request->validated());

        return response()->json([
            'message' => 'Data user berhasil diperbarui.',
            'data' => $user->load(['division', 'supervisor:id,name,employee_id']),
        ]);
    }

    /**
     * Mengaktifkan / menonaktifkan akun karyawan.
     */
    public function toggleActive(Request $request, User $user): JsonResponse
    {
        // Admin tidak boleh menonaktifkan akunnya sendiri yang sedang login
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak dapat menonaktifkan akun sendiri.',
            ], 422);
        }

        $isActive = $request->has('is_active') 
            ? $request->boolean('is_active') 
            : ! $user->is_active;

        $user->update(['is_active' => $isActive]);

        // Jika akun dinonaktifkan, cabut semua token aktif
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
     * Reset password user (menghasilkan password acak baru).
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
                Log::info("Email reset password oleh admin berhasil dikirim ke: {$user->email}");
            } catch (\Throwable $e) {
                Log::error('Gagal mengirimkan email reset password admin: ' . $e->getMessage());
            }
        }

        // Cabut token login lama agar user wajib login ulang
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Password user berhasil di-reset.',
            'data' => [
                'id' => $user->id,
                'employee_id' => $user->employee_id,
                'name' => $user->name,
            ],
            // Ditampilkan satu kali kepada admin
            'new_password' => $newPassword,
        ]);
    }
}
