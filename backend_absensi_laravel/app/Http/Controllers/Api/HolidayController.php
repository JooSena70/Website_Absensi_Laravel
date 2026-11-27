<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Holiday\HolidayRequest;
use App\Models\Holiday;
use App\Services\ActivityLogger;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenApi\Annotations as OA;

/**
 * @OA\Tag(
 *     name="Hari Libur",
 *     description="Manajemen Master Data Hari Libur Nasional & Cuti Bersama"
 * )
 */
class HolidayController extends Controller
{
    /**
     * @OA\Get(
     *     path="/api/holidays",
     *     tags={"Hari Libur"},
     *     summary="Daftar hari libur",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="year", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Parameter(name="month", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Daftar hari libur berhasil diambil.")
     * )
     */
    public function index(Request $request): JsonResponse
    {
        $query = Holiday::query();

        if ($request->filled('year')) {
            $query->whereYear('date', $request->year);
        }

        if ($request->filled('month')) {
            $query->whereMonth('date', $request->month);
        }

        $holidays = $query->orderBy('date')->get();

        return response()->json(['data' => $holidays]);
    }

    /**
     * @OA\Post(
     *     path="/api/holidays",
     *     tags={"Hari Libur"},
     *     summary="Tambah hari libur baru",
     *     security={{"bearerAuth":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"date", "description"},
     *             @OA\Property(property="date", type="string", format="date", example="2026-12-25"),
     *             @OA\Property(property="description", type="string", example="Hari Raya Natal")
     *         )
     *     ),
     *     @OA\Response(response=201, description="Hari libur berhasil ditambahkan."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function store(HolidayRequest $request): JsonResponse
    {
        $holiday = Holiday::create($request->validated());
        $dateStr = Carbon::parse($holiday->date)->format('Y-m-d');
        ActivityLogger::log($request->user(), 'Menambah', 'Hari Libur', "{$holiday->name} ({$dateStr})");

        return response()->json([
            'message' => 'Hari libur berhasil ditambahkan.',
            'data' => $holiday,
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/holidays/{holiday}",
     *     tags={"Hari Libur"},
     *     summary="Detail hari libur",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="holiday", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail hari libur."),
     *     @OA\Response(response=404, description="Tidak ditemukan.")
     * )
     */
    public function show(Holiday $holiday): JsonResponse
    {
        return response()->json(['data' => $holiday]);
    }

    /**
     * @OA\Put(
     *     path="/api/holidays/{holiday}",
     *     tags={"Hari Libur"},
     *     summary="Perbarui hari libur",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="holiday", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"date", "description"},
     *             @OA\Property(property="date", type="string", format="date", example="2026-12-25"),
     *             @OA\Property(property="description", type="string", example="Hari Raya Natal & Tahun Baru")
     *         )
     *     ),
     *     @OA\Response(response=200, description="Hari libur berhasil diperbarui."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function update(HolidayRequest $request, Holiday $holiday): JsonResponse
    {
        $holiday->update($request->validated());
        $dateStr = Carbon::parse($holiday->date)->format('Y-m-d');
        ActivityLogger::log($request->user(), 'Mengubah', 'Hari Libur', "{$holiday->name} ({$dateStr})");

        return response()->json([
            'message' => 'Hari libur berhasil diperbarui.',
            'data' => $holiday,
        ]);
    }

    /**
     * @OA\Delete(
     *     path="/api/holidays/{holiday}",
     *     tags={"Hari Libur"},
     *     summary="Hapus hari libur",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="holiday", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Hari libur berhasil dihapus.")
     * )
     */
    public function destroy(Request $request, Holiday $holiday): JsonResponse
    {
        $desc = $holiday->name;
        $dateStr = Carbon::parse($holiday->date)->format('Y-m-d');
        $holiday->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Hari Libur', "{$desc} ({$dateStr})");

        return response()->json(['message' => 'Hari libur berhasil dihapus.']);
    }
}
