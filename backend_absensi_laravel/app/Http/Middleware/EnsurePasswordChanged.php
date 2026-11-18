<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user && $user->must_change_password) {
            $allowedRoutes = [
                'api/auth/change-password',
                'api/auth/me',
                'api/auth/logout',
            ];

            if (! in_array($request->path(), $allowedRoutes, true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Anda wajib mengganti password sebelum melanjutkan.',
                    'must_change_password' => true,
                ], 403);
            }
        }

        return $next($request);
    }
}
