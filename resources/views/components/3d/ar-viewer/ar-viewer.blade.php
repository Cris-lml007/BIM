<div
    class="ar-viewer"
    data-ar-viewer
    data-experience-id="{{ $viewerData['id'] }}"
    data-experience-name="{{ $viewerData['name'] }}"
    data-image-url="{{ $viewerData['image_url'] }}"
    data-mind-url="{{ $viewerData['mind_url'] }}"
    data-frag-url="{{ $viewerData['frag_url'] }}"
    data-plane-width="{{ $viewerData['plane_width'] }}"
    data-plane-height="{{ $viewerData['plane_height'] }}"
    data-position-x="{{ $viewerData['position_x'] }}"
    data-position-y="{{ $viewerData['position_y'] }}"
    data-position-z="{{ $viewerData['position_z'] }}"
    data-rotation-x="{{ $viewerData['rotation_x'] }}"
    data-rotation-y="{{ $viewerData['rotation_y'] }}"
    data-rotation-z="{{ $viewerData['rotation_z'] }}"
    data-scale="{{ $viewerData['scale'] }}"
    wire:ignore.self
>
    <style>
        .ar-viewer {
            position: relative;
            min-height: 100vh;
            background: #10131a;
            color: #fff;
            overflow: hidden;
        }

        .ar-viewer * {
            box-sizing: border-box;
        }

        .ar-viewer .ar-welcome {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 30px 20px;
            text-align: center;
        }

        .ar-viewer .ar-welcome-content {
            width: 100%;
            max-width: 520px;
        }

        .ar-viewer .ar-logo {
            width: 90px;
            height: 90px;
            margin: 0 auto 25px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 24px;
            background: #202735;
            font-size: 40px;
        }

        .ar-viewer .ar-welcome h1 {
            font-size: 1.8rem;
            font-weight: 700;
            margin-bottom: 12px;
        }

        .ar-viewer .ar-welcome p {
            color: #aab3c2;
            line-height: 1.6;
        }

        .ar-viewer .ar-start-button {
            width: 100%;
            max-width: 300px;
            margin-top: 25px;
            padding: 14px 22px;
            border: 0;
            border-radius: 12px;
            background: #5865f2;
            color: white;
            font-weight: 700;
            font-size: 1rem;
            cursor: pointer;
        }

        .ar-viewer .ar-start-button:disabled {
            opacity: .5;
            cursor: not-allowed;
        }

        .ar-viewer .ar-camera-screen {
            position: fixed;
            inset: 0;
            z-index: 10;
            background: #000;
        }

        .ar-viewer .ar-camera-container {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
        }

        .ar-viewer .ar-camera-container video,
        .ar-viewer .ar-camera-container canvas {
            position: absolute !important;
            inset: 0;
            width: 100% !important;
            height: 100% !important;
            object-fit: cover;
        }

        .ar-viewer .ar-camera-header {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            z-index: 20;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: max(16px, env(safe-area-inset-top)) 16px 16px;
            background: linear-gradient(
                to bottom,
                rgba(0, 0, 0, .65),
                transparent
            );
        }

        .ar-viewer .ar-camera-header button,
        .ar-viewer .ar-stop-button {
            border: 0;
            border-radius: 10px;
            padding: 10px 14px;
            background: rgba(20, 25, 35, .85);
            color: white;
            cursor: pointer;
        }

        .ar-viewer .ar-camera-footer {
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            z-index: 20;
            padding: 20px 16px max(20px, env(safe-area-inset-bottom));
            text-align: center;
            background: linear-gradient(
                to top,
                rgba(0, 0, 0, .75),
                transparent
            );
        }

        .ar-viewer .ar-status {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 9px 14px;
            border-radius: 30px;
            background: rgba(0, 0, 0, .65);
            font-size: .9rem;
        }

        .ar-viewer .ar-hint {
            margin-top: 10px;
            color: #e0e4ed;
            font-size: .85rem;
        }

        .ar-viewer .ar-model-status {
            margin-top: 8px;
            color: #aab3c2;
            font-size: .8rem;
        }

        .ar-viewer .ar-overlay {
            position: fixed;
            inset: 0;
            z-index: 50;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 25px;
            background: rgba(0, 0, 0, .82);
            text-align: center;
        }

        .ar-viewer .ar-overlay-content {
            max-width: 380px;
        }

        .ar-viewer .ar-overlay h3 {
            margin-bottom: 12px;
        }

        .ar-viewer .ar-overlay p {
            color: #c1c8d4;
        }

        .ar-viewer .ar-overlay button {
            margin-top: 15px;
            padding: 11px 22px;
            border: 0;
            border-radius: 10px;
            background: #5865f2;
            color: white;
            cursor: pointer;
        }

        .ar-viewer .ar-spinner {
            width: 42px;
            height: 42px;
            margin: 0 auto 20px;
            border: 4px solid rgba(255,255,255,.2);
            border-top-color: #5865f2;
            border-radius: 50%;
            animation: ar-spin .8s linear infinite;
        }

        @keyframes ar-spin {
            to { transform: rotate(360deg); }
        }
    </style>

    {{-- Pantalla inicial --}}
    <section class="ar-welcome" data-ar-welcome>
        <div class="ar-welcome-content">
            <div class="ar-logo">
                <i class="fas fa-cube"></i>
            </div>

            <h1>{{ $viewerData['name'] }}</h1>

            <p>
                Coloca la imagen de seguimiento frente a la cámara
                para visualizar el modelo BIM en realidad aumentada.
            </p>

            <button
                type="button"
                class="ar-start-button"
                data-ar-start
            >
                <i class="fas fa-camera mr-2"></i>
                Iniciar experiencia AR
            </button>

            <div class="mt-4 text-muted small">
                <i class="fas fa-info-circle mr-1"></i>
                Se solicitará permiso para utilizar la cámara.
            </div>
        </div>
    </section>

    {{-- Cámara --}}
    <section class="ar-camera-screen d-none" data-ar-camera>
        <div
            class="ar-camera-container"
            data-ar-container
            wire:ignore
        ></div>

        <header class="ar-camera-header">
            <button type="button" data-ar-exit>
                <i class="fas fa-arrow-left mr-1"></i>
                Salir
            </button>

            <span class="font-weight-bold">
                BIMNova AR
            </span>
        </header>

        <footer class="ar-camera-footer">
            <div class="ar-status" data-ar-status>
                <i class="fas fa-circle-notch"></i>
                <span data-ar-status-text>
                    Preparando cámara...
                </span>
            </div>

            <div class="ar-hint" data-ar-hint>
                Apunta la cámara hacia la imagen de seguimiento.
            </div>

            <div class="ar-model-status" data-ar-model-status>
                Modelo pendiente de carga.
            </div>

            <button
                type="button"
                class="ar-stop-button mt-3"
                data-ar-stop
            >
                Detener cámara
            </button>
        </footer>
    </section>

    {{-- Cargando --}}
    <div class="ar-overlay d-none" data-ar-loading>
        <div class="ar-overlay-content">
            <div class="ar-spinner"></div>

            <h3>Preparando realidad aumentada</h3>

            <p data-ar-loading-message>
                Preparando experiencia AR...
            </p>
        </div>
    </div>

    {{-- Error --}}
    <div class="ar-overlay d-none" data-ar-error>
        <div class="ar-overlay-content">
            <i class="fas fa-exclamation-triangle fa-3x text-warning mb-3"></i>

            <h3>No se pudo iniciar la experiencia</h3>

            <p data-ar-error-message>
                Ha ocurrido un error al iniciar la experiencia AR.
            </p>

            <button type="button" data-ar-retry>
                <i class="fas fa-redo mr-1"></i>
                Intentar nuevamente
            </button>
        </div>
    </div>
</div>
