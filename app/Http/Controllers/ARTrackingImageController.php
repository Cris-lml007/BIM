<?php

namespace App\Http\Controllers;

use App\Models\ARTrackingImage;
use App\Models\Project;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

class ARTrackingImageController extends Controller
{
    public function show(Project $project, ARTrackingImage $trackingImage)
    {
        abort_unless(Auth::check(), 401);

        abort_unless(
            (int) $trackingImage->project_id === (int) $project->id,
            404
        );

        $isOwner = (int) $project->user_id === (int) Auth::id();

        $isMember = !$isOwner && $project->members()
            ->where('users.id', Auth::id())
            ->exists();

        abort_unless($isOwner || $isMember, 403);

        $disk = Storage::disk('local');

        abort_unless($disk->exists($trackingImage->image_path), 404);

        return response()->file(
            $disk->path($trackingImage->image_path),
            [
                'Cache-Control' => 'private, no-cache',
                'X-Content-Type-Options' => 'nosniff',
            ]
        );
    }
}
