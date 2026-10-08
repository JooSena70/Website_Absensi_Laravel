<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Waktu server terkini (Asia/Jakarta).
     */
    public function serverTime(): JsonResponse
    {
        $now = Carbon::now();

        return response()->json([
            'iso' => $now->toIso8601String(),
            'timestamp' => $now->timestamp,
            'formatted' => $now->locale('id')->translatedFormat('l, d F Y — H:i:s'),
            'timezone' => config('app.timezone', 'Asia/Jakarta'),
        ]);
    }

    /**
     * Login pengguna (Rate limit 5/menit).
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('employee_id', $request->employee_id)->first();

        // Verifikasi keberadaan user dan kecocokan password (pesan error generik)
        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'Nomor karyawan atau password salah.',
            ], 422);
        }

        // Verifikasi status akun aktif
        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun tidak aktif, hubungi admin.',
            ], 403);
        }

        // Buat token Sanctum
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login berhasil.',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'employee_id' => $user->employee_id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'division' => $user->division ? [
                    'id' => $user->division->id,
                    'code' => $user->division->code,
                    'name' => $user->division->name,
                ] : null,
                'must_change_password' => $user->must_change_password,
            ],
        ]);
    }

    /**
     * Profil user saat ini.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['division', 'supervisor:id,name,employee_id']);

        return response()->json([
            'user' => $user,
        ]);
    }

    /**
     * Ganti password user.
     */
    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        $user = $request->user();

        // Validasi kecocokan password saat ini
        if (! Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Password saat ini salah.',
                'errors' => [
                    'current_password' => ['Password saat ini salah.'],
                ],
            ], 422);
        }

        // Simpan password baru dan nonaktifkan must_change_password
        $user->update([
            'password' => Hash::make($request->password),
            'must_change_password' => false,
        ]);

        return response()->json([
            'message' => 'Password berhasil diubah.',
        ]);
    }

    /**
     * Logout pengguna (Hapus token aktif).
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logout berhasil.',
        ]);
    }
}
