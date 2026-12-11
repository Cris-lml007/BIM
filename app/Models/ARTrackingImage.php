<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ARTrackingImage extends Model
{
    protected $table = 'ar_tracking_images';

    protected $fillable = [
        'project_id',
        'user_id',
        'name',
        'image_path',
        'mime_type',
        'file_size',
    ];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function experiences()
    {
        return $this->hasMany(ARExperience::class, 'tracking_image_id');
    }
}
