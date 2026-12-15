<?php

namespace App\Http\Controllers;

use App\Models\ARExperience;
use App\Models\Project;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class ARViewerResourceController extends Controller
{
    /**
     * Recursos de una experiencia privada.
     */
    public function privateResource(
        Project $project,
        ARExperience $experience,
        string $resource
    ) {
        Gate::authorize('view', $project);

        abort_unless(
            (int) $experience->project_id === (int) $project->id,
            404
        );

        abort_unless(
            $experience->visibility === 'private',
            404
        );

        $experience->loadMissing([
            'trackingImage',
            'model.model',
        ]);

        $path = $this->resolveResourcePath($experience, $resource);

        return $this->serve($path);
    }

    /**
     * Recursos de una experiencia pública.
     */
    public function publicResource(
        string $hash,
        string $resource
    ) {
        abort_unless(
            preg_match('/^[a-zA-Z0-9]{64}$/', $hash) === 1,
            404
        );

        $experience = ARExperience::query()
            ->where('public_hash', $hash)
            ->where('visibility', 'public')
            ->where('status', 'published')
            ->with([
                'trackingImage',
                'model.model',
            ])
            ->firstOrFail();

        $path = $this->resolveResourcePath(
            $experience,
            $resource
        );

        return $this->serve($path);
    }

    /**
     * Obtiene la ruta privada del recurso solicitado.
     */
    private function resolveResourcePath(
        ARExperience $experience,
        string $resource
    ): string {
        $projectId = (int) $experience->project_id;

        $image = $experience->trackingImage;
        $model = $experience->model;
        $attachment = $model?->model;

        abort_unless($image, 404);
        abort_unless($model, 404);
        abort_unless($attachment, 404);

        abort_unless(
            (int) $image->project_id === $projectId,
            404
        );

        abort_unless(
            (int) $model->project_id === $projectId,
            404
        );

        $imagePath = $image->image_path;
        $mindPath = $experience->mind_file;

        abort_unless(
            $this->isSafePath(
                $imagePath,
                "projects/{$projectId}/ar/tracking-images/"
            ),
            404
        );

        abort_unless(
            $this->isSafePath(
                $mindPath,
                "projects/{$projectId}/ar/experiences/"
            ),
            404
        );

        abort_unless(
            strtolower(pathinfo($mindPath, PATHINFO_EXTENSION)) === 'mind',
            404
        );

        abort_unless(
            strtolower($attachment->type) === 'ifc',
            404
        );

        abort_unless(
            $attachment->path === "projects/{$projectId}",
            404
        );

        $ifcFile = basename($attachment->file);

        abort_unless(
            strtolower(pathinfo($ifcFile, PATHINFO_EXTENSION)) === 'ifc',
            404
        );

        $fragPath = rtrim($attachment->path, '/') . '/'
            . pathinfo($ifcFile, PATHINFO_FILENAME)
            . '.frag';

        $paths = [
            'image' => $imagePath,
            'mind' => $mindPath,
            'frag' => $fragPath,
        ];

        abort_unless(isset($paths[$resource]), 404);

        $path = $paths[$resource];

        abort_unless(
            Storage::disk('local')->exists($path),
            404
        );

        return $path;
    }

    /**
     * Comprueba que la ruta pertenezca al directorio esperado.
     */
    private function isSafePath(
        ?string $path,
        string $prefix
    ): bool {
        if (!$path || str_contains($path, '..')) {
            return false;
        }

        return str_starts_with($path, $prefix);
    }

    /**
     * Transmite el archivo sin exponer su ubicación física.
     */
    private function serve(string $path)
    {
        $disk = Storage::disk('local');

        $mime = $disk->mimeType($path)
            ?: 'application/octet-stream';

        return $disk->response(
            $path,
            basename($path),
            [
                'Content-Type' => $mime,
                'Cache-Control' => 'private, no-store, max-age=0',
                'X-Content-Type-Options' => 'nosniff',
            ],
            'inline'
        );
    }
}
