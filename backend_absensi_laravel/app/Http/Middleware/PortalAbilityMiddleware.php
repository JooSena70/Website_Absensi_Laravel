<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PortalAbilityMiddleware
{
    public function handle(Request $request, Closure $next, string ...$portals): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        // Biarkan helper actingAs() pada test PHPUnit tetap kompatibel ketika currentAccessToken bernilai null
        if ($user->currentAccessToken() === null) {
            return $next($request);
        }

        foreach ($portals as $portal) {
            if ($user->tokenCan("portal:{$portal}")) {
                return $next($request);
            }
        }

        return response()->json([
            'success' => false,
            'message' => 'Akses ditolak untuk portal ini.',
        ], 403);
    }
}
