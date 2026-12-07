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
Route::post('/auth/admin/login', [AuthController::class, 'adminLogin'])->middleware('throttle:login');
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

// Autentikasi Terproteksi (Semua Role)
Route::middleware(['auth:sanctum', 'ensure.password.changed'])->group(function () {
    Route::middleware('portal:presence,admin')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/change-password', [AuthController::class, 'changePassword']);

        Route::get('/attendances/{attendance}/photo', [AttendanceController::class, 'photo']);
        Route::get('/calendar/me', [CalendarController::class, 'me']);

        Route::get('/leave-requests', [LeaveRequestController::class, 'index']);
        Route::post('/leave-requests', [LeaveRequestController::class, 'store']);
        Route::get('/leave-requests/{leaveRequest}', [LeaveRequestController::class, 'show'])->whereNumber('leaveRequest');
        Route::get('/leave-requests/{leaveRequest}/attachment', [LeaveRequestController::class, 'downloadAttachment'])->whereNumber('leaveRequest');

        Route::get('/announcements', [AnnouncementController::class, 'index']);
    });

    // Absensi Inti Portal Presensi (Semua Role: Super Admin, Admin, Atasan, Karyawan)
    Route::middleware(['role:super_admin,admin,atasan,karyawan', 'portal:presence'])->group(function () {
        Route::get('/presence/today', [EmployeePresenceController::class, 'today']);
        Route::get('/presence/schedules', [EmployeePresenceController::class, 'mySchedules']);
        Route::get('/presence/history', [EmployeePresenceController::class, 'history']);
        Route::post('/presence/check-in', [EmployeePresenceController::class, 'checkIn']);
        Route::post('/presence/check-out', [EmployeePresenceController::class, 'checkOut']);
        Route::post('/presence/manual', [EmployeePresenceController::class, 'manual']);
        Route::get('/attendance/today', [AttendanceController::class, 'today']);
        Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn']);
        Route::get('/attendance/history', [AttendanceController::class, 'history']);
    });

    // Portal Dashboard Admin (Super Admin, Admin, Atasan)
    Route::middleware(['role:super_admin,admin,atasan', 'portal:admin'])->group(function () {
        Route::get('/dashboard/summary', [DashboardController::class, 'summary']);
        Route::get('/calendar/users/{user}', [CalendarController::class, 'user']);
        Route::get('/calendar/summary', [CalendarController::class, 'summary']);

        Route::get('/attendances/export', [AttendanceController::class, 'export']);
        Route::get('/attendances', [AttendanceController::class, 'index']);
        Route::get('/attendances/{attendance}', [AttendanceController::class, 'show'])->whereNumber('attendance');

        Route::get('/attendance-corrections', [AttendanceAdminController::class, 'index']);
        Route::delete('/attendance-corrections/{correction}', [AttendanceAdminController::class, 'destroy']);
        Route::put('/admin/attendances/{attendance}', [AttendanceAdminController::class, 'update']);

        Route::get('/leave-requests/export', [LeaveRequestController::class, 'export']);
        Route::patch('/leave-requests/{leaveRequest}/approval', [LeaveRequestController::class, 'approval']);

        Route::get('/reports/monthly', [ReportController::class, 'monthly']);
        Route::get('/reports/monthly/export', [ReportController::class, 'export']);

        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/{user}', [UserController::class, 'show'])->whereNumber('user');

        // Jadwal Karyawan (Super Admin, Admin, dan Atasan sesuai cakupan divisi)
        Route::get('/schedules', [ScheduleController::class, 'index']);
        Route::post('/schedules/batch', [ScheduleController::class, 'batch']);
        Route::post('/schedules', [ScheduleController::class, 'store']);
        Route::post('/schedules/bulk', [ScheduleController::class, 'bulk']);
        Route::delete('/schedules/{schedule}', [ScheduleController::class, 'destroy']);

        // Master Data & Manajemen (Khusus Admin & Super Admin)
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

            Route::get('/users/import-template', [UserController::class, 'importTemplate']);
            Route::get('/users/export', [UserController::class, 'export']);
            Route::post('/users/import', [UserController::class, 'import']);
            Route::get('/users/generate-nik', [UserController::class, 'generateNik']);
            Route::post('/users', [UserController::class, 'store']);
            Route::put('/users/{user}', [UserController::class, 'update']);
            Route::delete('/users/{user}', [UserController::class, 'destroy']);
            Route::patch('/users/{user}/active', [UserController::class, 'toggleActive']);
            Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword']);

            Route::post('/admin/attendances', [AttendanceAdminController::class, 'store']);
            Route::patch('/attendance-corrections/{correction}/approval', [AttendanceAdminController::class, 'approval']);
        });
    });

});
