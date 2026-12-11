<?php

use App\Models\ARExperience;
use App\Models\ARTrackingImage;
use App\Models\Model3D;
use App\Models\Project;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Livewire\Attributes\Computed;
use Livewire\Component;
use Livewire\WithFileUploads;
use Illuminate\Validation\ValidationException;

new class extends Component
{
    use WithFileUploads;

    public Project $project;

    public ?int $experienceId = null;

    public bool $isEditing = false;

    public string $name = '';

    public $trackingImageId = null;
    public $modelId = null;
    public $mindFile = null;

    public float $planeWidth = 0.2159;
    public float $planeHeight = 0.2794;

    public float $positionX = 0;
    public float $positionY = 0;
    public float $positionZ = 0;

    public float $rotationX = 0;
    public float $rotationY = 0;
    public float $rotationZ = 0;

    public float $scale = 1;

    public string $visibility = 'private';

    public function mount(Project $project): void
    {
        Gate::authorize('view', $project);

        $this->project = $project;

        $experienceId = request()->query('experience');

        if ($experienceId !== null) {
            abort_unless(
                filter_var($experienceId, FILTER_VALIDATE_INT),
                404
            );

            $this->loadExperience((int) $experienceId);

            return;
        }

        $this->trackingImageId = $project
            ->trackingImages()
            ->value('id');

        $this->modelId = $this->availableModels->first()['id'] ?? null;
    }

    private function loadExperience(int $id): void
    {
        $experience = ARExperience::query()
            ->where('project_id', $this->project->id)
            ->with('trackingImage')
            ->findOrFail($id);

        abort_unless(
            $experience->trackingImage &&
            $experience->trackingImage->project_id === $this->project->id,
            404
        );

        $this->experienceId = $experience->id;
        $this->isEditing = true;

        $this->name = $experience->name;

        $this->trackingImageId = $experience->tracking_image_id;
        $this->modelId = $experience->model_id;

        $this->planeWidth = (float) $experience->plane_width;
        $this->planeHeight = (float) $experience->plane_height;

        $this->positionX = (float) $experience->position_x;
        $this->positionY = (float) $experience->position_y;
        $this->positionZ = (float) $experience->position_z;

        $this->rotationX = (float) $experience->rotation_x;
        $this->rotationY = (float) $experience->rotation_y;
        $this->rotationZ = (float) $experience->rotation_z;

        $this->scale = (float) $experience->scale;

        $this->visibility = $experience->visibility;
    }

    #[Computed]
    public function trackingImages()
    {
        return $this->project
            ->trackingImages()
            ->latest()
            ->get()
            ->map(function ($image) {
                $image->image_url = route(
                    'app.project.ar.tracking-image',
                    [
                        'project' => $this->project->id,
                        'trackingImage' => $image->id,
                    ]
                );

                return $image;
            });
    }

    #[Computed]
    public function availableModels()
    {
        return $this->project->models()
            ->with('model')
            ->get()
            ->filter(function (Model3D $model) {
                $attachment = $model->model;

                if (!$attachment || $attachment->type !== 'ifc') {
                    return false;
                }

                $filename = pathinfo(
                    $attachment->file,
                    PATHINFO_FILENAME
                );

                $fragPath = "projects/{$this->project->id}/{$filename}.frag";

                return Storage::disk('local')->exists($fragPath);
            })
            ->map(function (Model3D $model) {
                return [
                    'id' => $model->id,
                    'name' => $model->name,
                    'attachment_id' => $model->model->id,
                    'frag_url' => url(
                        "/dashboard/attachment/{$model->model->id}?type=frag"
                    ),
                ];
            })
            ->values();
    }

    public function save(): bool
    {
        Gate::authorize('view', $this->project);

        $rules = [
            'name' => ['required', 'string', 'min:3', 'max:150'],

            'trackingImageId' => ['required', 'integer'],
            'modelId' => ['required', 'integer'],

            'planeWidth' => ['required', 'numeric', 'gt:0', 'max:100'],
            'planeHeight' => ['required', 'numeric', 'gt:0', 'max:100'],

            'positionX' => ['required', 'numeric'],
            'positionY' => ['required', 'numeric'],
            'positionZ' => ['required', 'numeric'],

            'rotationX' => ['required', 'numeric'],
            'rotationY' => ['required', 'numeric'],
            'rotationZ' => ['required', 'numeric'],

            'scale' => ['required', 'numeric', 'gt:0', 'max:1000'],

            'visibility' => ['required', 'in:public,private'],
        ];

        if (!$this->isEditing) {
            $rules['mindFile'] = ['required', 'file', 'max:51200'];
        }

        $this->resetErrorBag();

        try {
            $validated = $this->validate($rules);
        } catch (ValidationException $e) {
            foreach ($e->errors() as $field => $messages) {
                foreach ($messages as $message) {
                    $this->addError($field, $message);
                }
            }

            return false;
        }

        if (!$this->isEditing) {
            if (
                !$this->mindFile ||
                strtolower($this->mindFile->getClientOriginalExtension()) !== 'mind'
            ) {
                $this->addError(
                    'mindFile',
                    'El archivo generado debe tener extensión .mind.'
                );

                return true;
            }
        }

        $trackingImage = ARTrackingImage::query()
            ->where('project_id', $this->project->id)
            ->findOrFail($validated['trackingImageId']);

        $model = $this->project->models()
            ->with('model')
            ->findOrFail($validated['modelId']);

        $attachment = $model->model;

        abort_unless(
            $attachment && $attachment->type === 'ifc',
            422
        );

        $filename = pathinfo(
            $attachment->file,
            PATHINFO_FILENAME
        );

        $fragPath = "projects/{$this->project->id}/{$filename}.frag";

        abort_unless(
            Storage::disk('local')->exists($fragPath),
            422,
            'El modelo seleccionado no tiene un archivo FRAG disponible.'
        );

        $data = [
            'project_id' => $this->project->id,
            'tracking_image_id' => $trackingImage->id,
            'model_id' => $model->id,

            'name' => $validated['name'],

            'plane_width' => $validated['planeWidth'],
            'plane_height' => $validated['planeHeight'],

            'position_x' => $validated['positionX'],
            'position_y' => $validated['positionY'],
            'position_z' => $validated['positionZ'],

            'rotation_x' => $validated['rotationX'],
            'rotation_y' => $validated['rotationY'],
            'rotation_z' => $validated['rotationZ'],

            'scale' => $validated['scale'],

            'visibility' => $validated['visibility'],
        ];

        if ($this->isEditing) {
            $experience = ARExperience::query()
                ->where('project_id', $this->project->id)
                ->findOrFail($this->experienceId);

            $experience->update($data);

            session()->flash(
                'success',
                'La experiencia AR se actualizó correctamente.'
            );

            $this->dispatch('ar-experience-saved');

            return true;
        }

        $directory = "projects/{$this->project->id}/ar/experiences";

        $mindFilename = Str::uuid() . '.mind';

        $mindPath = $this->mindFile->storeAs(
            $directory,
            $mindFilename,
            'local'
        );

        try {
            $data['status'] = 'draft';
            $data['mind_file'] = $mindPath;

            ARExperience::create($data);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($mindPath);

            throw $e;
        }

        $this->reset([
            'name',
            'mindFile',
            'positionX',
            'positionY',
            'positionZ',
            'rotationX',
            'rotationY',
            'rotationZ',
            'scale',
        ]);

        $this->scale = 1;

        $this->dispatch('ar-experience-saved');

        session()->flash(
            'success',
            'La experiencia AR se guardó correctamente como borrador.'
        );
        return true;
    }

    public function render()
    {
        return view('components.3d.ar-developer.ar-developer');
    }
};
