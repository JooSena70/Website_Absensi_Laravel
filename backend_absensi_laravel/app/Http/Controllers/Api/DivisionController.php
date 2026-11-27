<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Division\DivisionRequest;
use App\Models\Division;
use App\Models\Shift;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenApi\Annotations as OA;

class DivisionController extends Controller
{
    /**
     * @OA\Get(
     *     path="/api/divisions",
     *     summary="Daftar seluruh divisi perusahaan",
     *     tags={"Master Data - Divisi"},
     *     security={{"sanctum":{}}},
     *     @OA\Response(
     *         response=200,
     *         description="Daftar divisi berhasil diambil"
     *     )
     * )
     */
    public function index(): JsonResponse
    {
        $divisions = Division::with(['leader:id,name'])->withCount('users')->orderBy('code')->get();

        return response()->json(['data' => $divisions]);
    }

    /**
     * @OA\Post(
     *     path="/api/divisions",
     *     summary="Tambah divisi baru",
     *     tags={"Master Data - Divisi"},
     *     security={{"sanctum":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"code","name"},
     *             @OA\Property(property="code", type="string", example="04"),
     *             @OA\Property(property="name", type="string", example="Kepegawaian & Umum"),
     *             @OA\Property(property="leader_id", type="integer", nullable=true, example=3),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=201, description="Divisi berhasil dibuat")
     * )
     */
    public function store(DivisionRequest $request): JsonResponse
    {
        $data = $request->validated();
        if (!isset($data['is_active'])) {
            $data['is_active'] = true;
        }

        $division = Division::create($data);

        // Otomatis buat pengaturan shift kerja default untuk divisi ini (PRD 9.3)
        Shift::firstOrCreate(
            ['division_id' => $division->id],
            [
                'name' => 'Shift Pagi',
                'start_time' => '08:00',
                'end_time' => '16:00',
                'late_tolerance_min' => 15,
                'work_days' => 'Senin - Jumat',
                'is_active' => true,
            ]
        );

        ActivityLogger::log($request->user(), 'Menambah', 'Divisi', "{$division->name} ({$division->code})");

        return response()->json([
            'message' => 'Divisi berhasil dibuat.',
            'data' => $division->load(['leader:id,name']),
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/divisions/{division}",
     *     summary="Detail satu divisi",
     *     tags={"Master Data - Divisi"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="division", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail divisi")
     * )
     */
    public function show(Division $division): JsonResponse
    {
        return response()->json([
            'data' => $division->load(['leader:id,name', 'shifts'])->loadCount('users')
        ]);
    }

    /**
     * @OA\Put(
     *     path="/api/divisions/{division}",
     *     summary="Perbarui data divisi",
     *     tags={"Master Data - Divisi"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="division", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             @OA\Property(property="code", type="string", example="04"),
     *             @OA\Property(property="name", type="string", example="Kepegawaian & Umum"),
     *             @OA\Property(property="leader_id", type="integer", nullable=true, example=3),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=200, description="Divisi berhasil diperbarui")
     * )
     */
    public function update(DivisionRequest $request, Division $division): JsonResponse
    {
        $data = $request->validated();
        unset($data['code']); // Kode divisi permanen karena digunakan untuk pembentukan NIK

        $division->update($data);
        ActivityLogger::log($request->user(), 'Mengubah', 'Divisi', "{$division->name} ({$division->code})");

        return response()->json([
            'message' => 'Divisi berhasil diperbarui.',
            'data' => $division->load(['leader:id,name']),
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/divisions/{division}",
     *     summary="Hapus divisi",
     *     tags={"Master Data - Divisi"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="division", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Divisi berhasil dihapus"),
     *     @OA\Response(response=422, description="Divisi tidak dapat dihapus karena masih memiliki user")
     * )
     */
    public function destroy(Request $request, Division $division): JsonResponse
    {
        if ($division->users()->exists()) {
            return response()->json([
                'message' => 'Divisi tidak dapat dihapus karena masih memiliki user. Silakan nonaktifkan divisi.',
            ], 422);
        }

        $name = "{$division->name} ({$division->code})";
        // Hapus shift terkait sebelum menghapus divisi
        $division->shifts()->delete();
        $division->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Divisi', $name);

        return response()->json(['message' => 'Divisi berhasil dihapus.']);
    }
}
