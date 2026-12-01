<?php

use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\AnnouncementController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DivisionController;
use App\Http\Controllers\Api\HolidayController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\ShiftController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AttendanceAdminController;
use App\Http\Controllers\Api\EmployeePresenceController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DashboardUserController;
use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\LeaveRequestController;
use App\Http\Controllers\Api\ReportController;
use Illuminate\Support\Facades\Route;

// Waktu server (Publik)
Route::get('/server-time', [AuthController::class, 'serverTime']);

// Autentikasi Publik (Rate limit dinamis: 5x gagal terkunci 5 menit)
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

// Autentikasi Terproteksi (Semua Role)
Route::middleware(['auth:sanctum', 'ensure.password.changed'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/change-password', [AuthController::class, 'changePassword']);
    
    // Absensi Inti (Semua Role: Super Admin, Admin, Atasan, Karyawan)
    Route::middleware('role:super_admin,admin,atasan,karyawan')->group(function () {
        Route::get('/presence/today', [EmployeePresenceController::class, 'today']);
        Route::get('/presence/history', [EmployeePresenceController::class, 'history']);
        Route::post('/presence/check-in', [EmployeePresenceController::class, 'checkIn']);
        Route::post('/presence/check-out', [EmployeePresenceController::class, 'checkOut']);
        Route::post('/presence/manual', [EmployeePresenceController::class, 'manual']);
        Route::get('/attendance/today', [AttendanceController::class, 'today']);
        Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn']);
        Route::get('/attendance/history', [AttendanceController::class, 'history']);
    });
    Route::get('/attendances/{attendance}/photo', [AttendanceController::class, 'photo']);

        // Dashboard & Monitoring
    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);
    Route::get('/calendar/me', [CalendarController::class, 'me']);
    Route::get('/calendar/users/{user}', [CalendarController::class, 'user']);
    Route::get('/calendar/summary', [CalendarController::class, 'summary']);

    // Monitoring Daftar & Detail Absensi
    Route::get('/attendances/export', [AttendanceController::class, 'export']);
    Route::get('/attendances', [AttendanceController::class, 'index']);
    Route::get('/attendances/{attendance}', [AttendanceController::class, 'show']);

    // Usulan & Eksekusi Koreksi Kehadiran (Admin, Super Admin, Atasan)
    Route::get('/attendance-corrections', [AttendanceAdminController::class, 'index']);
    Route::delete('/attendance-corrections/{correction}', [AttendanceAdminController::class, 'destroy']);
    Route::put('/admin/attendances/{attendance}', [AttendanceAdminController::class, 'update']);

    // Pengajuan Perizinan (Izin Sakit, Cuti, Dinas - PRD B11 & Tahap 4)
    Route::get('/leave-requests/export', [LeaveRequestController::class, 'export']);
    Route::get('/leave-requests', [LeaveRequestController::class, 'index']);
    Route::post('/leave-requests', [LeaveRequestController::class, 'store']);
    Route::get('/leave-requests/{leaveRequest}', [LeaveRequestController::class, 'show']);
    Route::get('/leave-requests/{leaveRequest}/attachment', [LeaveRequestController::class, 'downloadAttachment']);
    Route::patch('/leave-requests/{leaveRequest}/approval', [LeaveRequestController::class, 'approval']);

        // Laporan Rekap & Ekspor CSV (Admin & Atasan - PRD B12)
    Route::get('/reports/monthly', [ReportController::class, 'monthly']);
    Route::get('/reports/monthly/export', [ReportController::class, 'export']);

    // Pengumuman / Informasi Kedinasan (Semua role membaca; hanya Admin & Super Admin mengelola)
    Route::get('/announcements', [AnnouncementController::class, 'index']);

// Master Data (Khusus Admin & Super Admin)
Route::middleware('role:admin,super_admin')->group(function () {
    Route::post('/announcements', [AnnouncementController::class, 'store']);
    Route::delete('/announcements/{announcement}', [AnnouncementController::class, 'destroy']);
    Route::apiResource('divisions', DivisionController::class);
    Route::apiResource('locations', LocationController::class);
    Route::apiResource('shifts', ShiftController::class);
    Route::apiResource('holidays', HolidayController::class);
    Route::get('/dashboard-users/leaders', [DashboardUserController::class, 'leaders']);
    Route::apiResource('dashboard-users', DashboardUserController::class)->parameters(['dashboard-users' => 'user']);
    Route::get('/settings', [SettingController::class, 'index']);
    Route::put('/settings', [SettingController::class, 'update']);
    Route::get('/activity-logs', [ActivityLogController::class, 'index']);

    // Manajemen User & Karyawan (Admin & Super Admin untuk mutasi/impor/ekspor)
    Route::get('/users/import-template', [UserController::class, 'importTemplate']);
    Route::get('/users/export', [UserController::class, 'export']);
    Route::post('/users/import', [UserController::class, 'import']);
    Route::get('/users/generate-nik', [UserController::class, 'generateNik']);
    Route::post('/users', [UserController::class, 'store']);
    Route::put('/users/{user}', [UserController::class, 'update']);
    Route::delete('/users/{user}', [UserController::class, 'destroy']);
    Route::patch('/users/{user}/active', [UserController::class, 'toggleActive']);
    Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword']);
        
    // Jadwal Shift (Admin)
    Route::get('/schedules', [ScheduleController::class, 'index']);
    Route::post('/schedules', [ScheduleController::class, 'store']);
    Route::post('/schedules/bulk', [ScheduleController::class, 'bulk']);
    Route::delete('/schedules/{schedule}', [ScheduleController::class, 'destroy']);

    // Koreksi & Input Manual Absensi (Admin & Super Admin)
    Route::post('/admin/attendances', [AttendanceAdminController::class, 'store']);
    Route::patch('/attendance-corrections/{correction}/approval', [AttendanceAdminController::class, 'approval']);

    });

    // Daftar & Detail Karyawan (Read-only untuk Atasan khusus divisinya)
    Route::middleware('role:super_admin,admin,atasan')->group(function () {
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/{user}', [UserController::class, 'show'])->whereNumber('user');
    });

});
