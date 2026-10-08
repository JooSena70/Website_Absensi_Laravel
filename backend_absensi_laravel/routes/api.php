<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\Route;

// Waktu server (dapat diakses publik)
Route::get('/server-time', [AuthController::class, 'serverTime']);

// Autentikasi Publik (Rate limit: 5 percobaan per menit)
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

// Autentikasi Terproteksi (Bearer Token Sanctum)
Route::middleware(['auth:sanctum', 'ensure.password.changed'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/change-password', [AuthController::class, 'changePassword']);
});
