<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnnouncementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Announcement::with([
            'targetDivision:id,name,code',
            'author:id,name,role',
        ])
            ->where('is_active', true)
            ->orderByRaw('COALESCE(published_at, DATE(created_at)) DESC')
            ->orderByDesc('id');

        if (!in_array($user->role, ['super_admin', 'admin'])) {
            $query->where(function ($q) use ($user) {
                $q->whereNull('target_division_id');
                if ($user->division_id) {
                    $q->orWhere('target_division_id', $user->division_id);
                }
            });
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'content' => ['required', 'string'],
            'target_division_id' => ['nullable', 'exists:divisions,id'],
            'published_at' => ['nullable', 'date'],
        ], [
            'title.required' => 'Judul pengumuman wajib diisi.',
            'content.required' => 'Isi pengumuman wajib diisi.',
            'target_division_id.exists' => 'Divisi penerima tidak ditemukan.',
            'published_at.date' => 'Tanggal terbit tidak valid.',
        ]);

        $announcement = Announcement::create([
            'title' => $validated['title'],
            'content' => $validated['content'],
            'target_division_id' => $validated['target_division_id'] ?? null,
            'author_id' => $request->user()->id,
            'is_active' => true,
            'published_at' => $validated['published_at'] ?? now('Asia/Jakarta')->toDateString(),
        ]);

        $announcement->load(['targetDivision:id,name,code', 'author:id,name,role']);
        ActivityLogger::log($request->user(), 'Menambah', 'Pengumuman', $announcement->title);

        return response()->json([
            'status' => 'success',
            'message' => 'Pengumuman berhasil diterbitkan.',
            'data' => $announcement,
        ], 201);
    }

    public function destroy(Request $request, Announcement $announcement): JsonResponse
    {
        $title = $announcement->title;
        $announcement->delete();
        ActivityLogger::log($request->user(), 'Menghapus', 'Pengumuman', $title);

        return response()->json([
            'status' => 'success',
            'message' => 'Pengumuman berhasil dihapus.',
        ]);
    }
}
