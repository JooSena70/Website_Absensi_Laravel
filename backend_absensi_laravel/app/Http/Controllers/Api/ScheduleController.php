<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Schedule\BulkScheduleRequest;
use App\Http\Requests\Schedule\StoreScheduleRequest;
use App\Models\Schedule;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ScheduleController extends Controller
{
    /**
     * Daftar jadwal dengan filter bulan, user, tanggal, atau divisi.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Schedule::with([
            'user:id,employee_id,name,division_id,role',
            'user.division:id,code,name',
            'shift',
            'attendance:id,schedule_id,status,checked_in_at',
        ]);

        // Filter berdasarkan bulan (format YYYY-MM)
        if ($request->filled('month')) {
            $month = Carbon::parse($request->month);
            $query->whereYear('date', $month->year)
                  ->whereMonth('date', $month->month);
        }

        // Filter berdasarkan tanggal spesifik (YYYY-MM-DD)
        if ($request->filled('date')) {
            $query->whereDate('date', $request->date);
        }

        // Filter berdasarkan user
        if ($request->filled('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        // Filter berdasarkan divisi
        if ($request->filled('division_id')) {
            $query->whereHas('user', function ($q) use ($request) {
                $q->where('division_id', $request->division_id);
            });
        }

        $schedules = $query->orderBy('date')->orderBy('user_id')->get();

        return response()->json(['data' => $schedules]);
    }

    /**
     * Buat atau perbarui jadwal untuk satu user pada satu tanggal.
     */
    public function store(StoreScheduleRequest $request): JsonResponse
    {
        $existing = Schedule::where('user_id', $request->user_id)
            ->where('date', $request->date)
            ->first();

        // Larangan mengubah jadwal jika sudah ada data absensi (PRD 5.6)
        if ($existing && $existing->attendance()->exists()) {
            return response()->json([
                'message' => 'Jadwal tidak dapat diubah karena sudah memiliki data absensi.',
            ], 422);
        }

        $schedule = Schedule::updateOrCreate(
            [
                'user_id' => $request->user_id,
                'date' => $request->date,
            ],
            [
                'shift_id' => $request->shift_id,
            ]
        );

        return response()->json([
            'message' => 'Jadwal shift berhasil disimpan.',
            'data' => $schedule->load(['user:id,employee_id,name', 'shift']),
        ], 201);
    }

    /**
     * Bulk Assign jadwal shift (banyak user × rentang tanggal).
     */
    public function bulk(BulkScheduleRequest $request): JsonResponse
    {
        $userIds = $request->user_ids;
        $shiftId = $request->shift_id;
        $startDate = Carbon::parse($request->start_date);
        $endDate = Carbon::parse($request->end_date);
        $weekdaysOnly = $request->boolean('weekdays_only', false);

        $period = CarbonPeriod::create($startDate, $endDate);

        $assignedCount = 0;
        $skippedCount = 0;

        DB::transaction(function () use ($period, $userIds, $shiftId, $weekdaysOnly, &$assignedCount, &$skippedCount) {
            foreach ($period as $date) {
                // Lewati hari Sabtu & Minggu jika weekdays_only diaktifkan
                if ($weekdaysOnly && $date->isWeekend()) {
                    continue;
                }

                $dateString = $date->toDateString();

                foreach ($userIds as $userId) {
                    $existing = Schedule::where('user_id', $userId)
                        ->where('date', $dateString)
                        ->first();

                    // Jangan timpa jika sudah ada absensi untuk tanggal tersebut
                    if ($existing && $existing->attendance()->exists()) {
                        $skippedCount++;
                        continue;
                    }

                    Schedule::updateOrCreate(
                        [
                            'user_id' => $userId,
                            'date' => $dateString,
                        ],
                        [
                            'shift_id' => $shiftId,
                        ]
                    );

                    $assignedCount++;
                }
            }
        });

        return response()->json([
            'message' => "Bulk assign selesai. {$assignedCount} jadwal berhasil ditetapkan.",
            'assigned_count' => $assignedCount,
            'skipped_count' => $skippedCount,
        ]);
    }

    /**
     * Hapus jadwal (hanya jika belum ada data absensi).
     */
    public function destroy(Schedule $schedule): JsonResponse
    {
        // Larangan menghapus jadwal jika sudah ada data absensi (PRD 5.6)
        if ($schedule->attendance()->exists()) {
            return response()->json([
                'message' => 'Jadwal tidak dapat dihapus karena sudah memiliki data absensi.',
            ], 422);
        }

        $schedule->delete();

        return response()->json([
            'message' => 'Jadwal berhasil dihapus.',
        ]);
    }
}
