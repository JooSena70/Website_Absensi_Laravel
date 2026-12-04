<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Mail\ResetPasswordMail;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use OpenApi\Attributes as OA;

class AuthController extends Controller
{
    #[OA\Get(
        path: "/api/server-time",
        summary: "Dapatkan Waktu Server Terkini (Asia/Jakarta)",
        tags: ["Autentikasi"],
        responses: [
            new OA\Response(
                response: 200,
                description: "Waktu server berhasil didapatkan",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "data", type: "object", properties: [
                            new OA\Property(property: "iso", type: "string", example: "2026-11-18T19:00:00+07:00"),
                            new OA\Property(property: "timestamp", type: "integer", example: 1795000000),
                            new OA\Property(property: "formatted", type: "string", example: "Rabu, 18 November 2026 — 19:00:00"),
                            new OA\Property(property: "timezone", type: "string", example: "Asia/Jakarta"),
                        ])
                    ]
                )
            )
        ]
    )]
    public function serverTime(): JsonResponse
    {
        $now = Carbon::now();

        return response()->json([
            'success' => true,
            'message' => 'Waktu server terkini.',
            'data' => [
                'iso' => $now->toIso8601String(),
                'timestamp' => $now->timestamp,
                'formatted' => $now->locale('id')->translatedFormat('l, d F Y — H:i:s'),
                'timezone' => config('app.timezone', 'Asia/Jakarta'),
            ],
        ]);
    }

    #[OA\Post(
        path: "/api/auth/login",
        summary: "Login Pengguna Menggunakan NIK & Password",
        description: "Mendukung login Super Admin, Admin, Atasan, dan Karyawan. Dilindungi rate limit 5x percobaan gagal.",
        tags: ["Autentikasi"],
        requestBody: new OA\RequestBody(
            required: true,
            content: new OA\JsonContent(
                required: ["employee_id", "password"],
                properties: [
                    new OA\Property(property: "employee_id", type: "string", example: "010126001"),
                    new OA\Property(property: "password", type: "string", example: "SuperAdmin123!"),
                ]
            )
        ),
        responses: [
            new OA\Response(
                response: 200,
                description: "Login berhasil",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "message", type: "string", example: "Login berhasil."),
                        new OA\Property(property: "data", type: "object", properties: [
                            new OA\Property(property: "token", type: "string", example: "1|abcdef..."),
                            new OA\Property(property: "user", type: "object", properties: [
                                new OA\Property(property: "id", type: "integer", example: 1),
                                new OA\Property(property: "employee_id", type: "string", example: "010126001"),
                                new OA\Property(property: "name", type: "string", example: "Super Administrator"),
                                new OA\Property(property: "email", type: "string", example: "superadmin@absensi.local"),
                                new OA\Property(property: "role", type: "string", example: "super_admin"),
                                new OA\Property(property: "must_change_password", type: "boolean", example: false),
                            ])
                        ])
                    ]
                )
            ),
            new OA\Response(
                response: 422,
                description: "Kredensial tidak valid",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: false),
                        new OA\Property(property: "message", type: "string", example: "Nomor karyawan atau password salah."),
                    ]
                )
            ),
            new OA\Response(
                response: 403,
                description: "Akun nonaktif",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: false),
                        new OA\Property(property: "message", type: "string", example: "Akun tidak aktif, silakan hubungi administrator."),
                    ]
                )
            ),
            new OA\Response(
                response: 429,
                description: "Terlalu banyak percobaan gagal",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: false),
                        new OA\Property(property: "message", type: "string", example: "Terlalu banyak percobaan login gagal. Akun dikunci sementara."),
                    ]
                )
            )
        ]
    )]
    public function login(LoginRequest $request): JsonResponse
    {
        return $this->attemptPortalLogin($request, 'presence', ['super_admin', 'admin', 'atasan', 'karyawan']);
    }

    public function adminLogin(LoginRequest $request): JsonResponse
    {
        return $this->attemptPortalLogin($request, 'admin', ['super_admin', 'admin', 'atasan']);
    }

    private function attemptPortalLogin(LoginRequest $request, string $portal, array $allowedRoles): JsonResponse
    {
        $user = User::where('employee_id', $request->employee_id)->first();

        // Verifikasi keberadaan user dan kecocokan password (pesan error generik)
        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Nomor karyawan atau password salah.',
            ], 422);
        }

        // Verifikasi status akun aktif
        if (! $user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Akun tidak aktif, silakan hubungi administrator.',
            ], 403);
        }

        // Tolak jika role tidak berhak masuk lewat pintu portal ini
        if (! in_array($user->role, $allowedRoles, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Akun karyawan hanya dapat masuk melalui halaman login presensi.',
            ], 403);
        }

        // Terbitkan token Sanctum ter-scope per portal
        $tokenName = $portal === 'admin' ? 'admin_session' : 'presensi_session';
        $token = $user->createToken($tokenName, ["portal:{$portal}"])->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil.',
            'data' => [
                'token' => $token,
                'portal' => $portal,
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
                    'must_change_password' => (bool) $user->must_change_password,
                ],
            ],
        ]);
    }

    #[OA\Get(
        path: "/api/auth/me",
        summary: "Profil Pengguna yang Sedang Login",
        security: [["bearerAuth" => []]],
        tags: ["Autentikasi"],
        responses: [
            new OA\Response(
                response: 200,
                description: "Data profil pengguna",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "data", type: "object", properties: [
                            new OA\Property(property: "id", type: "integer", example: 1),
                            new OA\Property(property: "employee_id", type: "string", example: "010126001"),
                            new OA\Property(property: "name", type: "string", example: "Super Administrator"),
                            new OA\Property(property: "email", type: "string", example: "superadmin@absensi.local"),
                            new OA\Property(property: "role", type: "string", example: "super_admin"),
                        ])
                    ]
                )
            ),
            new OA\Response(response: 401, description: "Unauthenticated")
        ]
    )]
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['division', 'supervisor:id,name,employee_id']);

        return response()->json([
            'success' => true,
            'data' => $user,
        ]);
    }

    #[OA\Post(
        path: "/api/auth/change-password",
        summary: "Ganti Password Pengguna",
        description: "Mengubah kata sandi pengguna dan menonaktifkan status must_change_password.",
        security: [["bearerAuth" => []]],
        tags: ["Autentikasi"],
        requestBody: new OA\RequestBody(
            required: true,
            content: new OA\JsonContent(
                required: ["current_password", "password", "password_confirmation"],
                properties: [
                    new OA\Property(property: "current_password", type: "string", example: "SuperAdmin123!"),
                    new OA\Property(property: "password", type: "string", example: "PasswordBaru@123"),
                    new OA\Property(property: "password_confirmation", type: "string", example: "PasswordBaru@123"),
                ]
            )
        ),
        responses: [
            new OA\Response(
                response: 200,
                description: "Password berhasil diubah",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "message", type: "string", example: "Password berhasil diubah."),
                    ]
                )
            ),
            new OA\Response(response: 422, description: "Validasi gagal / password lama salah")
        ]
    )]
    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        $user = $request->user();

        // Validasi kecocokan password saat ini
        if (! Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'success' => false,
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
            'success' => true,
            'message' => 'Password berhasil diubah.',
        ]);
    }

    #[OA\Post(
        path: "/api/auth/logout",
        summary: "Logout Pengguna",
        description: "Mencabut token sesi Sanctum yang sedang aktif.",
        security: [["bearerAuth" => []]],
        tags: ["Autentikasi"],
        responses: [
            new OA\Response(
                response: 200,
                description: "Logout berhasil",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "message", type: "string", example: "Logout berhasil."),
                    ]
                )
            )
        ]
    )]
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logout berhasil.',
        ]);
    }

    #[OA\Post(
        path: "/api/auth/forgot-password",
        summary: "Kirim Permohonan Reset Password via Email SMTP",
        tags: ["Autentikasi"],
        requestBody: new OA\RequestBody(
            required: true,
            content: new OA\JsonContent(
                required: ["email"],
                properties: [
                    new OA\Property(property: "email", type: "string", example: "budi@absensi.local"),
                ]
            )
        ),
        responses: [
            new OA\Response(
                response: 200,
                description: "Tautan reset berhasil dikirim",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "message", type: "string", example: "Tautan reset password telah dikirim ke email Anda."),
                    ]
                )
            ),
            new OA\Response(response: 422, description: "Email tidak ditemukan atau nonaktif")
        ]
    )]
    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $user = User::where('email', $request->email)->first();

        // Verifikasi keberadaan user dan status akun
        if (! $user || ! $user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Akun dengan alamat email tersebut tidak ditemukan atau tidak aktif.',
            ], 422);
        }

        // Buat token reset password menggunakan broker bawaan Laravel
        $token = Password::broker()->createToken($user);

        // Buat link reset password mengarah ke halaman frontend React
        $frontendUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');
        $resetUrl = "{$frontendUrl}/reset-password?token={$token}&email=" . urlencode($user->email);

        try {
            Mail::to($user->email)->send(new ResetPasswordMail($user, $resetUrl));
        } catch (\Throwable $e) {
            Log::error('Gagal mengirimkan email reset password: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Gagal mengirimkan email reset password. Pastikan konfigurasi mail server telah benar.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Tautan reset password telah dikirim ke email Anda. Silakan periksa kotak masuk atau spam.',
        ]);
    }

    #[OA\Post(
        path: "/api/auth/reset-password",
        summary: "Eksekusi Reset Password Menggunakan Token",
        tags: ["Autentikasi"],
        requestBody: new OA\RequestBody(
            required: true,
            content: new OA\JsonContent(
                required: ["token", "email", "password", "password_confirmation"],
                properties: [
                    new OA\Property(property: "token", type: "string", example: "token_hash_value"),
                    new OA\Property(property: "email", type: "string", example: "budi@absensi.local"),
                    new OA\Property(property: "password", type: "string", example: "PasswordBaru@123"),
                    new OA\Property(property: "password_confirmation", type: "string", example: "PasswordBaru@123"),
                ]
            )
        ),
        responses: [
            new OA\Response(
                response: 200,
                description: "Password berhasil diatur ulang",
                content: new OA\JsonContent(
                    properties: [
                        new OA\Property(property: "success", type: "boolean", example: true),
                        new OA\Property(property: "message", type: "string", example: "Password berhasil diatur ulang."),
                    ]
                )
            ),
            new OA\Response(response: 422, description: "Token tidak valid atau pengguna tidak ditemukan")
        ]
    )]
    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $user = User::where('email', $request->email)->first();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Pengguna tidak ditemukan.',
            ], 422);
        }

        // Verifikasi validitas token pada tabel password_reset_tokens
        if (! Password::broker()->tokenExists($user, $request->token)) {
            return response()->json([
                'success' => false,
                'message' => 'Tautan reset password tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        // Perbarui password dan set must_change_password ke false
        $user->forceFill([
            'password' => Hash::make($request->password),
            'must_change_password' => false,
        ])->save();

        // Hapus token yang telah berhasil digunakan
        Password::broker()->deleteToken($user);

        // Cabut seluruh token Sanctum aktif agar user harus login dengan password baru
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diatur ulang. Silakan login menggunakan password baru Anda.',
        ]);
    }
}
