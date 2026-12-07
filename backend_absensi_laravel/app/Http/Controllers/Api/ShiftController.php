<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Shift\ShiftRequest;
use App\Models\Shift;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShiftController extends Controller
{
    public function index(): JsonResponse
    {
        $shifts = Shift::orderBy('is_off')
            ->orderBy('start_time')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $shifts]);
    }

    public function store(ShiftRequest $request): JsonResponse
    {
        $data = $this->normalizePayload($request->validated());
        $shift = Shift::create($data);
        ActivityLogger::log($request->user(), 'Menambah', 'Shift', $shift->name);

        return response()->json([
            'message' => 'Shift berhasil dibuat.',
            'data' => $shift,
        ], 201);
    }

    public function show(Shift $shift): JsonResponse
    {
        return response()->json(['data' => $shift]);
    }

    public function update(ShiftRequest $request, Shift $shift): JsonResponse
    {
        $data = $this->normalizePayload($request->validated(), $shift);
        $shift->update($data);
        ActivityLogger::log($request->user(), 'Mengubah', 'Shift', $shift->name);

        return response()->json([
            'message' => 'Shift berhasil diperbarui.',
            'data' => $shift,
        ]);
    }

    public function destroy(Request $request, Shift $shift): JsonResponse
    {
        if ($shift->schedules()->exists() || $shift->attendances()->exists()) {
            return response()->json([
                'message' => 'Shift tidak dapat dihapus karena masih digunakan pada jadwal atau riwayat absensi. Silakan nonaktifkan shift.',
            ], 422);
        }

        $label = $shift->name;
        $shift->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Shift', $label);

        return response()->json(['message' => 'Shift berhasil dihapus.']);
    }

    private function normalizePayload(array $data, ?Shift $existing = null): array
    {
        $isOff = array_key_exists('is_off', $data)
            ? (bool) $data['is_off']
            : (bool) ($existing?->is_off ?? false);

        $data['is_off'] = $isOff;
        if ($isOff) {
            $data['start_time'] = null;
            $data['end_time'] = null;
            $data['late_tolerance_min'] = 0;
        } elseif (!array_key_exists('late_tolerance_min', $data) || $data['late_tolerance_min'] === null) {
            $data['late_tolerance_min'] = $existing?->late_tolerance_min ?? 15;
        }

        return $data;
    }
}
