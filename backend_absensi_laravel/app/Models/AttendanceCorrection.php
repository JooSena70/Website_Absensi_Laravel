<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceCorrection extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'attendance_id',
        'corrected_by',
        'old_status',
        'new_status',
        'old_checkout_status',
        'new_checkout_status',
        'new_checked_in_at',
        'new_checked_out_at',
        'reason',
        'status',
        'approved_by',
        'approved_at',
        'rejection_reason',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'new_checked_in_at' => 'datetime',
            'new_checked_out_at' => 'datetime',
            'approved_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function attendance(): BelongsTo
    {
        return $this->belongsTo(Attendance::class);
    }

    public function correctedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'corrected_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
