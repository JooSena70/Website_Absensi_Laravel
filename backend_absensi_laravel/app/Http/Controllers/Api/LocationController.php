<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Location\LocationRequest;
use App\Models\OfficeLocation;
use Illuminate\Http\JsonResponse;

class LocationController extends Controller
{
    public function index(): JsonResponse
    {
        $locations = OfficeLocation::latest()->get();

        return response()->json(['data' => $locations]);
    }

    public function store(LocationRequest $request): JsonResponse
    {
        $location = OfficeLocation::create($request->validated());

        return response()->json([
            'message' => 'Lokasi kantor berhasil ditambahkan.',
            'data' => $location,
        ], 201);
    }

    public function show(OfficeLocation $location): JsonResponse
    {
        return response()->json(['data' => $location]);
    }

    public function update(LocationRequest $request, OfficeLocation $location): JsonResponse
    {
        $location->update($request->validated());

        return response()->json([
            'message' => 'Lokasi kantor berhasil diperbarui.',
            'data' => $location,
        ]);
    }

    public function destroy(OfficeLocation $location): JsonResponse
    {
        if ($location->attendances()->exists()) {
            return response()->json([
                'message' => 'Lokasi kantor tidak dapat dihapus karena sudah memiliki riwayat absensi. Silakan nonaktifkan lokasi.',
            ], 422);
        }

        $location->delete();

        return response()->json(['message' => 'Lokasi kantor berhasil dihapus.']);
    }
}
