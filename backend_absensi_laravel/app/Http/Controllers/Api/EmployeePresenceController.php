<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Schedule;
use App\Models\Setting;
use App\Models\Shift;
use App\Models\User;
use App\Services\AbsenceSyncService;
use App\Services\LeaveQuotaService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeePresenceController extends Controller
{
    private function inactiveAccountResponse(): JsonResponse
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Akun Anda berstatus nonaktif sehingga kehadiran tidak dapat dicatat.',
        ], 403);
    }

    /**
     * Resolusi jadwal & shift aktif user dari tabel schedules.
     * Mengembalikan [$schedule, $shift, $effectiveDate].
     */
    private function resolveUserScheduleAndShift(User $user, Carbon $now): array
    {
        $todayDate = $now->toDateString();
        $yesterdayDate = $now->copy()->subDay()->toDateString();
        $graceMin = max(0, (int) Setting::get('checkout_grace_period_min', 120));

        // 1. Periksa shift malam kemarin jika masih aktif / menunggu absen pulang
        $yesterdaySchedule = Schedule::with('shift')
            ->where('user_id', $user->id)
            ->whereDate('date', $yesterdayDate)
            ->first();

        if ($yesterdaySchedule && $yesterdaySchedule->shift && $yesterdaySchedule->shift->is_active && $yesterdaySchedule->shift->isOvernight()) {
            $shift = $yesterdaySchedule->shift;
            $windowEnd = Carbon::parse($todayDate . ' ' . $shift->end_time, 'Asia/Jakarta')->addMinutes($graceMin);
            $yesterdayAttendance = Attendance::where('user_id', $user->id)
                ->whereDate('date', $yesterdayDate)
                ->first();

            if ($now->lte($windowEnd) && (!$yesterdayAttendance || $yesterdayAttendance->checkout_status === 'belum')) {
                return [$yesterdaySchedule, $shift, $yesterdayDate];
            }
        }

        // 2. Periksa jadwal hari ini (termasuk template Libur)
        $todaySchedule = Schedule::with('shift')
            ->where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

        if ($todaySchedule && $todaySchedule->shift && $todaySchedule->shift->is_active) {
            return [$todaySchedule, $todaySchedule->shift, $todayDate];
        }

        return [null, null, $todayDate];
    }

    private function resolveCheckInStatus(?Shift $shift, Carbon $now, string $todayDate): array
    {
        if (!$shift || $shift->is_off || !$shift->start_time) {
            return ['hadir', 0];
        }

        $shiftStart = Carbon::parse($todayDate . ' ' . $shift->start_time, 'Asia/Jakarta');
        $lateTolerance = max(0, (int) Setting::get('late_tolerance_min', $shift->late_tolerance_min ?? 15));
        $cutoff = $shiftStart->copy()->addMinutes($lateTolerance);

        if ($now->gt($cutoff)) {
            return ['telat', (int) max(0, $shiftStart->diffInMinutes($now))];
        }

        return ['hadir', 0];
    }

    /**
     * Hitung jendela waktu buka/tutup untuk Presensi Masuk dan Absen Pulang.
     */
    private function resolvePresenceWindows(?Shift $shift, ?Attendance $attendance, Carbon $now, ?string $scheduleDate = null): array
    {
        $todayDate = $scheduleDate ?? $now->toDateString();
        $openBeforeMin = max(0, (int) Setting::get('checkin_open_before_min', 45));
        $graceMin = max(0, (int) Setting::get('checkout_grace_period_min', 120));

        $shiftStart = null;
        $shiftEnd = null;
        if ($shift && !$shift->is_off && $shift->start_time && $shift->end_time) {
            $shiftStart = Carbon::parse($todayDate . ' ' . $shift->start_time, 'Asia/Jakarta');
            $shiftEnd = Carbon::parse($todayDate . ' ' . $shift->end_time, 'Asia/Jakarta');
            if ($shiftEnd->lte($shiftStart)) {
                $shiftEnd->addDay();
            }
        }

        // 1. Jendela Presensi Masuk
        if ($attendance && in_array($attendance->status, ['sakit', 'cuti', 'dinas'])) {
            $statusLabel = ucfirst($attendance->status);
            $checkin = [
                'open' => false,
                'status' => 'leave',
                'message' => "Status hari ini {$statusLabel}, presensi tidak diwajibkan.",
            ];
        } elseif ($attendance && $attendance->checked_in_at) {
            $checkin = [
                'open' => false,
                'status' => 'done',
                'message' => 'Presensi masuk hari ini sudah tercatat.',
            ];
        } elseif ($shift && $shift->is_off) {
            $checkin = [
                'open' => false,
                'status' => 'off',
                'message' => 'Hari ini jadwal Anda Libur.',
            ];
        } elseif (!$shiftStart || !$shiftEnd) {
            $checkin = [
                'open' => false,
                'status' => 'no_schedule',
                'message' => 'Belum ada jadwal, segera hubungi atasan',
            ];
        } else {
            $openAt = $shiftStart->copy()->subMinutes($openBeforeMin);
            if ($now->lt($openAt)) {
                $checkin = [
                    'open' => false,
                    'status' => 'before_open',
                    'open_at' => $openAt->format('H:i'),
                    'close_at' => $shiftEnd->format('H:i'),
                    'message' => "Presensi masuk dibuka pukul {$openAt->format('H:i')} - {$shiftEnd->format('H:i')} WIB.",
                ];
            } elseif ($now->gt($shiftEnd)) {
                $checkin = [
                    'open' => false,
                    'status' => 'closed',
                    'open_at' => $openAt->format('H:i'),
                    'close_at' => $shiftEnd->format('H:i'),
                    'message' => "Waktu presensi masuk sudah terlewat (batas akhir pukul {$shiftEnd->format('H:i')} WIB).",
                ];
            } else {
                $checkin = [
                    'open' => true,
                    'status' => 'open',
                    'open_at' => $openAt->format('H:i'),
                    'close_at' => $shiftEnd->format('H:i'),
                    'message' => "Presensi masuk dibuka hingga pukul {$shiftEnd->format('H:i')} WIB.",
                ];
            }
        }

        // 2. Jendela Absen Pulang (harus sudah masuk & maksimal +graceMin setelah jam pulang shift)
        if ($attendance && in_array($attendance->status, ['sakit', 'cuti', 'dinas'])) {
            $checkout = [
                'open' => false,
                'status' => 'leave',
                'grace_minutes' => $graceMin,
                'message' => 'Presensi pulang tidak diperlukan pada hari izin/cuti/dinas.',
            ];
        } elseif ($shift && $shift->is_off) {
            $checkout = [
                'open' => false,
                'status' => 'off',
                'grace_minutes' => $graceMin,
                'message' => 'Hari ini jadwal Anda Libur.',
            ];
        } elseif (!$attendance || !$attendance->checked_in_at) {
            $checkout = [
                'open' => false,
                'status' => 'not_checked_in',
                'grace_minutes' => $graceMin,
                'message' => 'Anda belum melakukan presensi masuk hari ini.',
            ];
        } elseif ($attendance->checkout_status === 'sudah' || $attendance->checked_out_at) {
            $checkout = [
                'open' => false,
                'status' => 'done',
                'grace_minutes' => $graceMin,
                'message' => 'Absen pulang hari ini sudah tercatat.',
            ];
        } elseif (!$shiftEnd) {
            $checkout = [
                'open' => true,
                'status' => 'open',
                'grace_minutes' => $graceMin,
                'message' => 'Silakan lakukan absen pulang.',
            ];
        } else {
            $outOpenAt = $shiftEnd->copy();
            $outCloseAt = $shiftEnd->copy()->addMinutes($graceMin);
            if ($now->lt($outOpenAt)) {
                $checkout = [
                    'open' => false,
                    'status' => 'before_open',
                    'open_at' => $outOpenAt->format('H:i'),
                    'close_at' => $outCloseAt->format('H:i'),
                    'grace_minutes' => $graceMin,
                    'message' => "Absen pulang dibuka pukul {$outOpenAt->format('H:i')} - {$outCloseAt->format('H:i')} WIB.",
                ];
            } elseif ($now->gt($outCloseAt)) {
                $checkout = [
                    'open' => false,
                    'status' => 'closed',
                    'open_at' => $outOpenAt->format('H:i'),
                    'close_at' => $outCloseAt->format('H:i'),
                    'grace_minutes' => $graceMin,
                    'message' => "Akses absen pulang sudah ditutup (melewati {$graceMin} menit setelah pukul {$outOpenAt->format('H:i')} WIB).",
                ];
            } else {
                $checkout = [
                    'open' => true,
                    'status' => 'open',
                    'open_at' => $outOpenAt->format('H:i'),
                    'close_at' => $outCloseAt->format('H:i'),
                    'grace_minutes' => $graceMin,
                    'message' => "Absen pulang dibuka hingga pukul {$outCloseAt->format('H:i')} WIB.",
                ];
            }
        }

        return [
            'checkin' => $checkin,
            'checkout' => $checkout,
        ];
    }

    /**
     * Hitung jarak Haversine antara dua koordinat (dalam meter).
     */
    private function calculateDistance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000;
        $latDelta = deg2rad($lat2 - $lat1);
        $lonDelta = deg2rad($lon2 - $lon1);
        $a = sin($latDelta / 2) * sin($latDelta / 2) +
             cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
             sin($lonDelta / 2) * sin($lonDelta / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        return round($earthRadius * $c, 2);
    }

    /**
     * Dashboard data presensi hari ini untuk karyawan (GET /api/presence/today).
     */
    public function today(Request $request): JsonResponse
    {
        $now = Carbon::now('Asia/Jakarta');
        app(AbsenceSyncService::class)->syncIfDue($now);

        $leaveQuotaService = app(LeaveQuotaService::class);
        $policy = $leaveQuotaService->policy();
        $user = $leaveQuotaService->syncAnniversaryReset(
            $request->user()->load(['division', 'officeLocation', 'supervisor']),
            $now
        );
        $todayDate = $now->toDateString();

        $serviceMonths = $user->join_date ? (int) Carbon::parse($user->join_date)->diffInMonths($now) : 0;
        $eligibleForLeave = (bool) $user->is_active && $serviceMonths >= 12;
        $remainingQuota = $eligibleForLeave ? max(0, (int) ($user->annual_leave_balance ?? 0)) : 0;
        $totalQuota = $eligibleForLeave ? max($policy['annual_leave_quota'], $remainingQuota) : 0;
        $usedQuota = $eligibleForLeave ? max(0, $totalQuota - $remainingQuota) : 0;

        // Resolusi Jadwal & Shift
        [$schedule, $shift, $effectiveDate] = $this->resolveUserScheduleAndShift($user, $now);
        $resolvedOffice = $user->officeLocation ?? OfficeLocation::where('is_active', true)->first();

        // Status Kehadiran Hari Ini
        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $effectiveDate)
            ->first();

        $presenceWindows = $this->resolvePresenceWindows($shift, $attendance, $now, $effectiveDate);

        $manualUsed = Attendance::where('user_id', $user->id)
            ->whereYear('date', $now->year)
            ->whereMonth('date', $now->month)
            ->where('is_manual', true)
            ->count();

        // Ringkasan Bulan Berjalan
        $monthlyBase = Attendance::where('user_id', $user->id)
            ->whereYear('date', $now->year)
            ->whereMonth('date', $now->month);

        $monthlySummary = [
            'hadir' => (clone $monthlyBase)->where('status', 'hadir')->count(),
            'terlambat' => (clone $monthlyBase)->where('status', 'telat')->count(),
            'izin_sakit' => (clone $monthlyBase)->whereIn('status', ['sakit', 'cuti'])->count(),
            'dinas' => (clone $monthlyBase)->where('status', 'dinas')->count(),
            'alpha' => (clone $monthlyBase)->where('status', 'alpha')->count(),
        ];

        // Aktivitas Terakhir (khusus tanggal hari ini)
        $recentActivities = Attendance::where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->orderByDesc('checked_in_at')
            ->take(5)
            ->get();

        // Pengajuan Perizinan Terbaru
        $recentLeaves = LeaveRequest::where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->take(3)
            ->get();

        // Pending Approval Count (Bila role Atasan / Admin)
        $pendingApprovalsCount = 0;
        if (in_array($user->role, ['atasan', 'admin', 'super_admin'])) {
            $approvalQuery = LeaveRequest::where('status', 'menunggu');
            if ($user->role === 'atasan') {
                $approvalQuery->whereHas('user', function ($q) use ($user) {
                    $q->where('supervisor_id', $user->id)
                      ->orWhere('division_id', $user->division_id);
                });
            }
            $pendingApprovalsCount = $approvalQuery->count();
        }

        // Format tanggal Indonesia
        $indonesianDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        $indonesianMonths = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'
        ];
        $formattedDate = $indonesianDays[$now->dayOfWeek] . ', ' . $now->day . ' ' . $indonesianMonths[$now->month] . ' ' . $now->year;

        return response()->json([
            'status' => 'success',
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'employee_id' => $user->employee_id,
                    'role' => $user->role,
                    'employment_status' => $user->employment_status,
                    'is_active' => (bool) $user->is_active,
                    'join_date' => $user->join_date ? Carbon::parse($user->join_date)->toDateString() : null,
                    'annual_leave_balance' => (int) ($user->annual_leave_balance ?? 0),
                    'leave_quota' => [
                        'eligible' => $eligibleForLeave,
                        'service_months' => $serviceMonths,
                        'total' => $totalQuota,
                        'used' => $usedQuota,
                        'remaining' => $remainingQuota,
                    ],
                    'division' => $user->division ? [
                        'id' => $user->division->id,
                        'name' => $user->division->name,
                        'code' => $user->division->code,
                    ] : null,
                    'office_location' => $resolvedOffice ? [
                        'id' => $resolvedOffice->id,
                        'name' => $resolvedOffice->name,
                        'latitude' => $resolvedOffice->latitude,
                        'longitude' => $resolvedOffice->longitude,
                        'radius_m' => $resolvedOffice->radius_m,
                    ] : null,
                    'supervisor' => $user->supervisor ? [
                        'id' => $user->supervisor->id,
                        'name' => $user->supervisor->name,
                        'role' => $user->supervisor->role,
                    ] : null,
                ],
                'today' => [
                    'date' => $todayDate,
                    'formatted_date' => $formattedDate,
                    'month_name' => $indonesianMonths[$now->month],
                    'server_time' => $now->toIso8601String(),
                ],
                'shift' => $shift ? [
                    'id' => $shift->id,
                    'name' => $shift->name,
                    'is_off' => (bool) $shift->is_off,
                    'start_time' => $shift->start_time,
                    'end_time' => $shift->end_time,
                    'late_tolerance_min' => max(0, (int) Setting::get('late_tolerance_min', $shift->late_tolerance_min ?? 15)),
                ] : null,
                'schedule_id' => $schedule?->id,
                'attendance' => $attendance,
                'presence_windows' => $presenceWindows,
                'manual_quota' => [
                    'used' => $manualUsed,
                    'limit' => 2,
                ],
                'monthly_summary' => $monthlySummary,
                'recent_activities' => $recentActivities,
                'recent_leaves' => $recentLeaves,
                'leave_policy' => $policy,
                'pending_approvals_count' => $pendingApprovalsCount,
            ],
        ]);
    }

    /**
     * Submit Check-in Presensi Masuk (POST /api/presence/check-in).
     */
    public function checkIn(Request $request): JsonResponse
    {
        $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'numeric', 'min:0'],
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
        ]);

        $user = $request->user()->load(['officeLocation', 'division']);
        if (!$user->is_active) {
            return $this->inactiveAccountResponse();
        }
        $now = Carbon::now('Asia/Jakarta');
        [$schedule, $shift, $effectiveDate] = $this->resolveUserScheduleAndShift($user, $now);

        // Cek apakah sudah absen hari ini & masih dalam jam buka presensi masuk
        $existing = Attendance::where('user_id', $user->id)
            ->whereDate('date', $effectiveDate)
            ->first();

        $windows = $this->resolvePresenceWindows($shift, $existing, $now, $effectiveDate);

        if (!$windows['checkin']['open']) {
            return response()->json([
                'status' => 'error',
                'message' => $windows['checkin']['message'],
            ], 422);
        }

        // Resolusi Lokasi Kantor & Validasi Geofence
        $office = $user->officeLocation ?? OfficeLocation::where('is_active', true)->first();
        if (!$office) {
            return response()->json([
                'status' => 'error',
                'message' => 'Lokasi kantor aktif belum dikonfigurasi.',
            ], 422);
        }

        $distance = $this->calculateDistance(
            (float) $request->latitude,
            (float) $request->longitude,
            (float) $office->latitude,
            (float) $office->longitude
        );

        if ($distance > $office->radius_m) {
            return response()->json([
                'status' => 'error',
                'message' => "Anda berada di luar radius kantor ({$distance}m, batas aman: {$office->radius_m}m).",
            ], 422);
        }

        [$status, $lateMinutes] = $this->resolveCheckInStatus($shift, $now, $effectiveDate);

        // Simpan File Swafoto
        $photoPath = $request->file('photo')->store('attendance-photos/' . $now->format('Y/m'), 'public');

        $attendance = Attendance::create([
            'user_id' => $user->id,
            'date' => $effectiveDate,
            'shift_id' => $shift?->id,
            'schedule_id' => $schedule?->id,
            'status' => $status,
            'checked_in_at' => $now,
            'late_minutes' => $lateMinutes,
            'checkin_latitude' => $request->latitude,
            'checkin_longitude' => $request->longitude,
            'checkin_accuracy_m' => $request->accuracy,
            'checkin_distance_m' => $distance,
            'checkin_photo_path' => $photoPath,
            'checkout_status' => 'belum',
            'is_manual' => false,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Presensi masuk berhasil dicatat.',
            'data' => $attendance,
        ], 200);
    }

    /**
     * Submit Check-out Presensi Pulang (POST /api/presence/check-out).
     */
    public function checkOut(Request $request): JsonResponse
    {
        $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'numeric', 'min:0'],
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
        ]);

        $user = $request->user()->load(['officeLocation', 'division']);
        if (!$user->is_active) {
            return $this->inactiveAccountResponse();
        }
        $now = Carbon::now('Asia/Jakarta');
        [, $shift, $effectiveDate] = $this->resolveUserScheduleAndShift($user, $now);

        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $effectiveDate)
            ->first();

        $windows = $this->resolvePresenceWindows($shift, $attendance, $now, $effectiveDate);

        if (!$windows['checkout']['open']) {
            return response()->json([
                'status' => 'error',
                'message' => $windows['checkout']['message'],
            ], 422);
        }

        // Validasi Geofence
        $office = $user->officeLocation ?? OfficeLocation::where('is_active', true)->first();
        if ($office) {
            $distance = $this->calculateDistance(
                (float) $request->latitude,
                (float) $request->longitude,
                (float) $office->latitude,
                (float) $office->longitude
            );

            if ($distance > $office->radius_m) {
                return response()->json([
                    'status' => 'error',
                    'message' => "Anda berada di luar radius kantor ({$distance}m, batas aman: {$office->radius_m}m).",
                ], 422);
            }
        }

        // Simpan File Swafoto Pulang
        $photoPath = $request->file('photo')->store('attendance-photos/' . $now->format('Y/m'), 'public');

        $attendance->update([
            'checked_out_at' => $now,
            'checkout_status' => 'sudah',
            'checkout_latitude' => $request->latitude,
            'checkout_longitude' => $request->longitude,
            'checkout_accuracy_m' => $request->accuracy,
            'checkout_photo_path' => $photoPath,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Presensi pulang berhasil dicatat.',
            'data' => $attendance,
        ], 200);
    }

    /**
     * Submit Pengajuan Presensi Manual Jalur Darurat (POST /api/presence/manual).
     */
    public function manual(Request $request): JsonResponse
    {
        $request->validate([
            'type' => ['required', 'in:masuk,pulang'],
            'reason' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $request->user()->load(['division']);
        if (!$user->is_active) {
            return $this->inactiveAccountResponse();
        }
        $now = Carbon::now('Asia/Jakarta');
        $todayDate = $now->toDateString();

        // Cek Kuota Darurat (Maks 2x per bulan)
        $monthlyManualCount = Attendance::where('user_id', $user->id)
            ->whereYear('date', $now->year)
            ->whereMonth('date', $now->month)
            ->where('is_manual', true)
            ->count();

        if ($monthlyManualCount >= 2) {
            return response()->json([
                'status' => 'error',
                'message' => 'Batas kuota pengajuan presensi manual (maksimal 2x per bulan) telah tercapai.',
            ], 422);
        }

        $fullReason = $request->reason . ($request->filled('notes') ? ': ' . $request->notes : '');

        [$schedule, $shift, $effectiveDate] = $this->resolveUserScheduleAndShift($user, $now);

        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $effectiveDate)
            ->first();

        if ($request->type === 'masuk') {
            if ($attendance && in_array($attendance->status, ['sakit', 'cuti', 'dinas'])) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Status hari ini ' . ucfirst($attendance->status) . ', presensi tidak diwajibkan.',
                ], 422);
            }

            if (!$shift) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Belum ada jadwal, segera hubungi atasan',
                ], 422);
            }

            if ($shift->is_off) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Hari ini jadwal Anda Libur.',
                ], 422);
            }

            if ($attendance && $attendance->checked_in_at) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anda sudah memiliki presensi masuk hari ini.',
                ], 422);
            }

            [$manualStatus, $manualLateMinutes] = $this->resolveCheckInStatus($shift, $now, $effectiveDate);

            if (!$attendance) {
                $attendance = Attendance::create([
                    'user_id' => $user->id,
                    'date' => $effectiveDate,
                    'shift_id' => $shift->id,
                    'schedule_id' => $schedule?->id,
                    'status' => $manualStatus,
                    'checked_in_at' => $now,
                    'late_minutes' => $manualLateMinutes,
                    'checkout_status' => 'belum',
                    'is_manual' => true,
                    'manual_reason' => $fullReason,
                ]);
            } else {
                $attendance->update([
                    'shift_id' => $shift->id,
                    'schedule_id' => $schedule?->id,
                    'status' => $manualStatus,
                    'late_minutes' => $manualLateMinutes,
                    'checkout_status' => $attendance->checkout_status === '-' ? 'belum' : $attendance->checkout_status,
                    'is_manual' => true,
                    'manual_reason' => $fullReason,
                    'checked_in_at' => $now,
                ]);
            }
        } else {
            // Presensi pulang manual (wajib sudah presensi masuk hari ini)
            if (!$attendance || !$attendance->checked_in_at) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anda belum melakukan presensi masuk hari ini.',
                ], 422);
            }

            $attendance->update([
                'checked_out_at' => $now,
                'checkout_status' => 'sudah',
                'is_manual' => true,
                'manual_reason' => ($attendance->manual_reason ? $attendance->manual_reason . ' | ' : '') . '[Pulang] ' . $fullReason,
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Pengajuan presensi manual berhasil dicatat. Menunggu verifikasi atasan.',
            'data' => $attendance,
        ], 200);
    }

    /**
     * Riwayat presensi bulanan karyawan (GET /api/presence/history).
     */
    public function history(Request $request): JsonResponse
    {
        $user = $request->user()->load(['division', 'officeLocation']);
        $now = Carbon::now('Asia/Jakarta');
        app(AbsenceSyncService::class)->syncIfDue($now);
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);

        $indonesianMonths = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'
        ];

        // Ambil seluruh presensi user di bulan & tahun yang dipilih
        $attendances = Attendance::where('user_id', $user->id)
            ->whereYear('date', $year)
            ->whereMonth('date', $month)
            ->with(['shift'])
            ->orderBy('date', 'asc')
            ->get();

        // Hitung ringkasan status bulanan
        $monthlyBase = Attendance::where('user_id', $user->id)
            ->whereYear('date', $year)
            ->whereMonth('date', $month);

        $summary = [
            'hadir' => (clone $monthlyBase)->where('status', 'hadir')->count(),
            'terlambat' => (clone $monthlyBase)->where('status', 'telat')->count(),
            'sakit' => (clone $monthlyBase)->where('status', 'sakit')->count(),
            'cuti' => (clone $monthlyBase)->where('status', 'cuti')->count(),
            'dinas' => (clone $monthlyBase)->where('status', 'dinas')->count(),
            'alpha' => (clone $monthlyBase)->where('status', 'alpha')->count(),
        ];

        // Map per hari untuk kalender (key: integer day 1..31)
        $daysMap = [];
        foreach ($attendances as $att) {
            $dateCarbon = Carbon::parse($att->date);
            $dayNum = (int) $dateCarbon->day;
            
            $checkinPhotoUrl = $att->checkin_photo_path ? asset('storage/' . $att->checkin_photo_path) : null;
            $checkoutPhotoUrl = $att->checkout_photo_path ? asset('storage/' . $att->checkout_photo_path) : null;

            $daysMap[$dayNum] = [
                'id' => $att->id,
                'date' => $dateCarbon->toDateString(),
                'day' => $dayNum,
                'status' => $att->status,
                'shift_name' => $att->shift?->name ?? '-',
                'checked_in_at' => $att->checked_in_at ? Carbon::parse($att->checked_in_at)->toIso8601String() : null,
                'checked_out_at' => $att->checked_out_at ? Carbon::parse($att->checked_out_at)->toIso8601String() : null,
                'checkout_status' => $att->checkout_status,
                'late_minutes' => $att->late_minutes ?? 0,
                'office_name' => $user->officeLocation?->name,
                'distance_m' => $att->checkin_distance_m,
                'accuracy_m' => $att->checkin_accuracy_m,
                'latitude' => $att->checkin_latitude,
                'longitude' => $att->checkin_longitude,
                'checkin_photo_url' => $checkinPhotoUrl,
                'checkout_photo_url' => $checkoutPhotoUrl,
                'is_manual' => (bool) $att->is_manual,
                'manual_reason' => $att->manual_reason,
            ];
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'period' => [
                    'month' => $month,
                    'year' => $year,
                    'month_name' => $indonesianMonths[$month] ?? 'Bulan ' . $month,
                    'total_days' => Carbon::createFromDate($year, $month, 1)->daysInMonth,
                ],
                'summary' => $summary,
                'attendances' => $attendances,
                'days_map' => $daysMap,
            ],
        ], 200);
    }

    /**
     * Daftar jadwal pribadi user untuk portal presensi (GET /api/presence/schedules?month=YYYY-MM).
     */
    public function mySchedules(Request $request): JsonResponse
    {
        $user = $request->user();
        $monthStr = $request->filled('month') ? $request->month : Carbon::now('Asia/Jakarta')->format('Y-m');
        $monthCarbon = Carbon::parse($monthStr, 'Asia/Jakarta');
        $startDate = $monthCarbon->copy()->startOfMonth()->toDateString();
        $endDate = $monthCarbon->copy()->endOfMonth()->toDateString();

        $globalTolerance = max(0, (int) Setting::get('late_tolerance_min', 15));
        $schedules = Schedule::with('shift:id,name,is_off,start_time,end_time,late_tolerance_min')
            ->where('user_id', $user->id)
            ->whereBetween('date', [$startDate, $endDate])
            ->orderBy('date')
            ->get()
            ->each(function ($s) use ($globalTolerance) {
                if ($s->shift) {
                    $s->shift->late_tolerance_min = $s->shift->is_off ? 0 : $globalTolerance;
                }
            });

        $holidays = Holiday::whereBetween('date', [$startDate, $endDate])
            ->orderBy('date')
            ->get(['id', 'date', 'name'])
            ->map(fn ($h) => [
                'id' => $h->id,
                'date' => Carbon::parse($h->date)->toDateString(),
                'name' => $h->name,
            ])
            ->values();

        $leaves = LeaveRequest::where('user_id', $user->id)
            ->where('status', 'disetujui')
            ->whereDate('start_date', '<=', $endDate)
            ->whereDate('end_date', '>=', $startDate)
            ->get(['id', 'type', 'leave_type_name', 'start_date', 'end_date'])
            ->map(fn ($lv) => [
                'id' => $lv->id,
                'type' => $lv->type,
                'leave_type_name' => $lv->leave_type_name,
                'start_date' => Carbon::parse($lv->start_date)->toDateString(),
                'end_date' => Carbon::parse($lv->end_date)->toDateString(),
            ])
            ->values();

        return response()->json([
            'status' => 'success',
            'data' => [
                'month' => $monthCarbon->format('Y-m'),
                'schedules' => $schedules,
                'holidays' => $holidays,
                'leaves' => $leaves,
            ],
        ]);
    }
}
