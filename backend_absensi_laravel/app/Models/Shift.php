<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shift extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'is_off',
        'start_time',
        'end_time',
        'late_tolerance_min',
        'work_days',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_off' => 'boolean',
            'late_tolerance_min' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function isOvernight(): bool
    {
        if ($this->is_off || !$this->start_time || !$this->end_time) {
            return false;
        }

        return $this->end_time <= $this->start_time;
    }
}
