<?php

namespace App\Livewire\App\ARExperiences;

use App\Models\ARExperience;
use App\Models\Model3D;
use App\Models\Project;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Livewire\Component;
use Livewire\WithPagination;
use Illuminate\Support\Str;

class Index extends Component
{
    use WithPagination;

    protected string $paginationTheme = 'bootstrap';

    public Project $project;

    public string $search = '';

    public string $filterStatus = '';
    public string $filterVisibility = '';

    public bool $showModal = false;

    public ?int $editingExperienceId = null;

    public string $name = '';
    public ?int $modelId = null;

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
    public string $status = 'draft';

    public function mount(Project $project): void
    {
        Gate::authorize('view', $project);

        $this->project = $project;
    }

    public function updatedSearch(): void
    {
        $this->resetPage();
    }

    public function updatedFilterStatus(): void
    {
        $this->resetPage();
    }

    public function updatedFilterVisibility(): void
    {
        $this->resetPage();
    }

    public function edit(int $id): void
    {
        $experience = $this->findExperience($id);

        $this->resetForm();

        $this->editingExperienceId = $experience->id;

        $this->name = $experience->name;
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
        $this->status = $experience->status;

        $this->showModal = true;
    }

    public function closeModal(): void
    {
        $this->showModal = false;

        $this->resetForm();
    }

    public function save(): void
    {
        Gate::authorize('view', $this->project);

        $experience = $this->editingExperienceId
            ? $this->findExperience($this->editingExperienceId)
            : null;

        if (!$experience) {
            return;
        }

        $availableModels = $this->availableModels();

        $validated = $this->validate([
            'name' => ['required', 'string', 'min:3', 'max:150'],

            'modelId' => [
                'required',
                'integer',
                Rule::in($availableModels->pluck('id')->all()),
            ],

            'planeWidth' => ['required', 'numeric', 'gt:0', 'max:100'],
            'planeHeight' => ['required', 'numeric', 'gt:0', 'max:100'],

            'positionX' => ['required', 'numeric'],
            'positionY' => ['required', 'numeric'],
            'positionZ' => ['required', 'numeric'],

            'rotationX' => ['required', 'numeric'],
            'rotationY' => ['required', 'numeric'],
            'rotationZ' => ['required', 'numeric'],

            'scale' => ['required', 'numeric', 'gt:0', 'max:1000'],

            'visibility' => ['required', Rule::in(['public', 'private'])],
            'status' => ['required', Rule::in(['draft', 'published'])],
        ]);

        // No permitir publicar si falta el archivo MindAR.
        if ($validated['status'] === 'published') {
            if (
                !$experience->mind_file ||
                !Storage::disk('local')->exists($experience->mind_file)
            ) {
                $this->addError(
                    'status',
                    'No se puede publicar esta experiencia porque no existe su archivo .mind.'
                );

                return;
            }
        }

        $experience->update([
            'name' => $validated['name'],
            'model_id' => $validated['modelId'],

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
            'status' => $validated['status'],
        ]);

        $this->closeModal();

        session()->flash(
            'success',
            'Experiencia AR actualizada correctamente.'
        );
    }

    public function delete(int $id): void
    {
        Gate::authorize('view', $this->project);

        $experience = $this->findExperience($id);

        $mindPath = $experience->mind_file;

        $experience->delete();

        if ($mindPath) {
            Storage::disk('local')->delete($mindPath);
        }

        session()->flash(
            'success',
            'Experiencia AR eliminada correctamente.'
        );

        $this->resetPage();
    }

    private function findExperience(int $id): ARExperience
    {
        return ARExperience::query()
            ->where('project_id', $this->project->id)
            ->findOrFail($id);
    }

    /**
     * Modelos del proyecto que tienen un FRAG disponible.
     */

    /**
     * Modelos del proyecto que tienen un FRAG disponible.
     * Utiliza exactamente la misma lógica del desarrollador AR.
     */
    private function availableModels()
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
                                 ];
                             })
                             ->values();
    }

    private function resetForm(): void
    {
        $this->resetValidation();

        $this->reset([
            'editingExperienceId',
            'name',
            'modelId',
            'planeWidth',
            'planeHeight',
            'positionX',
            'positionY',
            'positionZ',
            'rotationX',
            'rotationY',
            'rotationZ',
            'scale',
            'visibility',
            'status',
        ]);

        $this->planeWidth = 0.2159;
        $this->planeHeight = 0.2794;
        $this->scale = 1;

        $this->visibility = 'private';
        $this->status = 'draft';
    }

    public function togglePublication(int $id): void
    {
        Gate::authorize('view', $this->project);

        $experience = $this->findExperience($id);

        // Si ya está publicada, la pasamos a borrador.
        if ($experience->status === 'published') {
            $experience->update([
                'status' => 'draft',
            ]);

            session()->flash(
                'success',
                'La experiencia AR ha sido despublicada.'
            );

            return;
        }

        // Comprobar que existe el archivo MindAR.
        if (
            !$experience->mind_file ||
            !Storage::disk('local')->exists($experience->mind_file)
        ) {
            session()->flash(
                'error',
                'No se puede publicar: el archivo .mind no está disponible.'
            );

            return;
        }

        // Generar hash si todavía no existe.
        if (!$experience->public_hash) {
            $experience->public_hash = Str::random(64);
        }

        $experience->status = 'published';
        $experience->save();

        session()->flash(
            'success',
            'La experiencia AR ha sido publicada correctamente.'
        );
    }

    public function render()
    {
        $experiences = ARExperience::query()
            ->where('project_id', $this->project->id)
            ->with(['trackingImage', 'model'])
            ->when($this->search, function ($query) {
                $query->where('name', 'like', '%' . $this->search . '%');
            })
            ->when($this->filterStatus, function ($query) {
                $query->where('status', $this->filterStatus);
            })
            ->when($this->filterVisibility, function ($query) {
                $query->where('visibility', $this->filterVisibility);
            })
            ->latest()
            ->paginate(10);

        $experiences->getCollection()->transform(function ($experience) {
            if ($experience->trackingImage) {
                $experience->tracking_image_url = route(
                    'app.project.ar.tracking-image',
                    [
                        'project' => $this->project->id,
                        'trackingImage' => $experience->trackingImage->id,
                    ]
                ) . '?v=' . $experience->trackingImage->updated_at->format('Uu');
            }

            return $experience;
        });

        return view('livewire.app.ar-experiences.index', [
            'experiences' => $experiences,
            'availableModels' => $this->availableModels(),
        ]);
    }
}
