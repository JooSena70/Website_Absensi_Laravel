<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\OfficeLocation;
use App\Models\Shift;
use App\Services\LeaveQuotaService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeePresenceController extends Controller
{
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
        $user = app(LeaveQuotaService::class)->syncAnniversaryReset(
            $request->user()->load(['division', 'officeLocation', 'supervisor']),
            Carbon::now('Asia/Jakarta')
        );
        $now = Carbon::now('Asia/Jakarta');
        $todayDate = $now->toDateString();

        $serviceMonths = $user->join_date ? (int) Carbon::parse($user->join_date)->diffInMonths($now) : 0;
        $eligibleForLeave = (bool) $user->is_active && $serviceMonths >= 12;
        $eligibleForCutiBesar = (bool) $user->is_active && $user->join_date && Carbon::parse($user->join_date)->addYearsNoOverflow(5)->lte($now);
        $remainingQuota = $eligibleForLeave ? max(0, (int) ($user->annual_leave_balance ?? 0)) : 0;
        $totalQuota = $eligibleForLeave ? max(12, $remainingQuota) : 0;
        $usedQuota = $eligibleForLeave ? max(0, $totalQuota - $remainingQuota) : 0;

        // Resolusi Shift (Shift divisi karyawan -> Shift aktif pertama)
        $shift = null;
        if ($user->division_id) {
            $shift = Shift::where('division_id', $user->division_id)
                ->where('is_active', true)
                ->first();
        }

        if (!$shift) {
            $shift = Shift::where('is_active', true)->first();
        }

        // Status Kehadiran Hari Ini
        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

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

        // Aktivitas Terakhir
        $recentActivities = Attendance::where('user_id', $user->id)
            ->whereDate('date', '<=', $todayDate)
            ->orderByDesc('date')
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
                        'eligible_cuti_besar' => $eligibleForCutiBesar,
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
                    'office_location' => $user->officeLocation ? [
                        'id' => $user->officeLocation->id,
                        'name' => $user->officeLocation->name,
                        'latitude' => $user->officeLocation->latitude,
                        'longitude' => $user->officeLocation->longitude,
                        'radius_m' => $user->officeLocation->radius_m,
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
                    'start_time' => $shift->start_time,
                    'end_time' => $shift->end_time,
                    'late_tolerance_min' => $shift->late_tolerance_min,
                ] : null,
                'attendance' => $attendance,
                'monthly_summary' => $monthlySummary,
                'recent_activities' => $recentActivities,
                'recent_leaves' => $recentLeaves,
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
        $now = Carbon::now('Asia/Jakarta');
        $todayDate = $now->toDateString();

        // Cek apakah sudah absen hari ini
        $existing = Attendance::where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

        if ($existing && $existing->checked_in_at) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah melakukan presensi masuk hari ini.',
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

        // Resolusi Shift & Keterlambatan
        $shift = null;
        if ($user->division_id) {
            $shift = Shift::where('division_id', $user->division_id)->where('is_active', true)->first();
        }
        if (!$shift) {
            $shift = Shift::where('is_active', true)->first();
        }

        $status = 'hadir';
        $lateMinutes = 0;
        if ($shift) {
            $shiftStart = Carbon::parse($todayDate . ' ' . $shift->start_time, 'Asia/Jakarta');
            $lateTolerance = $shift->late_tolerance_min ?? 15;
            $cutoff = $shiftStart->copy()->addMinutes($lateTolerance);

            if ($now->gt($cutoff)) {
                $status = 'telat';
                $lateMinutes = (int) $now->diffInMinutes($shiftStart);
            }
        }

        // Simpan File Swafoto
        $photoPath = $request->file('photo')->store('attendance-photos/' . $now->format('Y/m'), 'public');

        $attendance = Attendance::create([
            'user_id' => $user->id,
            'date' => $todayDate,
            'shift_id' => $shift?->id,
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
        $now = Carbon::now('Asia/Jakarta');
        $todayDate = $now->toDateString();

        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

        if (!$attendance || !$attendance->checked_in_at) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda belum melakukan presensi masuk hari ini.',
            ], 422);
        }

        if ($attendance->checkout_status === 'sudah') {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah melakukan presensi pulang hari ini.',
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

        $shift = null;
        if ($user->division_id) {
            $shift = Shift::where('division_id', $user->division_id)->where('is_active', true)->first();
        }
        if (!$shift) {
            $shift = Shift::where('is_active', true)->first();
        }

        $attendance = Attendance::where('user_id', $user->id)
            ->whereDate('date', $todayDate)
            ->first();

        if ($request->type === 'masuk') {
            if ($attendance && $attendance->checked_in_at) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anda sudah memiliki presensi masuk hari ini.',
                ], 422);
            }

            if (!$attendance) {
                $attendance = Attendance::create([
                    'user_id' => $user->id,
                    'date' => $todayDate,
                    'shift_id' => $shift?->id,
                    'status' => 'hadir',
                    'checked_in_at' => $now,
                    'late_minutes' => 0,
                    'checkout_status' => 'belum',
                    'is_manual' => true,
                    'manual_reason' => $fullReason,
                ]);
            } else {
                $attendance->update([
                    'is_manual' => true,
                    'manual_reason' => $fullReason,
                    'checked_in_at' => $now,
                ]);
            }
        } else {
            // Presensi pulang manual
            if (!$attendance) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anda belum memiliki presensi masuk hari ini.',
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
                'shift_name' => $att->shift?->name ?? 'Shift Reguler (08:00 - 17:00)',
                'checked_in_at' => $att->checked_in_at ? Carbon::parse($att->checked_in_at)->toIso8601String() : null,
                'checked_out_at' => $att->checked_out_at ? Carbon::parse($att->checked_out_at)->toIso8601String() : null,
                'checkout_status' => $att->checkout_status,
                'late_minutes' => $att->late_minutes ?? 0,
                'office_name' => $user->officeLocation?->name ?? 'Kantor Pusat Jakarta',
                'distance_m' => $att->checkin_distance_m ?? 38,
                'accuracy_m' => $att->checkin_accuracy_m ?? 6,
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
}
