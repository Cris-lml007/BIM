<div>
    <style>
        .ar-experience-modal-body {
            max-height: calc(100vh - 220px);
            overflow-y: auto !important;
            overscroll-behavior: contain;
        }

        .ar-experience-modal-body::-webkit-scrollbar {
            width: 7px;
        }

        .ar-experience-modal-body::-webkit-scrollbar-thumb {
            background: #adb5bd;
            border-radius: 10px;
        }

        @media (max-width: 576px) {
            .ar-experience-modal-body {
                max-height: calc(100vh - 180px);
            }
        }
    </style>
    <div class="container-fluid">

        {{-- ENCABEZADO --}}
        <div class="row mb-3">
            <div class="col-md-8">
                <h4 class="mb-1">
                    <i class="fas fa-vr-cardboard mr-2"></i>
                    Experiencias AR
                </h4>

                <p class="text-muted mb-0">
                    Gestiona las experiencias de realidad aumentada de este proyecto.
                </p>
            </div>

            <div class="col-md-4 text-md-right mt-3 mt-md-0">
                <a href="{{ route('app.project.ar.developer', $project) }}" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i>
                    Crear experiencia
                </a>
            </div>
        </div>

        {{-- MENSAJES --}}
        @if (session()->has('success'))
            <div class="alert alert-success alert-dismissible fade show">
                {{ session('success') }}

                <button type="button" class="close" data-dismiss="alert">
                    <span>&times;</span>
                </button>
            </div>
        @endif

        {{-- FILTROS --}}
        <div class="card card-outline card-primary">
            <div class="card-body">
                <div class="row">

                    <div class="col-md-5">
                        <label>Buscar experiencia</label>

                        <div class="input-group">
                            <div class="input-group-prepend">
                                <span class="input-group-text">
                                    <i class="fas fa-search"></i>
                                </span>
                            </div>

                            <input type="text" class="form-control" placeholder="Nombre de la experiencia..."
                                wire:model.live.debounce.400ms="search">
                        </div>
                    </div>

                    <div class="col-md-3">
                        <label>Estado</label>

                        <select class="form-control" wire:model.live="filterStatus">
                            <option value="">Todos</option>
                            <option value="draft">Borrador</option>
                            <option value="published">Publicada</option>
                        </select>
                    </div>

                    <div class="col-md-3">
                        <label>Visibilidad</label>

                        <select class="form-control" wire:model.live="filterVisibility">
                            <option value="">Todas</option>
                            <option value="private">Privada</option>
                            <option value="public">Pública</option>
                        </select>
                    </div>

                    <div class="col-md-1 d-flex align-items-end">
                        <button class="btn btn-default btn-block" wire:click="$set('search', '')"
                            title="Limpiar búsqueda">
                            <i class="fas fa-eraser"></i>
                        </button>
                    </div>

                </div>
            </div>
        </div>

        {{-- TABLA --}}
        <div class="card">

            <div class="card-header">
                <h3 class="card-title">
                    <i class="fas fa-list mr-1"></i>
                    Experiencias registradas
                </h3>

                <div class="card-tools">
                    <span class="badge badge-secondary">
                        {{ $experiences->total() }} experiencias
                    </span>
                </div>
            </div>

            <div class="card-body p-0 table-responsive">
                <table class="table table-hover table-striped mb-0">

                    <thead>
                        <tr>
                            <th style="width:70px;">Imagen</th>
                            <th>Experiencia</th>
                            <th>Modelo BIM</th>
                            <th>Archivo</th>
                            <th>Visibilidad</th>
                            <th>Estado</th>
                            <th class="text-right">Acciones</th>
                        </tr>
                    </thead>

                    <tbody>
                        @forelse ($experiences as $experience)
                            <tr wire:key="experience-{{ $experience->id }}">

                                <td class="align-middle">
                                    @if ($experience->tracking_image_url ?? false)
                                        <img src="{{ $experience->tracking_image_url }}" alt="Imagen de seguimiento"
                                            class="img-thumbnail" style="width:55px;height:55px;object-fit:cover;">
                                    @else
                                        <div class="bg-light text-muted d-flex align-items-center justify-content-center"
                                            style="width:55px;height:55px;">
                                            <i class="fas fa-image"></i>
                                        </div>
                                    @endif
                                </td>

                                <td class="align-middle">
                                    <strong>{{ $experience->name }}</strong>

                                    <div class="text-muted small">
                                        Creada {{ $experience->created_at?->format('d/m/Y') }}
                                    </div>

                                    <div class="text-muted small">
                                        {{ $experience->trackingImage?->name ?? 'Sin imagen de seguimiento' }}
                                    </div>
                                </td>

                                <td class="align-middle">
                                    {{ $experience->model?->name ?? 'Modelo no disponible' }}
                                </td>

                                <td class="align-middle">
                                    @if ($experience->mind_file && \Illuminate\Support\Facades\Storage::disk('local')->exists($experience->mind_file))
                                        <span class="badge badge-success">
                                            <i class="fas fa-check mr-1"></i>
                                            .mind disponible
                                        </span>
                                    @else
                                        <span class="badge badge-danger">
                                            <i class="fas fa-exclamation-triangle mr-1"></i>
                                            Sin archivo
                                        </span>
                                    @endif
                                </td>

                                <td class="align-middle">
                                    @if ($experience->visibility === 'public')
                                        <span class="badge badge-info">
                                            <i class="fas fa-globe mr-1"></i>
                                            Pública
                                        </span>
                                    @else
                                        <span class="badge badge-secondary">
                                            <i class="fas fa-lock mr-1"></i>
                                            Privada
                                        </span>
                                    @endif
                                </td>

                                <td class="align-middle">
                                    @if ($experience->status === 'published')
                                        <span class="badge badge-success">Publicada</span>
                                    @else
                                        <span class="badge badge-warning">Borrador</span>
                                    @endif
                                </td>

                                <td class="align-middle text-right">
                                    <a href="{{ route('app.project.ar.viewer', [
                                        'project' => $project->id,
                                        'experience' => $experience->id,
                                    ]) }}"
                                        class="btn btn-sm btn-outline-success" title="Vizualizar">
                                        <i class="fas fa-eye"></i>
                                    </a>
                                    <a href="{{ route('app.project.ar.developer', [
                                        'project' => $project->id,
                                        'experience' => $experience->id,
                                    ]) }}"
                                        class="btn btn-sm btn-outline-primary"
                                        title="Editar experiencia en el desarrollador AR">
                                        <i class="fas fa-edit"></i>
                                    </a>
                                    {{-- PUBLICAR / DESPUBLICAR --}}
                                    @if ($experience->status === 'published')
                                        <button type="button" class="btn btn-sm btn-outline-warning"
                                            wire:click="togglePublication({{ $experience->id }})"
                                            wire:confirm="¿Deseas despublicar esta experiencia?" title="Despublicar">
                                            <i class="fas fa-eye-slash"></i>
                                        </button>
                                    @else
                                        <button type="button" class="btn btn-sm btn-outline-success"
                                            wire:click="togglePublication({{ $experience->id }})"
                                            wire:confirm="¿Deseas publicar esta experiencia?" title="Publicar">
                                            <i class="fas fa-globe"></i>
                                        </button>
                                    @endif

                                    {{-- COPIAR URL PÚBLICA --}}
                                    @if ($experience->visibility === 'public' && $experience->status === 'published' && $experience->public_hash)
                                        <button type="button" class="btn btn-sm btn-outline-info"
                                            data-url="{{ route('ar.viewer.public', ['hash' => $experience->public_hash]) }}"
                                            onclick="navigator.clipboard.writeText(this.dataset.url)
                .then(() => alert('URL pública copiada correctamente.'))
                .catch(() => prompt('Copia la URL pública:', this.dataset.url))"
                                            title="Copiar URL pública">
                                            <i class="fas fa-link"></i>
                                        </button>
                                    @endif

                                    <button type="button" class="btn btn-sm btn-outline-danger"
                                        wire:click="delete({{ $experience->id }})"
                                        wire:confirm="¿Eliminar esta experiencia AR y su archivo .mind? Esta acción no se puede deshacer."
                                        title="Eliminar">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </td>

                            </tr>

                        @empty
                            <tr>
                                <td colspan="7" class="text-center py-5">
                                    <i class="fas fa-vr-cardboard fa-3x text-muted mb-3"></i>

                                    <h5>No hay experiencias AR</h5>

                                    <p class="text-muted mb-3">
                                        Todavía no se han registrado experiencias para este proyecto.
                                    </p>

                                    <a href="{{ route('app.project.ar.developer', $project) }}"
                                        class="btn btn-primary btn-sm">
                                        <i class="fas fa-plus mr-1"></i>
                                        Crear primera experiencia
                                    </a>
                                </td>
                            </tr>
                        @endforelse
                    </tbody>

                </table>
            </div>

            @if ($experiences->hasPages())
                <div class="card-footer">
                    {{ $experiences->links() }}
                </div>
            @endif

        </div>
    </div>

    {{-- MODAL BOOTSTRAP --}}

    @if ($showModal)
        <div class="modal fade show" style="display: block; background: rgba(0,0,0,.5); overflow-y: auto;"
            tabindex="-1" role="dialog" aria-modal="true" wire:key="ar-experience-modal">

            <div class="modal-dialog modal-lg" role="document" style="margin-top: 30px; margin-bottom: 30px;">

                <div class="modal-content">

                    <form wire:submit.prevent="save">

                        {{-- CABECERA --}}
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-edit mr-2"></i>
                                Editar experiencia AR
                            </h5>

                            <button type="button" class="close" wire:click="closeModal">
                                <span>&times;</span>
                            </button>
                        </div>

                        {{-- CUERPO CON SCROLL --}}
                        <div class="modal-body ar-experience-modal-body">

                            @php
                                $currentExperience = $editingExperienceId
                                    ? $project
                                        ->arExperiences()
                                        ->with('trackingImage')
                                        ->find($editingExperienceId)
                                    : null;
                            @endphp

                            <h6 class="text-primary mb-3">
                                <i class="fas fa-info-circle mr-1"></i>
                                Información general
                            </h6>

                            <div class="form-group">
                                <label>Nombre de la experiencia</label>

                                <input type="text" class="form-control @error('name') is-invalid @enderror"
                                    wire:model="name">

                                @error('name')
                                    <div class="invalid-feedback">{{ $message }}</div>
                                @enderror
                            </div>

                            <div class="form-group">
                                <label>Imagen de seguimiento</label>

                                <input type="text" class="form-control"
                                    value="{{ $currentExperience?->trackingImage?->name ?? 'Imagen no disponible' }}"
                                    disabled>

                                <small class="form-text text-muted">
                                    Para cambiar esta imagen será necesario generar nuevamente el tracking.
                                </small>
                            </div>

                            <div class="form-group">
                                <label>Modelo BIM</label>


                                <select wire:model="modelId" class="form-control">
                                    <option value="">Seleccionar modelo BIM</option>

                                    @foreach ($availableModels as $model)
                                        <option value="{{ $model['id'] }}">
                                            {{ $model['name'] }}
                                        </option>
                                    @endforeach
                                </select>

                                @if ($availableModels->isEmpty())
                                    <small class="text-danger">
                                        No hay modelos BIM con archivos FRAG disponibles.
                                    </small>
                                @endif

                                @error('modelId')
                                    <div class="invalid-feedback">{{ $message }}</div>
                                @enderror
                            </div>

                            <hr>

                            <h6 class="text-primary mb-3">
                                <i class="fas fa-expand-arrows-alt mr-1"></i>
                                Dimensiones del plano
                            </h6>

                            <div class="row">
                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Ancho (metros)</label>
                                        <input type="number" step="0.0001"
                                            class="form-control @error('planeWidth') is-invalid @enderror"
                                            wire:model="planeWidth">
                                        @error('planeWidth')
                                            <div class="invalid-feedback">{{ $message }}</div>
                                        @enderror
                                    </div>
                                </div>

                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Alto (metros)</label>
                                        <input type="number" step="0.0001"
                                            class="form-control @error('planeHeight') is-invalid @enderror"
                                            wire:model="planeHeight">
                                        @error('planeHeight')
                                            <div class="invalid-feedback">{{ $message }}</div>
                                        @enderror
                                    </div>
                                </div>
                            </div>

                            <hr>

                            <h6 class="text-primary mb-3">
                                <i class="fas fa-arrows-alt mr-1"></i>
                                Posición del modelo
                            </h6>

                            <div class="row">
                                @foreach (['X' => 'positionX', 'Y' => 'positionY', 'Z' => 'positionZ'] as $axis => $field)
                                    <div class="col-md-4">
                                        <div class="form-group">
                                            <label>{{ $axis }}</label>
                                            <input type="number" step="0.001"
                                                class="form-control @error($field) is-invalid @enderror"
                                                wire:model="{{ $field }}">
                                            @error($field)
                                                <div class="invalid-feedback">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>
                                @endforeach
                            </div>

                            <hr>

                            <h6 class="text-primary mb-3">
                                <i class="fas fa-sync-alt mr-1"></i>
                                Rotación del modelo (grados)
                            </h6>

                            <div class="row">
                                @foreach (['X' => 'rotationX', 'Y' => 'rotationY', 'Z' => 'rotationZ'] as $axis => $field)
                                    <div class="col-md-4">
                                        <div class="form-group">
                                            <label>{{ $axis }}</label>
                                            <input type="number" step="0.1"
                                                class="form-control @error($field) is-invalid @enderror"
                                                wire:model="{{ $field }}">
                                            @error($field)
                                                <div class="invalid-feedback">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>
                                @endforeach
                            </div>

                            <div class="form-group">
                                <label>Escala</label>

                                <input type="number" step="0.001"
                                    class="form-control @error('scale') is-invalid @enderror" wire:model="scale">

                                @error('scale')
                                    <div class="invalid-feedback">{{ $message }}</div>
                                @enderror
                            </div>

                            <hr>

                            <h6 class="text-primary mb-3">
                                <i class="fas fa-globe mr-1"></i>
                                Publicación y acceso
                            </h6>

                            <div class="row">
                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Visibilidad</label>

                                        <select class="form-control @error('visibility') is-invalid @enderror"
                                            wire:model="visibility">
                                            <option value="private">Privada</option>
                                            <option value="public">Pública</option>
                                        </select>

                                        @error('visibility')
                                            <div class="invalid-feedback">{{ $message }}</div>
                                        @enderror

                                        <small class="form-text text-muted">
                                            Pública: accesible mediante URL.
                                            Privada: requiere acceso al proyecto.
                                        </small>
                                    </div>
                                </div>

                                <div class="col-md-6">
                                    <div class="form-group">
                                        <label>Estado</label>

                                        <select class="form-control @error('status') is-invalid @enderror"
                                            wire:model="status">
                                            <option value="draft">Borrador</option>
                                            <option value="published">Publicada</option>
                                        </select>

                                        @error('status')
                                            <div class="invalid-feedback">{{ $message }}</div>
                                        @enderror
                                    </div>
                                </div>
                            </div>

                            <div class="alert alert-info mb-0">
                                <i class="fas fa-info-circle mr-1"></i>
                                Los cambios no modifican ni regeneran el archivo .mind.
                            </div>

                        </div>

                        {{-- PIE --}}
                        <div class="modal-footer">
                            <button type="button" class="btn btn-default" wire:click="closeModal">
                                Cancelar
                            </button>

                            <button type="submit" class="btn btn-primary" wire:loading.attr="disabled"
                                wire:target="save">

                                <span wire:loading.remove wire:target="save">
                                    <i class="fas fa-save mr-1"></i>
                                    Guardar cambios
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
