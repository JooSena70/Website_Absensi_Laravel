<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Location\LocationRequest;
use App\Models\OfficeLocation;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenApi\Annotations as OA;

class LocationController extends Controller
{
    /**
     * @OA\Get(
     *     path="/api/locations",
     *     summary="Daftar lokasi kantor presensi",
     *     tags={"Master Data - Kantor"},
     *     security={{"sanctum":{}}},
     *     @OA\Response(response=200, description="Daftar lokasi kantor")
     * )
     */
    public function index(): JsonResponse
    {
        $locations = OfficeLocation::withCount('users')->orderBy('name')->get();

        return response()->json(['data' => $locations]);
    }

    /**
     * @OA\Post(
     *     path="/api/locations",
     *     summary="Tambah lokasi kantor baru",
     *     tags={"Master Data - Kantor"},
     *     security={{"sanctum":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"name","address","latitude","longitude","radius_m"},
     *             @OA\Property(property="name", type="string", example="Kantor Cabang Bandung"),
     *             @OA\Property(property="address", type="string", example="Jl. Sumbawa No.22, Bandung"),
     *             @OA\Property(property="latitude", type="number", format="float", example=-6.910372),
     *             @OA\Property(property="longitude", type="number", format="float", example=107.615727),
     *             @OA\Property(property="radius_m", type="integer", example=150),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=201, description="Lokasi kantor berhasil ditambahkan")
     * )
     */
    public function store(LocationRequest $request): JsonResponse
    {
        $data = $request->validated();
        if (!isset($data['is_active'])) {
            $data['is_active'] = true;
        }

        $location = OfficeLocation::create($data);
        ActivityLogger::log($request->user(), 'Menambah', 'Kantor', $location->name);

        return response()->json([
            'message' => 'Lokasi kantor berhasil ditambahkan.',
            'data' => $location,
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/locations/{location}",
     *     summary="Detail satu lokasi kantor",
     *     tags={"Master Data - Kantor"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="location", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail lokasi kantor")
     * )
     */
    public function show(OfficeLocation $location): JsonResponse
    {
        return response()->json(['data' => $location->loadCount('users')]);
    }

    /**
     * @OA\Put(
     *     path="/api/locations/{location}",
     *     summary="Perbarui data lokasi kantor",
     *     tags={"Master Data - Kantor"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="location", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             @OA\Property(property="name", type="string", example="Kantor Cabang Bandung"),
     *             @OA\Property(property="address", type="string", example="Jl. Sumbawa No.22, Bandung"),
     *             @OA\Property(property="latitude", type="number", format="float", example=-6.910372),
     *             @OA\Property(property="longitude", type="number", format="float", example=107.615727),
     *             @OA\Property(property="radius_m", type="integer", example=150),
     *             @OA\Property(property="is_active", type="boolean", example=true)
     *         )
     *     ),
     *     @OA\Response(response=200, description="Lokasi kantor berhasil diperbarui")
     * )
     */
    public function update(LocationRequest $request, OfficeLocation $location): JsonResponse
    {
        $location->update($request->validated());
        ActivityLogger::log($request->user(), 'Mengubah', 'Kantor', $location->name);

        return response()->json([
            'message' => 'Lokasi kantor berhasil diperbarui.',
            'data' => $location,
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/locations/{location}",
     *     summary="Hapus lokasi kantor",
     *     tags={"Master Data - Kantor"},
     *     security={{"sanctum":{}}},
     *     @OA\Parameter(name="location", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Lokasi kantor berhasil dihapus"),
     *     @OA\Response(response=422, description="Lokasi kantor tidak dapat dihapus karena masih digunakan")
     * )
     */
    public function destroy(Request $request, OfficeLocation $location): JsonResponse
    {
        if ($location->attendances()->exists()) {
            return response()->json([
                'message' => 'Lokasi kantor tidak dapat dihapus karena sudah memiliki riwayat absensi. Silakan nonaktifkan lokasi.',
            ], 422);
        }

        if ($location->users()->exists()) {
            return response()->json([
                'message' => 'Lokasi kantor tidak dapat dihapus karena masih menjadi penugasan karyawan. Silakan pindahkan penugasan karyawan terlebih dahulu.',
            ], 422);
        }

        $name = $location->name;
        $location->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Kantor', $name);

        return response()->json(['message' => 'Lokasi kantor berhasil dihapus.']);
    }
}
