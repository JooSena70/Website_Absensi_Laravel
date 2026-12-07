<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Attendance extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'date',
        'shift_id',
        'schedule_id',
        'status',
        'leave_type_name',
        'checked_in_at',
        'late_minutes',
        'checkin_latitude',
        'checkin_longitude',
        'checkin_accuracy_m',
        'checkin_distance_m',
        'checkin_photo_path',
        'checked_out_at',
        'early_leave_minutes',
        'checkout_status',
        'checkout_latitude',
        'checkout_longitude',
        'checkout_accuracy_m',
        'checkout_photo_path',
        'is_manual',
        'manual_reason',
        'verified_by',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'checked_in_at' => 'datetime',
            'checked_out_at' => 'datetime',
            'late_minutes' => 'integer',
            'early_leave_minutes' => 'integer',
            'checkin_latitude' => 'float',
            'checkin_longitude' => 'float',
            'checkin_accuracy_m' => 'float',
            'checkin_distance_m' => 'float',
            'checkout_latitude' => 'float',
            'checkout_longitude' => 'float',
            'checkout_accuracy_m' => 'float',
            'is_manual' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(Shift::class);
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(Schedule::class);
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function corrections(): HasMany
    {
        return $this->hasMany(AttendanceCorrection::class);
    }
}
