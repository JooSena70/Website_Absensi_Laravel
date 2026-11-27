<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Carbon\Carbon;

class ActivityLogger
{
    /**
     * Catat aktivitas pengguna dashboard (hanya Super Admin, Admin, atau Atasan).
     */
    public static function log(?User $user, string $action, string $module, string $content): void
    {
        if (!$user || !in_array($user->role, ['super_admin', 'admin', 'atasan'])) {
            return;
        }

        ActivityLog::create([
            'user_id' => $user->id,
            'user_name' => $user->name,
            'user_role' => $user->role,
            'action' => $action,
            'module' => $module,
            'content' => mb_substr($content, 0, 500),
            'created_at' => Carbon::now('Asia/Jakarta'),
        ]);
    }
}
