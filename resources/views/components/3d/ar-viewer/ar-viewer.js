
function initARViewer(root) {
    if (!root || root.dataset.arViewerInitialized === 'true') {
        return () => {};
    }

    root.dataset.arViewerInitialized = 'true';

    console.log('[AR Viewer] Inicializando...', root);

    // =========================================================
    // DEPENDENCIAS
    // =========================================================

    const THREE = window.THREE;
    const OBC = window.OBC;
    const MindARThree = window.MindARThree;

    // =========================================================
    // ESTADO
    // =========================================================

    let components = null;
    let fragments = null;
    let mindarThree = null;

    let renderer = null;
    let scene = null;
    let camera = null;
    let anchor = null;

    let coordinateRoot = null;
    let modelRoot = null;
    let loadedModel = null;

    let initialized = false;
    let initializing = false;
    let starting = false;
    let running = false;
    let disposed = false;
    let cameraStarted = false;

    let loadingModel = false;
    let modelAttached = false;

    let activeFragmentId = null;
    let workerBlobUrl = null;
    let resizeObserver = null;

    let fragmentsDiagnosticDone = false;
    let fragmentsUpdateErrorLogged = false;
    let renderErrorLogged = false;

    // =========================================================
    // DOM
    // =========================================================

    const startButton = root.querySelector('[data-ar-start]');
    const welcomeScreen = root.querySelector('[data-ar-welcome]');
    const cameraScreen = root.querySelector('[data-ar-camera]');
    const cameraContainer = root.querySelector('[data-ar-container]');

    const exitButton = root.querySelector('[data-ar-exit]');
    const stopButton = root.querySelector('[data-ar-stop]');
    const retryButton = root.querySelector('[data-ar-retry]');

    const loadingOverlay = root.querySelector('[data-ar-loading]');
    const errorOverlay = root.querySelector('[data-ar-error]');

    const statusElement = root.querySelector('[data-ar-status]');
    const statusText = root.querySelector('[data-ar-status-text]');
    const hintElement = root.querySelector('[data-ar-hint]');
    const modelStatus = root.querySelector('[data-ar-model-status]');

    const experienceData = {
        id: root.dataset.experienceId,
        name: root.dataset.experienceName || 'Experiencia AR',

        imageUrl: root.dataset.imageUrl,
        mindUrl: root.dataset.mindUrl,
        fragUrl: root.dataset.fragUrl,

        planeWidth: Number(root.dataset.planeWidth),
        planeHeight: Number(root.dataset.planeHeight),

        position: {
            x: Number(root.dataset.positionX),
            y: Number(root.dataset.positionY),
            z: Number(root.dataset.positionZ),
        },

        rotation: {
            x: Number(root.dataset.rotationX),
            y: Number(root.dataset.rotationY),
            z: Number(root.dataset.rotationZ),
        },

        scale: Number(root.dataset.scale),
    };

    // =========================================================
    // INTERFAZ
    // =========================================================

    function setStatus(message, type = 'info') {
        if (statusText) {
            statusText.textContent = message;
        }

        if (!statusElement) return;

        statusElement.classList.remove(
            'text-success',
            'text-danger',
            'text-warning',
            'text-info',
            'text-muted'
        );

        const classes = {
            success: 'text-success',
            error: 'text-danger',
            warning: 'text-warning',
            info: 'text-info',
            muted: 'text-muted',
        };

        statusElement.classList.add(classes[type] || classes.info);
    }

    function setModelStatus(message) {
        if (modelStatus) {
            modelStatus.textContent = message;
        }
    }

    function showLoading(message = 'Preparando experiencia AR...') {
        if (!loadingOverlay) return;

        loadingOverlay.classList.remove('d-none');

        const element = loadingOverlay.querySelector(
            '[data-ar-loading-message]'
        );

        if (element) {
            element.textContent = message;
        }
    }

    function hideLoading() {
        loadingOverlay?.classList.add('d-none');
    }

    function showError(message) {
        hideLoading();

        if (errorOverlay) {
            errorOverlay.classList.remove('d-none');

            const element = errorOverlay.querySelector(
                '[data-ar-error-message]'
            );

            if (element) {
                element.textContent = message;
            }
        }

        setStatus(message, 'error');
    }

    function hideError() {
        errorOverlay?.classList.add('d-none');
    }

    function setTargetState(found) {
        if (found) {
            setStatus('Imagen reconocida.', 'success');

            if (hintElement) {
                hintElement.textContent =
                    'Mantén la imagen dentro de la cámara.';
            }
        } else {
            setStatus('Buscando imagen de seguimiento...', 'info');

            if (hintElement) {
                hintElement.textContent =
                    'Apunta la cámara hacia la imagen de seguimiento.';
            }
        }
    }

    // =========================================================
    // VALIDACIÓN
    // =========================================================

    function validateDependencies() {
        if (!THREE || !OBC) {
            throw new Error(
                'No se encontraron las dependencias Three.js y OBC.'
            );
        }

        if (!MindARThree) {
            throw new Error(
                'MindARThree no está disponible. Revisa su importación en app.js.'
            );
        }

        if (!cameraContainer) {
            throw new Error(
                'No se encontró el contenedor de la cámara AR.'
            );
        }

        if (!experienceData.mindUrl || !experienceData.fragUrl) {
            throw new Error(
                'La experiencia no tiene todos sus archivos.'
            );
        }

        if (
            !Number.isFinite(experienceData.planeWidth) ||
            experienceData.planeWidth <= 0
        ) {
            throw new Error('El ancho de la imagen no es válido.');
        }

        if (
            !Number.isFinite(experienceData.planeHeight) ||
            experienceData.planeHeight <= 0
        ) {
            throw new Error('La altura de la imagen no es válida.');
        }

        if (
            !Number.isFinite(experienceData.scale) ||
            experienceData.scale <= 0
        ) {
            throw new Error('La escala del modelo no es válida.');
        }

        const coordinates = [
            experienceData.position.x,
            experienceData.position.y,
            experienceData.position.z,
            experienceData.rotation.x,
            experienceData.rotation.y,
            experienceData.rotation.z,
        ];

        if (!coordinates.every(Number.isFinite)) {
            throw new Error(
                'La posición o rotación del modelo no es válida.'
            );
        }

        if (!startButton) {
            throw new Error(
                'No se encontró el botón para iniciar la experiencia.'
            );
        }
    }

    // =========================================================
    // DIAGNÓSTICO DE FRAGMENTS
    // =========================================================

    function getObjectProperties(object) {
        if (!object) return null;

        return {
            constructor: object.constructor?.name,
            properties: Object.keys(object),
            prototypeMethods: Object.getOwnPropertyNames(
                Object.getPrototypeOf(object) || {}
            ),
        };
    }

    function diagnoseFragments() {
        if (
            fragmentsDiagnosticDone ||
            !fragments ||
            !loadedModel
        ) {
            return;
        }

        fragmentsDiagnosticDone = true;

        const object3D = loadedModel.object;
        const tiles = loadedModel.tiles;

        const diagnostic = {
            model: {
                id: loadedModel.modelId,
                properties: Object.keys(loadedModel),
                constructor: loadedModel.constructor?.name,
            },

            object: {
                constructor: object3D?.constructor?.name,
                type: object3D?.type,
                visible: object3D?.visible,
                children: object3D?.children?.length,
                position: object3D?.position?.toArray(),
                rotation: object3D?.rotation?.toArray(),
                scale: object3D?.scale?.toArray(),
                parent: object3D?.parent?.name,

                childrenDetails: object3D?.children?.map(
                    (child, index) => ({
                        index,
                        type: child.type,
                        name: child.name,
                        visible: child.visible,
                        isMesh: child.isMesh,
                        isGroup: child.isGroup,
                        children: child.children?.length,
                        geometry: child.geometry?.type,
                        material: child.material?.type,
                        position: child.position?.toArray(),
                        scale: child.scale?.toArray(),
                    })
                ),
            },

            tiles: {
                ...getObjectProperties(tiles),
                size: tiles?.size,
                length: tiles?.length,
            },

            fragmentsCore: getObjectProperties(fragments.core),

            renderer: {
                calls: renderer?.info?.render?.calls,
                triangles: renderer?.info?.render?.triangles,
                points: renderer?.info?.render?.points,
                lines: renderer?.info?.render?.lines,
                geometries: renderer?.info?.memory?.geometries,
                textures: renderer?.info?.memory?.textures,
            },

            scene: scene?.children?.map(child => ({
                name: child.name,
                type: child.type,
                visible: child.visible,
                children: child.children?.length,
            })),

            camera: {
                type: camera?.type,
                position: camera?.position?.toArray(),
                near: camera?.near,
                far: camera?.far,
                fov: camera?.fov,
            },

            anchor: {
                visible: anchor?.group?.visible,
                children: anchor?.group?.children?.length,
            },

            coordinateRoot: {
                position: coordinateRoot?.position?.toArray(),
                rotation: coordinateRoot?.rotation?.toArray(),
                scale: coordinateRoot?.scale?.toArray(),
            },

            modelRoot: {
                visible: modelRoot?.visible,
                position: modelRoot?.position?.toArray(),
                rotation: modelRoot?.rotation?.toArray(),
                scale: modelRoot?.scale?.toArray(),
            },
        };

        console.log(
            '[AR Viewer] FRAGMENTS RENDER DIAGNÓSTICO:',
            JSON.stringify(diagnostic, null, 2)
        );
    }

    // =========================================================
    // FRAGMENTS
    // =========================================================

    async function initializeFragments() {
        components = new OBC.Components();

        await components.init();

        if (disposed) {
            throw new Error(
                'El visualizador fue cerrado durante la inicialización.'
            );
        }

        fragments = components.get(OBC.FragmentsManager);

        const workerUrl =
            'https://thatopen.github.io/engine_fragment/resources/worker.mjs';

        console.log(
            '[AR Viewer] Descargando worker de Fragments...'
        );

        const response = await fetch(workerUrl);

        if (!response.ok) {
            throw new Error(
                'No se pudo descargar el worker de Fragments.'
            );
        }

        const workerBlob = await response.blob();

        workerBlobUrl = URL.createObjectURL(workerBlob);

        await fragments.init(workerBlobUrl);

        if (disposed) {
            throw new Error(
                'El visualizador fue cerrado durante la inicialización.'
            );
        }

        fragments.list.onItemSet.add(({ value }) => {
            if (
                disposed ||
                !value ||
                value.modelId !== activeFragmentId
            ) {
                return;
            }

            try {
                if (loadedModel === value && modelAttached) {
                    return;
                }

                console.log(
                    '[AR Viewer] Modelo detectado mediante onItemSet.'
                );

                attachLoadedModel(value);

            } catch (error) {
                console.error(
                    '[AR Viewer] Error preparando el modelo:',
                    error
                );

                setModelStatus(
                    'Error preparando el modelo BIM.'
                );

                showError(
                    'El modelo se descargó, pero no pudo prepararse.'
                );
            }
        });

        console.log('[AR Viewer] Fragments inicializado.');
    }

    function attachLoadedModel(model) {
        console.log(
            '[AR Viewer] ATTACH: función ejecutada',
            model
        );

        if (!modelRoot || !camera) {
            throw new Error(
                'El ancla del modelo todavía no está preparada.'
            );
        }

        if (loadedModel === model && modelAttached) {
            console.log(
                '[AR Viewer] El modelo ya estaba adjuntado.'
            );

            return;
        }

        loadedModel = model;

        const object3D = loadedModel.object;

        if (!object3D?.isObject3D) {
            throw new Error(
                'Fragments no devolvió un THREE.Object3D válido.'
            );
        }

        // That Open utiliza la cámara de Three.js para
        // gestionar la visibilidad y actualización del modelo.
        loadedModel.useCamera(camera);

        if (object3D.parent !== modelRoot) {
            modelRoot.add(object3D);
        }

        modelAttached = true;

        modelRoot.updateMatrixWorld(true);

        console.log('[AR Viewer] Modelo adjuntado:', {
            modelId: loadedModel.modelId,
            objectType: object3D.type,
            visible: object3D.visible,
            parent: object3D.parent?.name,
            children: object3D.children.length,
        });

        // Preparar actualización inicial de Fragments.
        fragments.core.update(true);

        setModelStatus('Modelo BIM cargado.');

        console.log('[AR Viewer] ATTACH completado.');
    }

    // =========================================================
    // MINDAR
    // =========================================================

    async function initializeMindAR() {
        if (initialized) return;

        if (initializing) {
            throw new Error(
                'El visualizador todavía se está inicializando.'
            );
        }

        initializing = true;

        try {
            validateDependencies();

            mindarThree = new MindARThree({
                container: cameraContainer,
                imageTargetSrc: experienceData.mindUrl,
                maxTrack: 1,

                uiLoading: 'no',
                uiScanning: 'no',
                uiError: 'no',
            });

            renderer = mindarThree.renderer;
            scene = mindarThree.scene;
            camera = mindarThree.camera;

            renderer.setPixelRatio(
                Math.min(window.devicePixelRatio || 1, 2)
            );

            renderer.setClearColor(0x000000, 0);

            scene.add(
                new THREE.HemisphereLight(
                    0xffffff,
                    0x777777,
                    2
                )
            );

            const directionalLight = new THREE.DirectionalLight(
                0xffffff,
                2
            );

            directionalLight.position.set(1, 3, 2);

            scene.add(directionalLight);

            // Crear el anchor de MindAR.
            anchor = mindarThree.addAnchor(0);

            // Conversión del sistema de coordenadas del editor.
            coordinateRoot = new THREE.Group();

            coordinateRoot.name = 'ARCoordinateRoot';

            coordinateRoot.rotation.x = Math.PI / 2;

            coordinateRoot.scale.setScalar(
                1 / experienceData.planeWidth
            );

            anchor.group.add(coordinateRoot);

            // Grupo que contiene el modelo BIM.
            modelRoot = new THREE.Group();

            modelRoot.name = 'ARExperienceModel';

            modelRoot.position.set(
                experienceData.position.x,
                experienceData.position.y,
                experienceData.position.z
            );

            modelRoot.rotation.set(
                THREE.MathUtils.degToRad(
                    experienceData.rotation.x
                ),
                THREE.MathUtils.degToRad(
                    experienceData.rotation.y
                ),
                THREE.MathUtils.degToRad(
                    experienceData.rotation.z
                )
            );

            // Se conserva la escala configurada en la experiencia.
            modelRoot.scale.setScalar(
                experienceData.scale
            );

            coordinateRoot.add(modelRoot);

            // Eventos de seguimiento de imagen.
            anchor.onTargetFound = () => {
                console.log('[AR Viewer] TARGET ENCONTRADO:', {
                    anchorVisible: anchor.group.visible,
                    modelRootVisible: modelRoot.visible,
                    modelVisible: loadedModel?.object?.visible,
                    modelChildren: loadedModel?.object?.children?.length,
                });

                setTargetState(true);
            };

            anchor.onTargetLost = () => {
                console.log('[AR Viewer] TARGET PERDIDO:', {
                    anchorVisible: anchor.group.visible,
                    modelRootVisible: modelRoot.visible,
                    modelVisible: loadedModel?.object?.visible,
                });

                setTargetState(false);
            };

            await initializeFragments();

            if (disposed) {
                throw new Error(
                    'El visualizador fue cerrado.'
                );
            }

            initialized = true;

            console.log(
                '[AR Viewer] MindAR y Fragments preparados.'
            );

        } finally {
            initializing = false;
        }
    }

    // =========================================================
    // CARGAR MODELO FRAG GENERADO DESDE IFC
    // =========================================================

    async function loadModel() {
        if (loadingModel) {
            throw new Error(
                'El modelo ya se está cargando.'
            );
        }

        activeFragmentId = `ar-viewer-${experienceData.id}`;

        const existingModel = fragments.list.get(
            activeFragmentId
        );

        if (existingModel) {
            console.log(
                '[AR Viewer] Reutilizando modelo FRAG existente.'
            );

            attachLoadedModel(existingModel);

            return;
        }

        loadingModel = true;

        try {
            console.log(
                '[AR Viewer] 1. Iniciando descarga del modelo:',
                experienceData.fragUrl
            );

            const response = await fetch(
                experienceData.fragUrl
            );

            console.log('[AR Viewer] 2. Respuesta FRAG:', {
                status: response.status,
                ok: response.ok,
                contentType: response.headers.get('content-type'),
            });

            if (!response.ok) {
                throw new Error(
                    `Error HTTP al descargar FRAG: ${response.status}`
                );
            }

            const buffer = await response.arrayBuffer();

            console.log(
                '[AR Viewer] 3. Buffer recibido:',
                buffer.byteLength
            );

            if (!buffer.byteLength) {
                throw new Error(
                    'El archivo FRAG está vacío.'
                );
            }

            if (disposed) return;

            console.log(
                '[AR Viewer] 4. Ejecutando fragments.core.load()...'
            );

            await fragments.core.load(buffer, {
                modelId: activeFragmentId,
            });

            console.log(
                '[AR Viewer] 5. fragments.core.load() terminó.'
            );

            if (disposed) return;

            const model = fragments.list.get(
                activeFragmentId
            );

            console.log(
                '[AR Viewer] 6. Modelo obtenido:',
                model
            );

            if (!model) {
                throw new Error(
                    `No se encontró el modelo ${activeFragmentId} en fragments.list.`
                );
            }

            attachLoadedModel(model);

            fragments.core.update(true);

            console.log(
                '[AR Viewer] 7. Modelo adjuntado a la escena.'
            );

        } finally {
            loadingModel = false;
        }
    }

    // =========================================================
    // RENDERIZADO THREE.JS + THAT OPEN FRAGMENTS
    // =========================================================

    function startRenderLoop() {
        if (!renderer || !scene || !camera) {
            throw new Error(
                'No se puede iniciar el renderizado: faltan renderer, scene o camera.'
            );
        }

        // Evitar que queden errores antiguos ocultando
        // posibles errores de esta sesión.
        fragmentsUpdateErrorLogged = false;
        renderErrorLogged = false;
        fragmentsDiagnosticDone = false;

        renderer.setAnimationLoop(() => {
            if (disposed || !running) return;

            try {
                // 1. Actualizar los modelos BIM de That Open.
                if (fragments && loadedModel) {
                    try {
                        fragments.core.update();

                    } catch (error) {
                        if (!fragmentsUpdateErrorLogged) {
                            fragmentsUpdateErrorLogged = true;

                            console.error(
                                '[AR Viewer] Error actualizando Fragments:',
                                error
                            );
                        }
                    }
                }

                // 2. Renderizar la escena de MindAR.
                renderer.render(scene, camera);

                // 3. Diagnosticar después del primer render.
                diagnoseFragments();

            } catch (error) {
                if (!renderErrorLogged) {
                    renderErrorLogged = true;

                    console.error(
                        '[AR Viewer] Error en el renderizado Three.js:',
                        error
                    );
                }
            }
        });

        console.log(
            '[AR Viewer] Bucle de renderizado Three.js + Fragments iniciado.'
        );
    }

    function stopRenderLoop() {
        if (renderer) {
            renderer.setAnimationLoop(null);

            console.log(
                '[AR Viewer] Bucle de renderizado detenido.'
            );
        }
    }

    // =========================================================
    // REDIMENSIONAMIENTO
    // =========================================================

    function setupResizeObserver() {
        if (
            !cameraContainer ||
            typeof ResizeObserver === 'undefined'
        ) {
            return;
        }

        resizeObserver = new ResizeObserver(() => {
            if (!renderer || disposed) return;

            const width = cameraContainer.clientWidth;
            const height = cameraContainer.clientHeight;

            if (!width || !height) return;

            renderer.setSize(width, height);

            console.log(
                '[AR Viewer] Renderer redimensionado:',
                { width, height }
            );
        });

        resizeObserver.observe(cameraContainer);
    }

    // =========================================================
    // INICIAR EXPERIENCIA
    // =========================================================

    async function startExperience() {
        if (starting || running || disposed) return;

        starting = true;

        hideError();

        showLoading(
            'Preparando el motor de realidad aumentada...'
        );

        if (startButton) {
            startButton.disabled = true;
        }

        try {
            if (!initialized) {
                await initializeMindAR();
            }

            if (disposed) return;

            showLoading('Cargando modelo BIM...');

            await loadModel();

            if (disposed) return;

            showLoading('Solicitando acceso a la cámara...');

            cameraScreen?.classList.remove('d-none');

            // 1. Iniciar MindAR y su cámara.
            await mindarThree.start();

            cameraStarted = true;

            if (disposed) {
                stopRenderLoop();

                await mindarThree.stop();

                cameraStarted = false;

                return;
            }

            // 2. Marcar la experiencia como activa.
            running = true;

            // 3. Iniciar el renderizado explícito de Three.js.
            //    Fragments se actualiza dentro del mismo ciclo.
            startRenderLoop();

            welcomeScreen?.classList.add('d-none');

            hideLoading();

            setTargetState(false);

            console.log(
                '[AR Viewer] Experiencia iniciada.'
            );

        } catch (error) {
            console.error(
                '[AR Viewer] No se pudo iniciar la experiencia:',
                error
            );

            running = false;

            stopRenderLoop();

            // No llamar stop() si MindAR nunca llegó a iniciarse.
            if (cameraStarted && mindarThree) {
                try {
                    await mindarThree.stop();

                } catch (stopError) {
                    console.warn(
                        '[AR Viewer] No se pudo detener MindAR:',
                        stopError
                    );
                }

                cameraStarted = false;
            }

            cameraScreen?.classList.add('d-none');

            showError(
                error.message ||
                'No se pudo iniciar la experiencia AR.'
            );

        } finally {
            starting = false;

            if (startButton && !disposed) {
                startButton.disabled = false;
            }
        }
    }

    // =========================================================
    // DETENER EXPERIENCIA
    // =========================================================

    async function stopExperience() {
        running = false;

        // Detener primero el renderizado.
        stopRenderLoop();

        if (cameraStarted && mindarThree) {
            try {
                await mindarThree.stop();

            } catch (error) {
                console.warn(
                    '[AR Viewer] Error deteniendo la cámara:',
                    error
                );
            }

            cameraStarted = false;
        }

        cameraScreen?.classList.add('d-none');

        if (!disposed) {
            welcomeScreen?.classList.remove('d-none');
        }

        setStatus(
            'Experiencia detenida.',
            'muted'
        );
    }

    // =========================================================
    // LIBERAR RECURSOS
    // =========================================================

    async function disposeViewer() {
        if (disposed) return;

        disposed = true;

        running = false;

        // Detener el ciclo de renderizado.
        stopRenderLoop();

        resizeObserver?.disconnect();
        resizeObserver = null;

        if (cameraStarted && mindarThree) {
            try {
                await mindarThree.stop();

            } catch (error) {
                console.warn(
                    '[AR Viewer] Error cerrando MindAR:',
                    error
                );
            }

            cameraStarted = false;
        }

        try {
            if (
                fragments &&
                activeFragmentId &&
                fragments.list.get(activeFragmentId)
            ) {
                await fragments.core.disposeModel(
                    activeFragmentId
                );
            }

        } catch (error) {
            console.warn(
                '[AR Viewer] Error liberando el modelo:',
                error
            );
        }

        try {
            if (components) {
                await components.dispose();
            }

        } catch (error) {
            console.warn(
                '[AR Viewer] Error liberando componentes OBC:',
                error
            );
        }

        if (workerBlobUrl) {
            URL.revokeObjectURL(workerBlobUrl);
            workerBlobUrl = null;
        }

        loadedModel = null;
        modelAttached = false;

        fragments = null;
        components = null;
        mindarThree = null;

        renderer = null;
        scene = null;
        camera = null;
        anchor = null;

        coordinateRoot = null;
        modelRoot = null;

        initialized = false;

        delete root.dataset.arViewerInitialized;

        console.log(
            '[AR Viewer] Recursos liberados.'
        );
    }

    // =========================================================
    // EVENTOS
    // =========================================================

    function bindEvents() {
        startButton?.addEventListener(
            'click',
            handleStart
        );

        stopButton?.addEventListener(
            'click',
            handleStop
        );

        exitButton?.addEventListener(
            'click',
            handleStop
        );

        retryButton?.addEventListener(
            'click',
            handleRetry
        );
    }

    function handleStart(event) {
        event.preventDefault();

        startExperience();
    }

    function handleStop(event) {
        event.preventDefault();

        stopExperience();
    }

    function handleRetry(event) {
        event.preventDefault();

        startExperience();
    }

    // =========================================================
    // BOOT
    // =========================================================

    function boot() {
        if (!cameraContainer) {
            throw new Error(
                'No se encontró el contenedor de cámara AR.'
            );
        }

        bindEvents();

        setupResizeObserver();

        setStatus(
            'Experiencia lista para iniciar.',
            'success'
        );

        setModelStatus(
            'Modelo pendiente de carga.'
        );

        console.log(
            '[AR Viewer] Eventos registrados.'
        );
    }

    try {
        boot();

    } catch (error) {
        console.error(
            '[AR Viewer] Error durante boot:',
            error
        );

        delete root.dataset.arViewerInitialized;

        showError(error.message);

        throw error;
    }

    return disposeViewer;
}

// =============================================================
// LIVEWIRE: REGISTRO E INICIALIZACIÓN
// =============================================================

(() => {
    const initializedViewers = new WeakMap();

    function initializeRoot(root) {
        if (
            !root ||
            !root.matches?.('[data-ar-viewer]')
        ) {
            return;
        }

        if (initializedViewers.has(root)) {
            return;
        }

        console.log(
            '[AR Viewer] Detectado en DOM.'
        );

        try {
            const dispose = initARViewer(root);

            initializedViewers.set(root, dispose);

            console.log(
                '[AR Viewer] Inicialización completada.'
            );

        } catch (error) {
            console.error(
                '[AR Viewer] No se pudo inicializar:',
                error
            );
        }
    }

    function scan(container = document) {
        if (container.matches?.('[data-ar-viewer]')) {
            initializeRoot(container);
        }

        container.querySelectorAll?.(
            '[data-ar-viewer]'
        ).forEach(root => {
            initializeRoot(root);
        });
    }

    function cleanup(container) {
        if (!container) return;

        const roots = [];

        if (container.matches?.('[data-ar-viewer]')) {
            roots.push(container);
        }

        container.querySelectorAll?.(
            '[data-ar-viewer]'
        ).forEach(root => {
            roots.push(root);
        });

        roots.forEach(root => {
            const dispose = initializedViewers.get(root);

            if (!dispose) return;

            dispose();

            initializedViewers.delete(root);
        });
    }

    function registerLivewireHooks() {
        if (
            !window.Livewire ||
            window.__arViewerHooksRegistered
        ) {
            return;
        }

        window.__arViewerHooksRegistered = true;

        window.Livewire.hook(
            'component.init',
            ({ component, cleanup: componentCleanup }) => {
                const element = component.el;

                scan(element);

                componentCleanup(() => {
                    cleanup(element);
                });
            }
        );

        window.Livewire.hook(
            'morph.added',
            ({ el }) => {
                scan(el);
            }
        );

        window.Livewire.hook(
            'morph.removing',
            ({ el }) => {
                cleanup(el);
            }
        );

        console.log(
            '[AR Viewer] Hooks de Livewire registrados.'
        );

        scan(document);
    }

    function startObserver() {
        scan(document);

        const observer = new MutationObserver(mutations => {
            for (const mutation of mutations) {
                mutation.addedNodes.forEach(node => {
                    if (
                        node.nodeType === Node.ELEMENT_NODE
                    ) {
                        scan(node);
                    }
                });

                mutation.removedNodes.forEach(node => {
                    if (
                        node.nodeType === Node.ELEMENT_NODE
                    ) {
                        cleanup(node);
                    }
                });
            }
        });

        observer.observe(
            document.documentElement,
            {
                childList: true,
                subtree: true,
            }
        );

        window.__arViewerObserver = observer;
    }

    if (window.Livewire) {
        registerLivewireHooks();
    }

    document.addEventListener(
        'livewire:init',
        registerLivewireHooks,
        { once: true }
    );

    document.addEventListener(
        'DOMContentLoaded',
        startObserver,
        { once: true }
    );

    if (document.readyState !== 'loading') {
        startObserver();
    }
})();
