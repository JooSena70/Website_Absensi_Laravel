<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Shift\ShiftRequest;
use App\Models\Shift;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenApi\Annotations as OA;

class ShiftController extends Controller
{
    /**
     * @OA\Get(
     *     path="/api/shifts",
     *     summary="Daftar shift kerja per divisi",
     *     tags={"Master Data - Shift"},
     *     security={{"sanctum":{}}},
     *     @OA\Response(response=200, description="Daftar shift kerja")
     * )
     */
    public function index(): JsonResponse
    {
        $shifts = Shift::with('division:id,name,code')->orderBy('division_id')->get();

        return response()->json(['data' => $shifts]);
    }

    /**
     * @OA\Post(
     *     path="/api/shifts",
     *     summary="Tambah shift kerja baru",
     *     tags={"Master Data - Shift"},
     *     security={{"sanctum":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"division_id","name","start_time","end_time"},
     *             @OA\Property(property="division_id", type="integer", example=1),
     *             @OA\Property(property="name", type="string", example="Shift Pagi"),
     *             @OA\Property(property="start_time", type="string", example="08:00"),
     *             @OA\Property(property="end_time", type="string", example="16:00"),
     *             @OA\Property(property="late_tolerance_min", type="integer", example=15),
     *             @OA\Property(property="work_days", type="string", example="Senin - Jumat"),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=201, description="Shift berhasil dibuat")
     * )
     */
    public function store(ShiftRequest $request): JsonResponse
    {
        $shift = Shift::create($request->validated())->load('division:id,name,code');
        ActivityLogger::log($request->user(), 'Menambah', 'Shift', "{$shift->name} ({$shift->division?->name})");

        return response()->json([
            'message' => 'Shift berhasil dibuat.',
            'data' => $shift,
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/shifts/{shift}",
     *     summary="Detail satu shift kerja",
     *     tags={"Master Data - Shift"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="shift", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail shift")
     * )
     */
    public function show(Shift $shift): JsonResponse
    {
        return response()->json(['data' => $shift->load('division:id,name,code')]);
    }

    /**
     * @OA\Put(
     *     path="/api/shifts/{shift}",
     *     summary="Perbarui data shift kerja",
     *     tags={"Master Data - Shift"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="shift", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             @OA\Property(property="name", type="string", example="Shift Pagi"),
     *             @OA\Property(property="start_time", type="string", example="08:00"),
     *             @OA\Property(property="end_time", type="string", example="16:00"),
     *             @OA\Property(property="late_tolerance_min", type="integer", example=15),
     *             @OA\Property(property="work_days", type="string", example="Senin - Jumat"),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=200, description="Shift berhasil diperbarui")
     * )
     */
    public function update(ShiftRequest $request, Shift $shift): JsonResponse
    {
        $shift->update($request->validated());
        $shift->load('division:id,name,code');
        ActivityLogger::log($request->user(), 'Mengubah', 'Shift', "{$shift->name} ({$shift->division?->name})");

        return response()->json([
            'message' => 'Shift berhasil diperbarui.',
            'data' => $shift,
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/shifts/{shift}",
     *     summary="Hapus shift kerja",
     *     tags={"Master Data - Shift"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="shift", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Shift berhasil dihapus"),
     *     @OA\Response(response=422, description="Shift tidak dapat dihapus")
     * )
     */
    public function destroy(Request $request, Shift $shift): JsonResponse
    {
        if ($shift->attendances()->exists()) {
            return response()->json([
                'message' => 'Shift tidak dapat dihapus karena sudah memiliki riwayat absensi. Silakan nonaktifkan shift.',
            ], 422);
        }

        $label = $shift->name;
        $shift->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Shift', $label);

        return response()->json(['message' => 'Shift berhasil dihapus.']);
    }
}
