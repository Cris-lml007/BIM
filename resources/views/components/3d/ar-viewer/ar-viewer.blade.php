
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
            --ar-bg: #1b1d22;
            --ar-panel: #25282f;
            --ar-border: #3b404a;
            --ar-text: #e5e7eb;
            --ar-muted: #9299a5;
            --ar-accent: #f59e0b;

            position: fixed;
            inset: 0;
            z-index: 3000;
            width: 100vw;
            height: 100vh;
            height: 100dvh;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            background: var(--ar-bg);
            color: var(--ar-text);
            font-family: inherit;
            font-size: 13px;
        }

        .ar-viewer *,
        .ar-viewer *::before,
        .ar-viewer *::after {
            box-sizing: border-box;
        }

        /* =========================================
           PANTALLA INICIAL
        ========================================= */

        .ar-viewer .ar-welcome {
            flex: 1;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 25px 20px;
            text-align: center;
            background:
                radial-gradient(
                    circle at 50% 35%,
                    #303641 0,
                    #1b1d22 65%
                );
        }

        .ar-viewer .ar-welcome-content {
            width: 100%;
            max-width: 420px;
        }

        .ar-viewer .ar-logo {
            width: 76px;
            height: 76px;
            margin: 0 auto 22px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(245, 158, 11, .25);
            border-radius: 20px;
            background: rgba(245, 158, 11, .12);
            color: var(--ar-accent);
            font-size: 34px;
        }

        .ar-viewer .ar-welcome h1 {
            margin-bottom: 12px;
            color: var(--ar-text);
            font-size: 1.55rem;
            font-weight: 700;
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
            border: 1px solid #d18b0b;
            border-radius: 9px;
            background: #b97708;
            color: white;
            font-weight: 700;
            font-size: 1rem;
            cursor: pointer;
        }

        .ar-viewer .ar-start-button:disabled {
            opacity: .5;
            cursor: not-allowed;
        }

        /* =========================================
           PANTALLA AR
        ========================================= */

        .ar-viewer .ar-camera-screen {
            position: fixed;
            inset: 0;
            z-index: 10;
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            height: 100dvh;
            overflow: hidden;
            background: #000;
        }

        .ar-viewer .ar-camera-container {
            position: absolute;
            inset: 0;
            z-index: 1;
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: #000;
        }

        /*
         * VÍDEO DE MINDAR
         *
         * El vídeo debe permanecer visible detrás del canvas.
         * No utilizar display:none ni visibility:hidden.
         */

        .ar-viewer .ar-camera-container video {
            position: absolute !important;
            inset: 0 !important;
            display: block !important;
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
            object-position: center center !important;
            z-index: 1 !important;
            opacity: 1 !important;
            visibility: visible !important;
            background: #000;
        }

        /*
         * CANVAS THREE.JS
         *
         * El canvas dibuja el modelo sobre el vídeo.
         * Debe tener transparencia real.
         */

        .ar-viewer .ar-camera-container canvas {
            position: absolute !important;
            inset: 0 !important;
            display: block !important;
            width: 100% !important;
            height: 100% !important;
            z-index: 2 !important;
            pointer-events: none !important;
            background: transparent !important;
            opacity: 1 !important;
            visibility: visible !important;
        }

        /* =========================================
           CABECERA
        ========================================= */

        .ar-viewer .ar-camera-header {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            z-index: 20;
            display: flex;
            align-items: center;
            justify-content: space-between;
            min-height: 58px;
            padding:
                max(10px, env(safe-area-inset-top))
                15px
                10px;

            background: linear-gradient(
                to bottom,
                rgba(20, 22, 27, .92),
                rgba(20, 22, 27, .35),
                transparent
            );
        }

        .ar-viewer .ar-camera-header button,
        .ar-viewer .ar-stop-button {
            border: 1px solid rgba(255, 255, 255, .12);
            border-radius: 7px;
            padding: 9px 13px;
            background: rgba(32, 35, 41, .9);
            color: white;
            font-size: 12px;
            cursor: pointer;
        }

        /* =========================================
           PIE DE PANTALLA
        ========================================= */

        .ar-viewer .ar-camera-footer {
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            z-index: 20;
            padding:
                16px
                14px
                max(18px, env(safe-area-inset-bottom));

            text-align: center;

            background: linear-gradient(
                to top,
                rgba(20, 22, 27, .95),
                rgba(20, 22, 27, .65),
                transparent
            );
        }

        .ar-viewer .ar-status {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 9px 14px;
            border: 1px solid rgba(255, 255, 255, .1);
            border-radius: 7px;
            background: rgba(32, 35, 41, .92);
            color: var(--ar-text);
            font-size: .85rem;
        }

        .ar-viewer .ar-hint {
            margin-top: 10px;
            color: #e0e4ed;
            font-size: .82rem;
        }

        .ar-viewer .ar-model-status {
            margin-top: 7px;
            color: var(--ar-muted);
            font-size: .75rem;
        }

        .ar-viewer .ar-stop-button {
            margin-top: 13px;
            min-width: 150px;
        }

        /* =========================================
           OVERLAYS
        ========================================= */

        .ar-viewer .ar-overlay {
            position: fixed;
            inset: 0;
            z-index: 50;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 25px;
            background: rgba(0, 0, 0, .88);
            text-align: center;
        }

        .ar-viewer .ar-overlay-content {
            width: 100%;
            max-width: 380px;
        }

        .ar-viewer .ar-overlay h3 {
            margin-bottom: 12px;
            color: white;
        }

        .ar-viewer .ar-overlay p {
            color: #c1c8d4;
        }

        .ar-viewer .ar-overlay button {
            margin-top: 15px;
            padding: 11px 22px;
            border: 0;
            border-radius: 8px;
            background: #b97708;
            color: white;
            cursor: pointer;
        }

        .ar-viewer .ar-spinner {
            width: 42px;
            height: 42px;
            margin: 0 auto 20px;
            border: 4px solid rgba(255, 255, 255, .2);
            border-top-color: var(--ar-accent);
            border-radius: 50%;
            animation: ar-spin .8s linear infinite;
        }

        @keyframes ar-spin {
            to {
                transform: rotate(360deg);
            }
        }

        /* =========================================
           RESPONSIVE
        ========================================= */

        @media (max-width: 480px) {
            .ar-viewer .ar-welcome h1 {
                font-size: 1.4rem;
            }

            .ar-viewer .ar-camera-header {
                padding-left: 10px;
                padding-right: 10px;
            }

            .ar-viewer .ar-camera-footer {
                padding-left: 10px;
                padding-right: 10px;
            }
        }

        .ar-viewer .d-none {
            display: none !important;
        }
    </style>

    {{-- =========================================
         PANTALLA INICIAL
    ========================================== --}}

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

    {{-- =========================================
         CÁMARA Y VISUALIZACIÓN AR
    ========================================== --}}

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
                <i class="fas fa-stop mr-1"></i>
                Detener cámara
            </button>

        </footer>

    </section>

    {{-- =========================================
         CARGANDO
    ========================================== --}}

    <div class="ar-overlay d-none" data-ar-loading>
        <div class="ar-overlay-content">

            <div class="ar-spinner"></div>

            <h3>
                Preparando realidad aumentada
            </h3>

            <p data-ar-loading-message>
                Preparando experiencia AR...
            </p>

        </div>
    </div>

    {{-- =========================================
         ERROR
    ========================================== --}}

    <div class="ar-overlay d-none" data-ar-error>
        <div class="ar-overlay-content">

            <i class="fas fa-exclamation-triangle fa-3x text-warning mb-3"></i>

            <h3>
                No se pudo iniciar la experiencia
            </h3>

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
