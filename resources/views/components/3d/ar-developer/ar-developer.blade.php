<div
    data-ar-developer
    data-editing="{{ $isEditing ? 'true' : 'false' }}"
    data-return-url="{{ url('/dashboard/project/' . $project->id . '/ar/experiences') }}"
    class="ar-workspace"
>
    <style>
        .ar-workspace {
            --ar-bg: #1b1d22;
            --ar-panel: #25282f;
            --ar-panel-2: #2d3139;
            --ar-border: #3b404a;
            --ar-text: #e5e7eb;
            --ar-muted: #9299a5;
            --ar-accent: #f59e0b;
            --ar-blue: #3b82f6;

            position: fixed;
            inset: 0;
            z-index: 2000;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            background: var(--ar-bg);
            color: var(--ar-text);
            font-family: inherit;
            font-size: 13px;
        }

        .ar-workspace * {
            box-sizing: border-box;
        }

        .ar-topbar {
            height: 54px;
            min-height: 54px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 0 16px;
            background: #202329;
            border-bottom: 1px solid var(--ar-border);
        }

        .ar-brand {
            display: flex;
            align-items: center;
            gap: 12px;
            min-width: 0;
        }

        .ar-brand-icon {
            width: 34px;
            height: 34px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 8px;
            background: rgba(245, 158, 11, .13);
            color: var(--ar-accent);
            font-size: 17px;
        }

        .ar-brand-title {
            font-size: 14px;
            font-weight: 700;
            line-height: 1.2;
        }

        .ar-brand-subtitle {
            color: var(--ar-muted);
            font-size: 11px;
            margin-top: 2px;
        }

        .ar-topbar-actions {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .ar-topbar .btn {
            font-size: 12px;
            border-radius: 5px;
        }

        .ar-main {
            display: flex;
            flex: 1;
            min-height: 0;
            overflow: hidden;
        }

        .ar-sidebar {
            width: 300px;
            min-width: 300px;
            display: flex;
            flex-direction: column;
            overflow-y: auto;
            overflow-x: hidden;
            background: var(--ar-panel);
            border-right: 1px solid var(--ar-border);
            scrollbar-width: thin;
            scrollbar-color: #4b515d transparent;
        }

        .ar-sidebar-right {
            width: 290px;
            min-width: 290px;
            border-right: 0;
            border-left: 1px solid var(--ar-border);
        }

        .ar-panel-section {
            border-bottom: 1px solid var(--ar-border);
        }

        .ar-panel-heading {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 14px;
            color: #cbd0d8;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
        }

        .ar-panel-content {
            padding: 0 14px 14px;
        }

        .ar-field {
            margin-bottom: 12px;
        }

        .ar-field:last-child {
            margin-bottom: 0;
        }

        .ar-field label {
            display: block;
            margin-bottom: 5px;
            color: #b8bec8;
            font-size: 11px;
            font-weight: 600;
        }

        .ar-workspace .form-control,
        .ar-workspace .custom-select {
            height: 34px;
            padding: 6px 9px;
            border: 1px solid #414752;
            border-radius: 4px;
            background-color: #1e2127;
            color: var(--ar-text);
            font-size: 12px;
            box-shadow: none;
        }

        .ar-workspace .form-control:focus,
        .ar-workspace .custom-select:focus {
            border-color: var(--ar-accent);
            outline: 0;
            box-shadow: 0 0 0 2px rgba(245, 158, 11, .12);
        }

        .ar-workspace .form-control:disabled,
        .ar-workspace .custom-select:disabled {
            background-color: #292d34;
            color: #8c929d;
            cursor: not-allowed;
        }

        .ar-field-help {
            margin-top: 5px;
            color: var(--ar-muted);
            font-size: 10px;
            line-height: 1.4;
        }

        .ar-row {
            display: flex;
            gap: 8px;
        }

        .ar-row > * {
            flex: 1;
            min-width: 0;
        }

        .ar-workspace .input-group-text {
            padding: 5px 8px;
            border-color: #414752;
            background: #30343c;
            color: #aeb5c0;
            font-size: 11px;
        }

        .ar-viewport {
            position: relative;
            display: flex;
            flex: 1;
            min-width: 0;
            min-height: 0;
            overflow: hidden;
            background: #20242b;
        }

        [data-ar-canvas] {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: #20242b;
        }

        [data-ar-canvas] canvas {
            display: block;
            width: 100%;
            height: 100%;
        }

        .ar-viewport-toolbar {
            position: absolute;
            top: 14px;
            left: 50%;
            z-index: 5;
            display: flex;
            align-items: center;
            gap: 5px;
            padding: 5px;
            transform: translateX(-50%);
            border: 1px solid rgba(255,255,255,.1);
            border-radius: 7px;
            background: rgba(32,35,41,.92);
            box-shadow: 0 5px 18px rgba(0,0,0,.25);
            backdrop-filter: blur(10px);
        }

        .ar-viewport-toolbar .btn {
            min-width: 34px;
            height: 32px;
            padding: 5px 9px;
            border: 1px solid transparent;
            color: #cbd0d8;
            font-size: 12px;
        }

        .ar-viewport-toolbar .btn:hover,
        .ar-viewport-toolbar .btn.active {
            border-color: rgba(245,158,11,.4);
            background: rgba(245,158,11,.16);
            color: #ffc45c;
        }

        .ar-viewport-label {
            position: absolute;
            top: 14px;
            left: 14px;
            z-index: 4;
            padding: 7px 10px;
            border: 1px solid rgba(255,255,255,.08);
            border-radius: 5px;
            background: rgba(32,35,41,.8);
            color: #cbd0d8;
            font-size: 10px;
            pointer-events: none;
        }

        .ar-viewport-help {
            position: absolute;
            bottom: 14px;
            left: 14px;
            z-index: 4;
            padding: 7px 10px;
            border-radius: 5px;
            background: rgba(32,35,41,.8);
            color: #9ca3af;
            font-size: 10px;
            pointer-events: none;
        }

        .ar-transform-group {
            margin-bottom: 14px;
        }

        .ar-transform-title {
            margin-bottom: 7px;
            color: #aeb5c0;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: .05em;
        }

        .ar-axis-row {
            display: grid;
            grid-template-columns: 20px 1fr 1fr 1fr;
            gap: 5px;
            align-items: center;
            margin-bottom: 5px;
        }

        .ar-axis-label {
            font-size: 11px;
            font-weight: 700;
            text-align: center;
        }

        .ar-axis-x { color: #f87171; }
        .ar-axis-y { color: #4ade80; }
        .ar-axis-z { color: #60a5fa; }

        .ar-axis-row .form-control {
            width: 100%;
            height: 30px;
            padding: 4px 5px;
            text-align: center;
            font-size: 11px;
        }

        .ar-statusbar {
            height: 30px;
            min-height: 30px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 0 12px;
            border-top: 1px solid var(--ar-border);
            background: #202329;
            color: var(--ar-muted);
            font-size: 10px;
        }

        .ar-status-left,
        .ar-status-right {
            display: flex;
            align-items: center;
            gap: 14px;
            min-width: 0;
        }

        .ar-status-indicator {
            display: inline-block;
            width: 7px;
            height: 7px;
            margin-right: 5px;
            border-radius: 50%;
            background: #22c55e;
        }

        .ar-workspace .btn-primary {
            border-color: #b97708;
            background: #b97708;
        }

        .ar-workspace .btn-primary:hover {
            border-color: #d18b0b;
            background: #d18b0b;
        }

        .ar-workspace .btn-outline-light {
            border-color: #4b515d;
            color: #cbd0d8;
        }

        .ar-workspace .btn-outline-light:hover {
            background: #3a404a;
            color: white;
        }

        .ar-save-button {
            min-width: 145px;
            font-weight: 600;
        }

        .ar-progress {
            height: 3px;
            margin: 0;
            border-radius: 0;
            background: #363b44;
        }

        .ar-progress .progress-bar {
            background: var(--ar-accent);
        }

        .ar-empty-model {
            padding: 10px;
            border: 1px dashed #555d69;
            border-radius: 5px;
            color: #aeb5c0;
            font-size: 11px;
            line-height: 1.5;
        }

        .ar-visibility {
            display: flex;
            gap: 7px;
        }

        .ar-visibility label {
            flex: 1;
            margin: 0;
            padding: 8px;
            border: 1px solid #414752;
            border-radius: 4px;
            background: #1e2127;
            text-align: center;
            cursor: pointer;
        }

        .ar-visibility input {
            margin-right: 5px;
        }

        .ar-visibility label:has(input:checked) {
            border-color: var(--ar-accent);
            background: rgba(245,158,11,.1);
            color: #ffc45c;
        }

        .ar-image-locked {
            display: block;
            margin-top: 5px;
            color: #d5a84d;
            font-size: 10px;
        }

        @media (max-width: 1100px) {
            .ar-sidebar {
                width: 260px;
                min-width: 260px;
            }

            .ar-sidebar-right {
                width: 250px;
                min-width: 250px;
            }
        }

        @media (max-width: 800px) {
            .ar-sidebar {
                width: 220px;
                min-width: 220px;
            }

            .ar-sidebar-right {
                width: 220px;
                min-width: 220px;
            }

            .ar-brand-subtitle {
                display: none;
            }
        }

        @media (max-width: 650px) {
            .ar-main {
                position: relative;
            }

            .ar-sidebar {
                position: absolute;
                top: 0;
                bottom: 0;
                left: 0;
                z-index: 10;
                width: min(82vw, 300px);
                min-width: 0;
                box-shadow: 5px 0 20px rgba(0,0,0,.3);
            }

            .ar-sidebar-right {
                right: 0;
                left: auto;
                border-right: 0;
                border-left: 1px solid var(--ar-border);
                box-shadow: -5px 0 20px rgba(0,0,0,.3);
            }

            .ar-viewport-toolbar {
                top: 10px;
            }

            .ar-brand-title {
                font-size: 12px;
            }

            .ar-topbar {
                padding: 0 8px;
            }

            .ar-save-button {
                min-width: 0;
            }
        }
    </style>

    {{-- =====================================================
         BARRA SUPERIOR
    ====================================================== --}}
    <header class="ar-topbar">
        <div class="ar-brand">
            <div class="ar-brand-icon">
                <i class="fas fa-cubes"></i>
            </div>

            <div>
                <div class="ar-brand-title">
                    Desarrollador AR
                    @if(!empty($editingExperienceId))
                        <span class="badge badge-warning ml-1">Edición</span>
                    @else
                        <span class="badge badge-success ml-1">Nueva experiencia</span>
                    @endif
                </div>

                <div class="ar-brand-subtitle">
                    {{ $project->name ?? 'Proyecto BIMNova' }}
                </div>
            </div>
        </div>

        <div class="ar-topbar-actions">
            <a
                href="{{ url('dashboard/project/' . $project->id . '/ar/experiences') }}"
                class="btn btn-sm btn-outline-light"
            >
                <i class="fas fa-arrow-left mr-1"></i>
                <span class="d-none d-sm-inline">Volver</span>
            </a>

            <button
                type="button"
                class="btn btn-sm btn-primary ar-save-button"
                data-save-experience
            >
                <i class="fas fa-save mr-1"></i>
                {{ !empty($editingExperienceId) ? 'Guardar cambios' : 'Crear experiencia' }}
            </button>
        </div>
    </header>

    {{-- =====================================================
         ÁREA DE TRABAJO
    ====================================================== --}}
    <main class="ar-main">

        {{-- PANEL IZQUIERDO --}}
        <aside class="ar-sidebar">

            {{-- Experiencia --}}
            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-file-alt mr-2"></i>Experiencia</span>
                </div>

                <div class="ar-panel-content">
                    <div class="ar-field">
                        <label for="ar-experience-name">Nombre de la experiencia</label>
                        <input
                            id="ar-experience-name"
                            type="text"
                            class="form-control"
                            wire:model="name"
                            placeholder="Ej. Maqueta arquitectónica"
                        >
                    </div>

                    <div class="ar-field">
                        <label for="ar-visibility">Visibilidad</label>

                        <select
                            id="ar-visibility"
                            class="form-control"
                            wire:model="visibility"
                        >
                            <option value="private">Privada</option>
                            <option value="public">Pública</option>
                        </select>

                        <div class="ar-field-help">
                            Las experiencias privadas requieren permisos del proyecto.
                        </div>
                    </div>
                </div>
            </section>

            {{-- Imagen de seguimiento --}}
            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-image mr-2"></i>Imagen de seguimiento</span>
                </div>

                <div class="ar-panel-content">
                    <div class="ar-field">
                        <label for="ar-tracking-image">Imagen</label>

<select
    class="form-control"
    data-tracking-image
    wire:model="trackingImageId"
>
    @foreach($this->trackingImages as $image)
        <option
            value="{{ $image->id }}"
            data-image-url="{{ $image->image_url }}"
        >
            {{ $image->name }}
        </option>
    @endforeach
</select>

                        @if(!empty($editingExperienceId))
                            <small class="ar-image-locked">
                                <i class="fas fa-lock mr-1"></i>
                                Imagen bloqueada durante la edición para conservar el archivo MindAR.
                            </small>
                        @else
                            <div class="ar-field-help">
                                Esta imagen será utilizada para reconocer la superficie en el dispositivo.
                            </div>
                        @endif
                    </div>
                </div>
            </section>

            {{-- Modelo BIM --}}
            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-cube mr-2"></i>Modelo BIM</span>
                </div>

                <div class="ar-panel-content">
                    <div class="ar-field">
                        <label for="ar-bim-model">Modelo 3D</label>

                        <select
                            id="ar-bim-model"
                            class="form-control"
                            data-bim-model
                            wire:model="modelId"
                        >
                            <option value="">Seleccionar modelo...</option>

                            @foreach($this->availableModels as $model)
                                <option
                                    value="{{ $model['id'] }}"
                                    data-frag-url="{{ $model['frag_url'] }}"
                                >
                                    {{ $model['name'] }}
                                </option>
                            @endforeach
                        </select>
                    </div>

                    @if($this->availableModels->isEmpty())
                        <div class="ar-empty-model">
                            <i class="fas fa-exclamation-triangle mr-1"></i>
                            No hay modelos BIM con archivos FRAG disponibles en este proyecto.
                        </div>
                    @endif
                </div>
            </section>

            {{-- Dimensiones --}}
            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-ruler-combined mr-2"></i>Superficie de seguimiento</span>
                </div>

                <div class="ar-panel-content">
                    <div class="ar-row">
                        <div class="ar-field">
                            <label for="ar-plane-width">Ancho (m)</label>
                            <input
                                id="ar-plane-width"
                                type="number"
                                min="0.001"
                                step="0.001"
                                class="form-control"
                                data-plane-width
                                wire:model="planeWidth"
                            >
                        </div>

                        <div class="ar-field">
                            <label for="ar-plane-height">Alto (m)</label>
                            <input
                                id="ar-plane-height"
                                type="number"
                                min="0.001"
                                step="0.001"
                                class="form-control"
                                data-plane-height
                                wire:model="planeHeight"
                            >
                        </div>
                    </div>

                    <div class="ar-field-help">
                        Dimensiones físicas de la imagen impresa o superficie que se reconocerá.
                    </div>
                </div>
            </section>

            {{-- Generación MindAR --}}
            @if(empty($editingExperienceId))
                <section class="ar-panel-section">
                    <div class="ar-panel-heading">
                        <span><i class="fas fa-microchip mr-2"></i>Seguimiento AR</span>
                    </div>

                    <div class="ar-panel-content">
                        <div class="ar-field-help">
                            Al crear la experiencia se generará automáticamente el archivo
                            <strong>.mind</strong> a partir de la imagen seleccionada.
                        </div>

                        <div class="progress ar-progress mt-3 d-none" data-progress>
                            <div
                                class="progress-bar"
                                role="progressbar"
                                data-progress-bar
                                style="width: 0%"
                                aria-valuenow="0"
                                aria-valuemin="0"
                                aria-valuemax="100"
                            ></div>
                        </div>
                    </div>
                </section>
            @endif

        </aside>

        {{-- VIEWPORT CENTRAL --}}
        <section class="ar-viewport">

            <div class="ar-viewport-label">
                <i class="fas fa-cube mr-1"></i>
                VIEWPORT 3D
            </div>

            <div class="ar-viewport-toolbar">
                <button
                    type="button"
                    class="btn btn-sm btn-outline-light active"
                    data-transform-mode="translate"
                    title="Mover (G)"
                >
                    <i class="fas fa-arrows-alt"></i>
                </button>

                <button
                    type="button"
                    class="btn btn-sm btn-outline-light"
                    data-transform-mode="rotate"
                    title="Rotar (R)"
                >
                    <i class="fas fa-sync-alt"></i>
                </button>

                <button
                    type="button"
                    class="btn btn-sm btn-outline-light"
                    data-transform-mode="scale"
                    title="Escalar (S)"
                >
                    <i class="fas fa-expand-alt"></i>
                </button>
            </div>

            <div
                data-ar-canvas
                wire:ignore
            ></div>

            <div class="ar-viewport-help">
                <i class="fas fa-mouse mr-1"></i>
                Arrastrar para orbitar · Rueda para zoom · Gizmo para transformar
            </div>
        </section>

        {{-- PANEL DERECHO --}}
        <aside class="ar-sidebar ar-sidebar-right">

            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-sliders-h mr-2"></i>Transformaciones</span>
                </div>

                <div class="ar-panel-content">

                    {{-- Posición --}}
                    <div class="ar-transform-group">
                        <div class="ar-transform-title">
                            <i class="fas fa-arrows-alt mr-1"></i>
                            Posición
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-x">X</span>
                            <input
                                type="number"
                                step="0.01"
                                class="form-control"
                                data-transform="positionX"
                                value="{{ $positionX }}"
                                title="Posición X"
                            >
                            <span></span>
                            <span></span>
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-y">Y</span>
                            <input
                                type="number"
                                step="0.01"
                                class="form-control"
                                data-transform="positionY"
                                value="{{ $positionY }}"
                                title="Posición Y"
                            >
                            <span></span>
                            <span></span>
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-z">Z</span>
                            <input
                                type="number"
                                step="0.01"
                                class="form-control"
                                data-transform="positionZ"
                                value="{{ $positionZ }}"
                                title="Posición Z"
                            >
                            <span></span>
                            <span></span>
                        </div>
                    </div>

                    {{-- Rotación --}}
                    <div class="ar-transform-group">
                        <div class="ar-transform-title">
                            <i class="fas fa-sync-alt mr-1"></i>
                            Rotación (°)
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-x">X</span>
                            <input
                                type="number"
                                step="1"
                                class="form-control"
                                data-transform="rotationX"
                                value="{{ $rotationX }}"
                                title="Rotación X"
                            >
                            <span></span>
                            <span></span>
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-y">Y</span>
                            <input
                                type="number"
                                step="1"
                                class="form-control"
                                data-transform="rotationY"
                                value="{{ $rotationY }}"
                                title="Rotación Y"
                            >
                            <span></span>
                            <span></span>
                        </div>

                        <div class="ar-axis-row">
                            <span class="ar-axis-label ar-axis-z">Z</span>
                            <input
                                type="number"
                                step="1"
                                class="form-control"
                                data-transform="rotationZ"
                                value="{{ $rotationZ }}"
                                title="Rotación Z"
                            >
                            <span></span>
                            <span></span>
                        </div>
                    </div>

                    {{-- Escala --}}
                    <div class="ar-transform-group">
                        <div class="ar-transform-title">
                            <i class="fas fa-expand-alt mr-1"></i>
                            Escala
                        </div>

                        <div class="ar-field">
                            <input
                                type="number"
                                min="0.001"
                                step="0.01"
                                class="form-control"
                                data-transform="scale"
                                value="{{ $scale }}"
                            >
                        </div>
                    </div>

                </div>
            </section>

            <section class="ar-panel-section">
                <div class="ar-panel-heading">
                    <span><i class="fas fa-info-circle mr-2"></i>Información</span>
                </div>

                <div class="ar-panel-content">
                    <div class="ar-field-help">
                        <p class="mb-2">
                            <strong class="text-light">Mover:</strong>
                            modifica la posición del modelo en el espacio.
                        </p>

                        <p class="mb-2">
                            <strong class="text-light">Rotar:</strong>
                            ajusta la orientación del modelo.
                        </p>

                        <p class="mb-0">
                            <strong class="text-light">Escalar:</strong>
                            cambia el tamaño del modelo.
                        </p>
                    </div>
                </div>
            </section>

        </aside>
    </main>

    {{-- =====================================================
         BARRA DE ESTADO
    ====================================================== --}}
    <footer class="ar-statusbar">
        <div class="ar-status-left">
            <span>
                <span class="ar-status-indicator"></span>
                BIMNova AR
            </span>

            <span data-status>
                Inicializando editor...
            </span>
        </div>

        <div class="ar-status-right">
            <span class="d-none d-sm-inline">
                {{ !empty($editingExperienceId) ? 'Modo edición' : 'Modo creación' }}
            </span>

            <span>
                <i class="fas fa-cube mr-1"></i>
                3D
            </span>
        </div>
    </footer>

    @if (session()->has('success'))
        <div class="position-fixed" style="right:20px;top:70px;z-index:2100;">
            <div class="alert alert-success shadow-sm mb-0">
                <i class="fas fa-check-circle mr-1"></i>
                {{ session('success') }}
            </div>
        </div>
    @endif

    @if (session()->has('error'))
        <div class="position-fixed" style="right:20px;top:70px;z-index:2100;">
            <div class="alert alert-danger shadow-sm mb-0">
                <i class="fas fa-exclamation-circle mr-1"></i>
                {{ session('error') }}
            </div>
        </div>
    @endif
</div>
