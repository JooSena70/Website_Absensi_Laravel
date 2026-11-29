<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\LeaveQuotaService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use OpenApi\Annotations as OA;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @OA\Tag(
 *     name="Pengajuan Perizinan",
 *     description="Modul Pengajuan Izin Sakit, Izin Cuti, dan Izin Dinas serta Alur Approval"
 * )
 */
class LeaveRequestController extends Controller
{
    /**
     * @OA\Get(
     *     path="/api/leave-requests",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Daftar Pengajuan Perizinan dengan Ringkasan Status",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="type", in="query", required=false, @OA\Schema(type="string", enum={"sakit", "cuti", "dinas"})),
     *     @OA\Parameter(name="status", in="query", required=false, @OA\Schema(type="string", enum={"menunggu", "disetujui", "ditolak"})),
     *     @OA\Parameter(name="division_id", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Parameter(name="search", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Parameter(name="per_page", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Daftar pengajuan berhasil diambil.")
     * )
     */
    public function index(Request $request): JsonResponse
    {
        $currentUser = $request->user();
        $baseQuery = LeaveRequest::query();

        // RBAC Scoping
        if ($request->boolean('my_only') || $currentUser->role === 'karyawan') {
            $baseQuery->where('user_id', $currentUser->id);
        } elseif ($currentUser->role === 'atasan') {
            $baseQuery->whereHas('user', function ($q) use ($currentUser) {
                $q->where('division_id', $currentUser->division_id);
            });
        }

        // Filter Tipe (sakit, cuti, dinas)
        if ($request->filled('type')) {
            $baseQuery->where('type', $request->type);
        }

        // Summary counts untuk filter pills di atas tabel
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'menunggu' => (clone $baseQuery)->where('status', 'menunggu')->count(),
            'disetujui' => (clone $baseQuery)->where('status', 'disetujui')->count(),
            'ditolak' => (clone $baseQuery)->where('status', 'ditolak')->count(),
        ];

        // Filter status spesifik
        $query = (clone $baseQuery)->with(['user.division', 'user.officeLocation', 'user.supervisor', 'approver']);

        if ($request->filled('status') && in_array($request->status, ['menunggu', 'disetujui', 'ditolak'])) {
            $query->where('status', $request->status);
        }

        // Filter divisi (hanya admin/super_admin)
        if ($request->filled('division_id') && in_array($currentUser->role, ['admin', 'super_admin'])) {
            $query->whereHas('user', function ($q) use ($request) {
                $q->where('division_id', $request->division_id);
            });
        }

        // Search nama, NIK, atau alasan pengajuan
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->whereHas('user', function ($qu) use ($search) {
                    $qu->where('name', 'like', "%{$search}%")
                       ->orWhere('employee_id', 'like', "%{$search}%");
                })->orWhere('reason', 'like', "%{$search}%");
            });
        }

        $perPage = (int) $request->input('per_page', 10);
        $paginated = $query->orderByDesc('created_at')->paginate($perPage);
        $freshCurrentUser = app(LeaveQuotaService::class)->syncAnniversaryReset($currentUser);

        return response()->json([
            'status' => 'success',
            'data' => $paginated->items(),
            'summary' => $summary,
            'annual_leave_balance' => (int) ($freshCurrentUser->annual_leave_balance ?? 0),
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * @OA\Post(
     *     path="/api/leave-requests",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Mengajukan Izin Sakit, Cuti, atau Dinas",
     *     security={{"bearerAuth":{}}},
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\MediaType(
     *             mediaType="multipart/form-data",
     *             @OA\Schema(
     *                 required={"type", "start_date", "end_date", "reason"},
     *                 @OA\Property(name="user_id", type="integer"),
     *                 @OA\Property(name="type", type="string", enum={"sakit", "cuti", "dinas"}),
     *                 @OA\Property(name="start_date", type="string", format="date"),
     *                 @OA\Property(name="end_date", type="string", format="date"),
     *                 @OA\Property(name="reason", type="string"),
     *                 @OA\Property(name="destination", type="string"),
     *                 @OA\Property(name="attachment", type="string", format="binary")
     *             )
     *         )
     *     ),
     *     @OA\Response(response=201, description="Pengajuan berhasil diajukan."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function store(Request $request): JsonResponse
    {
        $currentUser = $request->user();

        $rules = [
            'type' => 'required|in:sakit,cuti,dinas',
            'leave_type_name' => ['nullable', Rule::in(['Cuti Tahunan', 'Cuti Besar', 'Cuti Melahirkan'])],
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'reason' => 'required|string',
            'attachment' => [
                Rule::requiredIf(fn () => in_array($request->input('type'), ['sakit', 'dinas'])
                    || ($request->input('type') === 'cuti' && $request->input('leave_type_name') === 'Cuti Melahirkan')),
                'nullable',
                'file',
                'mimes:pdf,jpg,jpeg,png',
                'max:5120',
            ],
            'destination' => 'nullable|string|max:255',
        ];

        // Jika diajukan oleh admin/atasan, user_id boleh dipilih (opsional jika pengajuan mandiri)
        if (in_array($currentUser->role, ['admin', 'super_admin', 'atasan'])) {
            $rules['user_id'] = 'nullable|exists:users,id';
        }

        $validated = $request->validate($rules, [
            'attachment.required' => 'Lampiran berkas wajib diunggah untuk izin sakit, dinas, dan cuti melahirkan.',
        ]);

        $targetUserId = in_array($currentUser->role, ['admin', 'super_admin', 'atasan']) && !empty($validated['user_id'])
            ? (int) $validated['user_id']
            : $currentUser->id;

        $targetUser = User::with('division')->findOrFail($targetUserId);

        // Atasan hanya boleh mengajukan untuk divisinya sendiri
        if ($currentUser->role === 'atasan' && $targetUser->division_id !== $currentUser->division_id) {
            return response()->json([
                'message' => 'Anda hanya dapat mengajukan perizinan untuk pegawai di divisi Anda.',
            ], 403);
        }

        if (!$targetUser->is_active) {
            return response()->json([
                'message' => 'Pegawai sudah tidak aktif (berhenti/resign) sehingga tidak dapat mengajukan perizinan.',
            ], 422);
        }

        $startDate = Carbon::parse($validated['start_date'])->startOfDay();
        $endDate = Carbon::parse($validated['end_date'])->startOfDay();
        $totalDays = $startDate->diffInDays($endDate) + 1;
        $leaveTypeName = $validated['type'] === 'cuti'
            ? ($validated['leave_type_name'] ?? 'Cuti Tahunan')
            : null;

        // Validasi Bisnis Cuti (Tahunan, Cuti Besar, Cuti Melahirkan)
        if ($validated['type'] === 'cuti') {
            $targetUser = app(LeaveQuotaService::class)->syncAnniversaryReset($targetUser);
            $joinDate = Carbon::parse($targetUser->join_date)->startOfDay();

            if ($leaveTypeName === 'Cuti Tahunan') {
                if ($joinDate->diffInMonths($startDate) < 12) {
                    return response()->json([
                        'message' => 'Pegawai belum memiliki masa kerja minimal 12 bulan untuk mengajukan cuti tahunan.',
                    ], 422);
                }

                if ($targetUser->annual_leave_balance < $totalDays) {
                    return response()->json([
                        'message' => "Sisa kuota cuti tahunan tidak mencukupi (sisa: {$targetUser->annual_leave_balance} hari, diajukan: {$totalDays} hari).",
                    ], 422);
                }
            } elseif ($leaveTypeName === 'Cuti Besar') {
                if ($joinDate->copy()->addYearsNoOverflow(5)->gt($startDate)) {
                    return response()->json([
                        'message' => 'Pegawai belum memiliki masa kerja minimal 5 tahun terus-menerus untuk mengajukan cuti besar.',
                    ], 422);
                }

                $milestoneYear = intdiv((int) $joinDate->diffInYears($startDate), 5) * 5;
                $cycleStart = $joinDate->copy()->addYearsNoOverflow($milestoneYear)->toDateString();
                $usedCutiBesar = (int) LeaveRequest::where('user_id', $targetUser->id)
                    ->where('type', 'cuti')
                    ->where('leave_type_name', 'Cuti Besar')
                    ->where('status', 'disetujui')
                    ->where('start_date', '>=', $cycleStart)
                    ->sum('total_days');

                if (($usedCutiBesar + $totalDays) > 60) {
                    return response()->json([
                        'message' => "Sisa jatah cuti besar tidak mencukupi (terpakai: {$usedCutiBesar}/60 hari, diajukan: {$totalDays} hari).",
                    ], 422);
                }
            } elseif ($leaveTypeName === 'Cuti Melahirkan') {
                if ($totalDays > 90) {
                    return response()->json([
                        'message' => "Durasi pengajuan cuti melahirkan maksimal 90 hari (diajukan: {$totalDays} hari).",
                    ], 422);
                }
            }
        }

        // Upload attachment untuk sakit, dinas, atau cuti melahirkan
        $attachmentPath = null;
        if (($validated['type'] !== 'cuti' || $leaveTypeName === 'Cuti Melahirkan') && $request->hasFile('attachment')) {
            $attachmentPath = $request->file('attachment')->store('leave_attachments', 'public');
        }

        $leaveRequest = LeaveRequest::create([
            'user_id' => $targetUser->id,
            'type' => $validated['type'],
            'leave_type_name' => $leaveTypeName,
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'total_days' => $totalDays,
            'reason' => $validated['reason'],
            'attachment_path' => $attachmentPath,
            'destination' => $validated['destination'] ?? null,
            'status' => 'menunggu',
        ]);

        // Catat hanya jika diajukan dari Dashboard Admin/Atasan (bukan dari portal presensi mobile)
        if ($request->input('source') !== 'mobile' && in_array($currentUser->role, ['super_admin', 'admin', 'atasan'])) {
            $typeLabel = $leaveTypeName ? strtoupper($validated['type']) . " ({$leaveTypeName})" : strtoupper($validated['type']);
            ActivityLogger::log($currentUser, 'Menambah', 'Pengajuan', "{$typeLabel} - {$targetUser->name} ({$totalDays} hari)");
        }

        return response()->json([
            'message' => 'Pengajuan berhasil diajukan.',
            'data' => $leaveRequest->load(['user.division', 'user.officeLocation']),
        ], 201);
    }

    /**
     * @OA\Get(
     *     path="/api/leave-requests/{leaveRequest}",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Detail Pengajuan Perizinan",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="leaveRequest", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="Detail pengajuan berhasil diambil."),
     *     @OA\Response(response=403, description="Akses ditolak.")
     * )
     */
    public function show(Request $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $currentUser = $request->user();

        // RBAC Scoping
        if ($currentUser->role === 'atasan' && $leaveRequest->user->division_id !== $currentUser->division_id) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        if ($currentUser->role === 'karyawan' && $leaveRequest->user_id !== $currentUser->id) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        $leaveRequest->load(['user.division', 'user.officeLocation', 'user.supervisor', 'approver']);

        return response()->json([
            'status' => 'success',
            'data' => $leaveRequest,
        ]);
    }

    /**
     * @OA\Get(
     *     path="/api/leave-requests/{leaveRequest}/attachment",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Unduh Berkas Lampiran Pengajuan (Surat Dokter / Cuti / SPT)",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="leaveRequest", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="File lampiran berhasil diunduh."),
     *     @OA\Response(response=404, description="Berkas lampiran tidak ditemukan."),
     *     @OA\Response(response=403, description="Akses ditolak.")
     * )
     */
    public function downloadAttachment(Request $request, LeaveRequest $leaveRequest)
    {
        $currentUser = $request->user();

        // RBAC Scoping
        if ($currentUser->role === 'atasan' && $leaveRequest->user->division_id !== $currentUser->division_id) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        if ($currentUser->role === 'karyawan' && $leaveRequest->user_id !== $currentUser->id) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        if (!$leaveRequest->attachment_path || !Storage::disk('public')->exists($leaveRequest->attachment_path)) {
            return response()->json(['message' => 'Berkas lampiran tidak ditemukan di penyimpanan server.'], 404);
        }

        $extension = pathinfo($leaveRequest->attachment_path, PATHINFO_EXTENSION) ?: 'pdf';
        $fileName = 'Lampiran_' . ucfirst($leaveRequest->type) . '_' . preg_replace('/[^A-Za-z0-9_\-]/', '_', $leaveRequest->user->name) . '.' . $extension;

        return Storage::disk('public')->download($leaveRequest->attachment_path, $fileName);
    }

    /**
     * @OA\Patch(
     *     path="/api/leave-requests/{leaveRequest}/approval",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Persetujuan atau Penolakan Pengajuan (Approval Flow)",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="leaveRequest", in="path", required=true, @OA\Schema(type="integer")),
     *     @OA\RequestBody(
     *         required=true,
     *         @OA\JsonContent(
     *             required={"status"},
     *             @OA\Property(name="status", type="string", enum={"disetujui", "ditolak"}),
     *             @OA\Property(name="rejection_reason", type="string", description="Wajib diisi jika ditolak")
     *         )
     *     ),
     *     @OA\Response(response=200, description="Status pengajuan berhasil diperbarui."),
     *     @OA\Response(response=403, description="Akses ditolak."),
     *     @OA\Response(response=422, description="Validasi gagal.")
     * )
     */
    public function approval(Request $request, LeaveRequest $leaveRequest): JsonResponse
    {
        $currentUser = $request->user();

        // Hanya super_admin, admin, atau atasan yang boleh approval
        if (!in_array($currentUser->role, ['super_admin', 'admin', 'atasan'])) {
            return response()->json(['message' => 'Anda tidak memiliki hak untuk memproses persetujuan pengajuan.'], 403);
        }

        // Atasan hanya boleh menyetujui divisi sendiri
        if ($currentUser->role === 'atasan' && $leaveRequest->user->division_id !== $currentUser->division_id) {
            return response()->json(['message' => 'Anda tidak berhak memproses pengajuan dari divisi lain.'], 403);
        }

        $validated = $request->validate([
            'status' => 'required|in:disetujui,ditolak',
            'rejection_reason' => 'required_if:status,ditolak|nullable|string|max:500',
        ]);

        return DB::transaction(function () use ($leaveRequest, $validated, $currentUser) {
            if ($validated['status'] === 'disetujui') {
                $leaveRequest->update([
                    'status' => 'disetujui',
                    'approved_by' => $currentUser->id,
                    'rejection_reason' => null,
                ]);

                // Hanya Cuti Tahunan yang memotong saldo kuota tahunan 12 hari
                $leaveTypeName = $leaveRequest->type === 'cuti'
                    ? ($leaveRequest->leave_type_name ?? 'Cuti Tahunan')
                    : null;

                if ($leaveRequest->type === 'cuti' && $leaveTypeName === 'Cuti Tahunan') {
                    $user = $leaveRequest->user;
                    $user->decrement('annual_leave_balance', $leaveRequest->total_days);
                }

                // Otomatis sinkronisasi ke tabel presensi (attendances) untuk mencegah false Alpha
                $targetUser = $leaveRequest->user;
                $defaultShiftId = $targetUser->division?->shifts()->first()?->id;

                $currentDate = Carbon::parse($leaveRequest->start_date)->startOfDay();
                $endDate = Carbon::parse($leaveRequest->end_date)->startOfDay();

                while ($currentDate->lte($endDate)) {
                    Attendance::updateOrCreate(
                        [
                            'user_id' => $targetUser->id,
                            'date' => $currentDate->toDateString(),
                        ],
                        [
                            'shift_id' => $defaultShiftId,
                            'status' => $leaveRequest->type, // sakit, cuti, dinas
                            'leave_type_name' => $leaveTypeName,
                            'checkout_status' => '-',
                        ]
                    );

                    $currentDate->addDay();
                }
            } else {
                // Ditolak
                $leaveRequest->update([
                    'status' => 'ditolak',
                    'approved_by' => $currentUser->id,
                    'rejection_reason' => $validated['rejection_reason'],
                ]);
            }

            $actionLabel = $validated['status'] === 'disetujui' ? 'Menyetujui' : 'Menolak';
            $typeLabel = ucfirst($leaveRequest->type);
            ActivityLogger::log($currentUser, $actionLabel, 'Pengajuan', "{$typeLabel} - {$leaveRequest->user?->name} ({$leaveRequest->total_days} hari)");

            return response()->json([
                'message' => 'Status pengajuan berhasil diperbarui.',
                'data' => $leaveRequest->fresh(['user.division', 'approver']),
            ], 200);
        });
    }

    /**
     * @OA\Get(
     *     path="/api/leave-requests/export",
     *     tags={"Pengajuan Perizinan"},
     *     summary="Ekspor Data Pengajuan ke Format CSV",
     *     security={{"bearerAuth":{}}},
     *     @OA\Parameter(name="type", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Parameter(name="status", in="query", required=false, @OA\Schema(type="string")),
     *     @OA\Parameter(name="division_id", in="query", required=false, @OA\Schema(type="integer")),
     *     @OA\Response(response=200, description="File CSV pengajuan.")
     * )
     */
    public function export(Request $request): StreamedResponse
    {
        $currentUser = $request->user();
        $query = LeaveRequest::with(['user.division', 'approver']);

        if ($currentUser->role === 'atasan') {
            $query->whereHas('user', fn($q) => $q->where('division_id', $currentUser->division_id));
        } elseif ($currentUser->role === 'karyawan') {
            $query->where('user_id', $currentUser->id);
        }

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('division_id') && in_array($currentUser->role, ['admin', 'super_admin'])) {
            $query->whereHas('user', fn($q) => $q->where('division_id', $request->division_id));
        }

        $records = $query->orderByDesc('created_at')->get();
        ActivityLogger::log($currentUser, 'Mengekspor', 'Pengajuan', 'Data Pengajuan CSV (' . ($request->type ?? 'semua') . ')');

        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => 'attachment; filename="pengajuan_' . ($request->type ?? 'semua') . '_' . now()->format('Ymd_His') . '.csv"',
        ];

        return response()->stream(function () use ($records) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'No',
                'NIK',
                'Nama Pegawai',
                'Divisi',
                'Tipe Pengajuan',
                'Tanggal Diajukan',
                'Tanggal Mulai',
                'Tanggal Selesai',
                'Durasi (Hari)',
                'Keterangan / Alasan',
                'Tujuan Dinas',
                'Status',
                'Diproses Oleh',
                'Alasan Penolakan',
            ]);

            foreach ($records as $index => $req) {
                fputcsv($handle, [
                    $index + 1,
                    $req->user?->employee_id ?? '-',
                    $req->user?->name ?? '-',
                    $req->user?->division?->name ?? '-',
                    strtoupper($req->type),
                    $req->created_at->format('Y-m-d H:i'),
                    $req->start_date ? Carbon::parse($req->start_date)->format('Y-m-d') : '-',
                    $req->end_date ? Carbon::parse($req->end_date)->format('Y-m-d') : '-',
                    $req->total_days,
                    $req->reason ?? '-',
                    $req->destination ?? '-',
                    ucfirst($req->status),
                    $req->approver?->name ?? '-',
                    $req->rejection_reason ?? '-',
                ]);
            }

            fclose($handle);
        }, 200, $headers);
    }
}
