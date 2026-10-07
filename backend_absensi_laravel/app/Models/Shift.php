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
        'start_time',
        'end_time',
        'late_tolerance_min',
        'is_active',
    ];

    protected $casts = [
        'late_tolerance_min' => 'integer',
        'is_active' => 'boolean',
    ];

    public function isOvernight(): bool
    {
        return $this->end_time <= $this->start_time;
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }
}
