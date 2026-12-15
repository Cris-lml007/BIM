<?php

use App\Models\ARExperience;
use App\Models\Project;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Livewire\Attributes\Layout;
use Livewire\Component;

new #[Layout('layouts.viewer-ar')] class extends Component
{
    public ?ARExperience $experience = null;

    public array $viewerData = [];

    public bool $isPublic = false;

    public function mount(
        ?Project $project = null,
        $experience = null,
        $hash = null
    ): void {
        if ($hash !== null) {
            $this->loadPublicExperience((string) $hash);

            return;
        }

        abort_unless(Auth::check(), 403);

        $projectModel = $project instanceof Project
            ? $project
            : Project::findOrFail($project);

        Gate::authorize('view', $projectModel);

        $experienceModel = $experience instanceof ARExperience
            ? $experience
            : ARExperience::query()
                ->where('project_id', $projectModel->id)
                ->findOrFail($experience);

        abort_unless(
            (int) $experienceModel->project_id === (int) $projectModel->id,
            404
        );

        $this->experience = $experienceModel->load([
            'project',
            'trackingImage',
            'model.model',
        ]);

        $this->isPublic = false;

        $this->loadExperienceResources();
    }

    private function loadPublicExperience(string $hash): void
    {
        abort_unless(
            preg_match('/^[a-zA-Z0-9]{64}$/', $hash) === 1,
            404
        );

        $this->experience = ARExperience::query()
            ->where('public_hash', $hash)
            ->where('visibility', 'public')
            ->where('status', 'published')
            ->with([
                'project',
                'trackingImage',
                'model.model',
            ])
            ->firstOrFail();

        $this->isPublic = true;

        $this->loadExperienceResources();
    }

    private function loadExperienceResources(): void
    {
        $experience = $this->experience;

        abort_unless($experience, 404);

        $projectId = (int) $experience->project_id;

        $trackingImage = $experience->trackingImage;
        $model = $experience->model;
        $attachment = $model?->model;

        abort_unless($trackingImage, 404);
        abort_unless($model, 404);
        abort_unless($attachment, 404);

        abort_unless(
            (int) $trackingImage->project_id === $projectId,
            404
        );

        abort_unless(
            (int) $model->project_id === $projectId,
            404
        );

        // Imagen de seguimiento.
        $imagePath = $trackingImage->image_path;

        abort_unless(
            $this->isSafeProjectPath(
                $imagePath,
                "projects/{$projectId}/ar/tracking-images/"
            ),
            404
        );

        // Archivo MindAR.
        $mindPath = $experience->mind_file;

        abort_unless(
            $this->isSafeProjectPath(
                $mindPath,
                "projects/{$projectId}/ar/experiences/"
            ),
            404
        );

        abort_unless(
            strtolower(pathinfo($mindPath, PATHINFO_EXTENSION)) === 'mind',
            404
        );

        // Archivo FRAG derivado del adjunto IFC.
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

        $disk = Storage::disk('local');

        abort_unless($disk->exists($imagePath), 404);
        abort_unless($disk->exists($mindPath), 404);
        abort_unless($disk->exists($fragPath), 404);

        $this->viewerData = [
            'id' => $experience->id,
            'name' => $experience->name,

            'image_url' => $this->resourceUrl('image'),
            'mind_url' => $this->resourceUrl('mind'),
            'frag_url' => $this->resourceUrl('frag'),

            'plane_width' => (float) $experience->plane_width,
            'plane_height' => (float) $experience->plane_height,

            'position_x' => (float) $experience->position_x,
            'position_y' => (float) $experience->position_y,
            'position_z' => (float) $experience->position_z,

            'rotation_x' => (float) $experience->rotation_x,
            'rotation_y' => (float) $experience->rotation_y,
            'rotation_z' => (float) $experience->rotation_z,

            'scale' => (float) $experience->scale,
        ];
    }

    private function isSafeProjectPath(
        ?string $path,
        string $prefix
    ): bool {
        if (!$path || str_contains($path, '..')) {
            return false;
        }

        return str_starts_with($path, $prefix);
    }

    private function resourceUrl(string $resource): string
    {
        if ($this->isPublic) {
            return route('ar.viewer.public.resource', [
                'hash' => $this->experience->public_hash,
                'resource' => $resource,
            ]);
        }

        return route('app.project.ar.viewer.resource', [
            'project' => $this->experience->project_id,
            'experience' => $this->experience->id,
            'resource' => $resource,
        ]);
    }

    public function render()
    {
        return view('components.3d.ar-viewer.ar-viewer');
    }
};
