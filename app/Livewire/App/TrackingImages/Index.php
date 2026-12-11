<?php

namespace App\Livewire\App\TrackingImages;

use App\Models\ARExperience;
use App\Models\ARTrackingImage;
use App\Models\Project;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Livewire\Component;
use Livewire\WithFileUploads;
use Livewire\WithPagination;
use Illuminate\Validation\Rule;

class Index extends Component
{
    use WithFileUploads, WithPagination;

    protected string $paginationTheme = 'bootstrap';

    public Project $project;

    public string $search = '';

    public bool $showModal = false;

    public ?int $editingImageId = null;

    public string $name = '';

    public $image = null;

    public function mount(Project $project): void
    {
        Gate::authorize('view', $project);

        $this->project = $project;
    }

    public function updatedSearch(): void
    {
        $this->resetPage();
    }

    public function create(): void
    {
        $this->resetForm();

        $this->showModal = true;
    }

    public function edit(int $id): void
    {
        $trackingImage = $this->findImage($id);

        $this->resetForm();

        $this->editingImageId = $trackingImage->id;
        $this->name = $trackingImage->name;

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

        $trackingImage = $this->editingImageId
            ? $this->findImage($this->editingImageId)
            : null;

        $validated = $this->validate([
            'name' => [
                'required',
                'string',
                'min:3',
                'max:150',
            ],

            'image' => [
                $trackingImage ? 'nullable' : 'required',
                'image',
                'mimes:jpg,jpeg,png',
                'max:10240',
                'dimensions:min_width=256,min_height=256',
            ],
        ]);

        if (!$trackingImage) {
            $this->createImage($validated);

            return;
        }

        if (!$this->image) {
            $trackingImage->update([
                'name' => $validated['name'],
            ]);

            $this->closeModal();

            session()->flash(
                'success',
                'Imagen de seguimiento actualizada correctamente.'
            );

            return;
        }

        // No sustituir una imagen que ya tiene experiencias.
        if ($trackingImage->experiences()->exists()) {
            $this->addError(
                'image',
                'Esta imagen ya está asociada a experiencias AR. No puedes sustituir su archivo.'
            );

            return;
        }

        $this->replaceImage($trackingImage, $validated);
    }

    private function createImage(array $validated): void
    {
        $directory = "ar/tracking-images/project-{$this->project->id}";

        $fileSize = $this->image->getSize();
        $mimeType = $this->image->getMimeType();

        $path = $this->image->store(
            'projects/' . $this->project->id . '/ar/tracking-images',
            'local'
        );

        try {
            $this->project->trackingImages()->create([
                'user_id' => auth()->id(),
                'name' => $validated['name'],
                'image_path' => $path,
                'mime_type' => $mimeType,
                'file_size' => $fileSize,
            ]);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($path);

            throw $e;
        }

        $this->closeModal();

        $this->resetPage();

        session()->flash(
            'success',
            'Imagen de seguimiento registrada correctamente.'
        );
    }

    private function replaceImage(
        ARTrackingImage $trackingImage,
        array $validated
    ): void {
        $directory = "ar/tracking-images/project-{$this->project->id}";

        $fileSize = $this->image->getSize();
        $mimeType = $this->image->getMimeType();

        $newPath = $this->image->store($directory, 'local');

        $oldPath = $trackingImage->image_path;

        try {
            $trackingImage->update([
                'name' => $validated['name'],
                'image_path' => $newPath,
                'mime_type' => $mimeType,
                'file_size' => $fileSize,
            ]);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($newPath);

            throw $e;
        }

        Storage::disk('local')->delete($oldPath);
        $this->resetPage();

        $this->dispatch('$refresh');
        $this->closeModal();

        session()->flash(
            'success',
            'Imagen de seguimiento reemplazada correctamente.'
        );
    }

    public function delete(int $id): void
    {
        Gate::authorize('view', $this->project);

        $trackingImage = $this->findImage($id);

        if ($trackingImage->experiences()->exists()) {
            $this->dispatch(
                'tracking-image-delete-blocked',
                message: 'No puedes eliminar esta imagen porque está siendo utilizada por una o más experiencias AR.'
            );

            return;
        }

        $path = $trackingImage->image_path;

        $trackingImage->delete();

        Storage::disk('local')->delete($path);

        session()->flash(
            'success',
            'Imagen de seguimiento eliminada correctamente.'
        );

        $this->resetPage();
    }

    private function findImage(int $id): ARTrackingImage
    {
        return $this->project
            ->trackingImages()
            ->findOrFail($id);
    }

    private function resetForm(): void
    {
        $this->resetValidation();

        $this->reset([
            'editingImageId',
            'name',
            'image',
        ]);
    }

    public function render()
    {
        $trackingImages = $this->project
            ->trackingImages()
            ->withCount('experiences')
            ->when($this->search, function ($query) {
                $query->where('name', 'like', "%{$this->search}%");
            })
            ->latest()
            ->paginate(10)
            ->through(function ($trackingImage) {
            $trackingImage->image_url = route(
                'app.project.ar.tracking-image',
                [
                    'project' => $this->project->id,
                    'trackingImage' => $trackingImage->id,
                ]
            ) . '?v=' . $trackingImage->updated_at->timestamp;

                return $trackingImage;
            });

        return view(
            'livewire.app.tracking-images.index',
            compact('trackingImages')
        );
    }
}
