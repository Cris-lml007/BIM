<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ARExperience extends Model
{
    protected $table = 'ar_experiences';

    protected $fillable = [
        'project_id',
        'tracking_image_id',
        'model_id',
        'name',
        'plane_width',
        'plane_height',
        'position_x',
        'position_y',
        'position_z',
        'rotation_x',
        'rotation_y',
        'rotation_z',
        'scale',
        'visibility',
        'status',
        'mind_file',
        'public_hash',
    ];

    protected function casts(): array
    {
        return [
            'plane_width' => 'float',
            'plane_height' => 'float',
            'position_x' => 'float',
            'position_y' => 'float',
            'position_z' => 'float',
            'rotation_x' => 'float',
            'rotation_y' => 'float',
            'rotation_z' => 'float',
            'scale' => 'float',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function trackingImage(): BelongsTo
    {
        return $this->belongsTo(ARTrackingImage::class, 'tracking_image_id');
    }

    public function model(): BelongsTo
    {
        return $this->belongsTo(Model3D::class, 'model_id');
    }

    protected static function booted(): void
    {
        static::creating(function (ARExperience $experience) {
            if (empty($experience->public_hash)) {
                $experience->public_hash = Str::random(64);
            }
        });
    }
}
