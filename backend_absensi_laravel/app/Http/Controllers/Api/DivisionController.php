<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Division\DivisionRequest;
use App\Models\Division;
use Illuminate\Http\JsonResponse;

class DivisionController extends Controller
{
    public function index(): JsonResponse
    {
        $divisions = Division::withCount('users')->orderBy('code')->get();

        return response()->json(['data' => $divisions]);
    }

    public function store(DivisionRequest $request): JsonResponse
    {
        $division = Division::create($request->validated());

        return response()->json([
            'message' => 'Divisi berhasil dibuat.',
            'data' => $division,
        ], 201);
    }

    public function show(Division $division): JsonResponse
    {
        return response()->json(['data' => $division->loadCount('users')]);
    }

    public function update(DivisionRequest $request, Division $division): JsonResponse
    {
        $division->update($request->validated());

        return response()->json([
            'message' => 'Divisi berhasil diperbarui.',
            'data' => $division,
        ]);
    }

    public function destroy(Division $division): JsonResponse
    {
        if ($division->users()->exists()) {
            return response()->json([
                'message' => 'Divisi tidak dapat dihapus karena masih memiliki user. Silakan nonaktifkan divisi.',
            ], 422);
        }

        $division->delete();

        return response()->json(['message' => 'Divisi berhasil dihapus.']);
    }
}
