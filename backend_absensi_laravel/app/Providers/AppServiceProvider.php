<?php

namespace App\Providers;

use App\Models\Setting;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $maxAttempts = 5;
            $decayMinutes = 5;

            try {
                $maxSetting = Setting::find('max_login_attempts');
                if ($maxSetting) {
                    $maxAttempts = (int) $maxSetting->value;
                }
                $decaySetting = Setting::find('login_lockout_min');
                if ($decaySetting) {
                    $decayMinutes = (int) $decaySetting->value;
                }
            } catch (\Throwable $e) {
                // Gunakan default jika database belum termigrasi
            }

            $key = ($request->input('employee_id') ?: $request->ip()) . '|' . $request->ip();

            return Limit::perMinutes($decayMinutes, $maxAttempts)->by($key)->response(function () {
                return response()->json([
                    'success' => false,
                    'message' => 'Terlalu banyak percobaan login gagal. Akun dikunci sementara. Silakan coba kembali beberapa saat lagi.',
                ], 429);
            });
        });

        // Batas idle timeout 30 menit di sisi server untuk token Sanctum
        Sanctum::authenticateAccessTokensUsing(function ($accessToken, bool $isValid) {
            if (! $isValid) {
                return false;
            }

            $lastActivity = $accessToken->last_used_at ?? $accessToken->created_at;
            if ($lastActivity && $lastActivity->lte(now()->subMinutes(30))) {
                $accessToken->delete();
                return false;
            }

            return true;
        });
    }
}
