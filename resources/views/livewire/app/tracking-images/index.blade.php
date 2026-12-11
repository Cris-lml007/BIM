<div class="container-fluid py-3">

    {{-- ENCABEZADO --}}
    <div class="d-flex flex-wrap align-items-center justify-content-between mb-4">
        <div>
            <h3 class="mb-1">
                <i class="fas fa-images mr-2"></i>
                Imágenes de seguimiento
            </h3>

            <p class="text-muted mb-0">
                Administra las imágenes utilizadas para reconocer experiencias AR.
            </p>
        </div>

        <button
            type="button"
            class="btn btn-primary"
            wire:click="create"
        >
            <i class="fas fa-plus mr-1"></i>
            Nueva imagen
        </button>
    </div>

    {{-- MENSAJE --}}
    @if (session()->has('success'))
        <div class="alert alert-success alert-dismissible fade show">
            <i class="fas fa-check-circle mr-1"></i>
            {{ session('success') }}

            <button type="button" class="close" data-dismiss="alert">
                <span>&times;</span>
            </button>
        </div>
    @endif

    {{-- TABLA --}}
    <div class="card card-outline card-primary">

        <div class="card-header">
            <div class="row align-items-center">
                <div class="col-md-6">
                    <h3 class="card-title">
                        Registro de imágenes
                    </h3>
                </div>

                <div class="col-md-6 mt-2 mt-md-0">
                    <div class="input-group">
                        <input
                            type="search"
                            class="form-control"
                            placeholder="Buscar por nombre..."
                            wire:model.live.debounce.400ms="search"
                        >

                        <div class="input-group-append">
                            <span class="input-group-text">
                                <i class="fas fa-search"></i>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="card-body p-0">

            <div class="table-responsive">
                <table class="table table-hover table-valign-middle mb-0">

                    <thead>
                        <tr>
                            <th style="width: 100px;">Imagen</th>
                            <th>Nombre</th>
                            <th>Archivo</th>
                            <th>Experiencias</th>
                            <th>Registrada</th>
                            <th class="text-right">Acciones</th>
                        </tr>
                    </thead>

                    <tbody>
                        @forelse ($trackingImages as $trackingImage)
                            <tr wire:key="tracking-image-{{ $trackingImage->id }}">

                                <td>
                                    <a
                                        href="{{ $trackingImage->image_url }}"
                                        target="_blank"
                                        title="Ver imagen original"
                                    >
                                        <img
                                            src="{{ $trackingImage->image_url }}"
                                            alt="{{ $trackingImage->name }}"
                                            class="img-thumbnail"
                                            style="width: 76px; height: 65px; object-fit: contain;"
                                            loading="lazy"
                                        >
                                    </a>
                                </td>

                                <td>
                                    <strong>{{ $trackingImage->name }}</strong>
                                </td>

                                <td>
                                    <span class="badge badge-success">
                                        {{ strtoupper(pathinfo($trackingImage->image_path, PATHINFO_EXTENSION)) }}
                                    </span>

                                    <div class="text-muted small">
                                        {{ number_format($trackingImage->file_size / 1024, 1) }} KB
                                    </div>
                                </td>

                                <td>
                                    @if ($trackingImage->experiences_count > 0)
                                        <span class="badge badge-info">
                                            {{ $trackingImage->experiences_count }}
                                            {{ $trackingImage->experiences_count === 1 ? 'experiencia' : 'experiencias' }}
                                        </span>
                                    @else
                                        <span class="badge badge-secondary">
                                            Sin utilizar
                                        </span>
                                    @endif
                                </td>

                                <td>
                                    {{ $trackingImage->created_at->format('d/m/Y') }}
                                    <div class="text-muted small">
                                        {{ $trackingImage->created_at->format('H:i') }}
                                    </div>
                                </td>

                                <td class="text-right">
                                    <div class="btn-group">

                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-primary"
                                            wire:click="edit({{ $trackingImage->id }})"
                                            title="Editar"
                                        >
                                            <i class="fas fa-edit"></i>
                                        </button>

                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-danger"
                                            wire:click="delete({{ $trackingImage->id }})"
                                            wire:confirm="¿Estás seguro de eliminar esta imagen de seguimiento? Esta acción no se puede deshacer."
                                            @disabled($trackingImage->experiences_count > 0)
                                            title="{{ $trackingImage->experiences_count > 0 ? 'La imagen está siendo utilizada' : 'Eliminar' }}"
                                        >
                                            <i class="fas fa-trash"></i>
                                        </button>

                                    </div>
                                </td>

                            </tr>
                        @empty
                            <tr>
                                <td colspan="6" class="text-center py-5">

                                    <i class="fas fa-images fa-3x text-muted mb-3"></i>

                                    <h5>
                                        {{ $search ? 'No se encontraron imágenes' : 'Todavía no hay imágenes de seguimiento' }}
                                    </h5>

                                    <p class="text-muted mb-3">
                                        Registra una imagen para comenzar a desarrollar experiencias AR.
                                    </p>

                                    @unless ($search)
                                        <button
                                            type="button"
                                            class="btn btn-primary btn-sm"
                                            wire:click="create"
                                        >
                                            <i class="fas fa-plus mr-1"></i>
                                            Registrar primera imagen
                                        </button>
                                    @endunless

                                </td>
                            </tr>
                        @endforelse
                    </tbody>

                </table>
            </div>
        </div>

        @if ($trackingImages->hasPages())
            <div class="card-footer">
                {{ $trackingImages->links() }}
            </div>
        @endif

    </div>


    {{-- MODAL DE REGISTRO / EDICIÓN --}}
    @if ($showModal)
@php
    $currentImage = $editingImageId
        ? $this->project->trackingImages()->find($editingImageId)
        : null;
@endphp

        <div
            class="modal fade show"
            style="display: block; background: rgba(0,0,0,.5);"
            tabindex="-1"
            role="dialog"
            aria-modal="true"
            wire:key="tracking-image-modal"
        >
            <div class="modal-dialog modal-dialog-centered modal-lg" role="document">
                <div class="modal-content">

                    <form wire:submit="save">

                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-image mr-2"></i>

                                {{ $editingImageId ? 'Editar imagen de seguimiento' : 'Nueva imagen de seguimiento' }}
                            </h5>

                            <button
                                type="button"
                                class="close"
                                wire:click="closeModal"
                                aria-label="Cerrar"
                            >
                                <span>&times;</span>
                            </button>
                        </div>

                        <div class="modal-body">

                            <div class="form-group">
                                <label for="trackingImageName">
                                    Nombre de la imagen
                                </label>

                                <input
                                    id="trackingImageName"
                                    type="text"
                                    class="form-control @error('name') is-invalid @enderror"
                                    wire:model="name"
                                    placeholder="Ej. Fachada principal del edificio"
                                    maxlength="150"
                                >

                                @error('name')
                                    <div class="invalid-feedback">{{ $message }}</div>
                                @enderror
                            </div>

                            <div class="form-group mb-0">
                                <label>Imagen original</label>

                                <div
                                    class="border rounded p-4 text-center"
                                    style="border-style: dashed !important; background: #f8f9fa;"
                                >

                                    @if ($image)
                                        <img
                                            src="{{ $image->temporaryUrl() }}"
                                            class="img-fluid rounded mb-3"
                                            style="max-height: 240px;"
                                            alt="Vista previa"
                                        >
                                    @elseif ($editingImageId)

                                        @if ($currentImage)
                                            <img
                                                src="{{ route('app.project.ar.tracking-image', [
    'project' => $project->id,
    'trackingImage' => $currentImage->id
]) }}?v={{ $currentImage->updated_at->timestamp }}"
                                                class="img-fluid rounded mb-3"
                                                style="max-height: 240px;"
                                                alt="{{ $currentImage->name }}"
                                            >
                                        @endif
                                    @else
                                        <i class="fas fa-cloud-upload-alt fa-3x text-muted mb-3"></i>
                                    @endif

                                    <div>
                                        <label
                                            for="trackingImageFile"
                                            class="btn btn-outline-primary mb-2"
                                        >
                                            <i class="fas fa-folder-open mr-1"></i>
                                            Seleccionar imagen
                                        </label>

                                        <input
                                            id="trackingImageFile"
                                            type="file"
                                            class="d-none"
                                            wire:model="image"
                                            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                                        >
                                    </div>

                                    <div class="text-muted small">
                                        JPG o PNG · Máximo 10 MB · Mínimo 256 × 256 px
                                    </div>

                                    <div wire:loading wire:target="image" class="text-primary mt-2">
                                        <i class="fas fa-spinner fa-spin mr-1"></i>
                                        Procesando imagen...
                                    </div>

                                    @error('image')
                                        <div class="text-danger small mt-2">
                                            {{ $message }}
                                        </div>
                                    @enderror
                                </div>

                                @if ($editingImageId && $currentImage?->experiences()->exists())
                                    <small class="text-warning d-block mt-2">
                                        <i class="fas fa-lock mr-1"></i>
                                        Esta imagen está asociada a experiencias AR. Puedes cambiar su nombre, pero no sustituir el archivo.
                                    </small>
                                @endif

                                @if ($editingImageId && !$image)
                                    <small class="text-muted d-block mt-2">
                                        Deja el archivo vacío para conservar la imagen actual.
                                    </small>
                                @endif
                            </div>

                        </div>

                        <div class="modal-footer">
                            <button
                                type="button"
                                class="btn btn-default"
                                wire:click="closeModal"
                            >
                                Cancelar
                            </button>

                            <button
                                type="submit"
                                class="btn btn-primary"
                                wire:loading.attr="disabled"
                                wire:target="save,image"
                            >
                                <span wire:loading.remove wire:target="save">
                                    <i class="fas fa-save mr-1"></i>
                                    Guardar
                                </span>

                                <span wire:loading wire:target="save">
                                    <i class="fas fa-spinner fa-spin mr-1"></i>
                                    Guardando...
                                </span>
                            </button>
                        </div>

                    </form>

                </div>
            </div>
        </div>
    @endif

</div>
