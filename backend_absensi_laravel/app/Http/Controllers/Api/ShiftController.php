<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Shift\ShiftRequest;
use App\Models\Shift;
use Illuminate\Http\JsonResponse;

class ShiftController extends Controller
{
    public function index(): JsonResponse
    {
        $shifts = Shift::orderBy('start_time')->get();

        return response()->json(['data' => $shifts]);
    }

    public function store(ShiftRequest $request): JsonResponse
    {
        $shift = Shift::create($request->validated());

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
        $shift->update($request->validated());

        return response()->json([
            'message' => 'Shift berhasil diperbarui.',
            'data' => $shift,
        ]);
    }

    public function destroy(Shift $shift): JsonResponse
    {
        // Sesuai PRD 5.5: Shift yang sudah dipakai di jadwal tidak boleh dihapus
        if ($shift->schedules()->exists()) {
            return response()->json([
                'message' => 'Shift tidak dapat dihapus karena sudah dipakai dalam jadwal. Silakan nonaktifkan shift.',
            ], 422);
        }

        $shift->delete();

        return response()->json(['message' => 'Shift berhasil dihapus.']);
    }
}
