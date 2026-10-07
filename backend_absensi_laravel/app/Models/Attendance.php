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
        'schedule_id',
        'date',
        'status',
        'checked_in_at',
        'late_minutes',
        'latitude',
        'longitude',
        'accuracy_m',
        'distance_m',
        'office_location_id',
        'photo_path',
        'is_manual',
        'note',
    ];

    protected $casts = [
        'date' => 'date',
        'checked_in_at' => 'datetime',
        'late_minutes' => 'integer',
        'latitude' => 'float',
        'longitude' => 'float',
        'accuracy_m' => 'float',
        'distance_m' => 'float',
        'is_manual' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(Schedule::class);
    }

    public function officeLocation(): BelongsTo
    {
        return $this->belongsTo(OfficeLocation::class);
    }

    public function corrections(): HasMany
    {
        return $this->hasMany(AttendanceCorrection::class);
    }
}
