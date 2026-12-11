
function initARViewer(root) {
    if (!root || root.dataset.arViewerInitialized === 'true') {
        return () => {};
    }

    root.dataset.arViewerInitialized = 'true';

    console.log('[AR Viewer] Inicializando...', root);

    // =========================================================
    // DEPENDENCIAS Y ESTADO
    // =========================================================

    const THREE = window.THREE;
    const OBC = window.OBC;
    const MindARThree = window.MindARThree;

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
    let loadingModel = false;
    let disposed = false;

    let activeFragmentId = null;
    let workerBlobUrl = null;
    let fragmentsAnimationFrame = null;

    let resizeObserver = null;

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
            setStatus('Imagen reconocida. Modelo visible.', 'success');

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
            throw new Error('No se encontró el contenedor de la cámara AR.');
        }

        if (!experienceData.mindUrl || !experienceData.fragUrl) {
            throw new Error('La experiencia no tiene todos sus archivos.');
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

        if (!startButton) {
            throw new Error('No se encontró el botón para iniciar la experiencia.');
        }
    }

    // =========================================================
    // FRAGMENTS
    // =========================================================

    async function initializeFragments() {
        components = new OBC.Components();

        await components.init();

        if (disposed) {
            throw new Error('El visualizador fue cerrado durante la inicialización.');
        }

        fragments = components.get(OBC.FragmentsManager);

        const workerUrl =
            'https://thatopen.github.io/engine_fragment/resources/worker.mjs';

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
            throw new Error('El visualizador fue cerrado durante la inicialización.');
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
                if (loadedModel === value) return;

                attachLoadedModel(value);

            } catch (error) {
                console.error(
                    '[AR] Error preparando el modelo:',
                    error
                );

                setModelStatus('Error preparando el modelo BIM.');

                showError(
                    'El modelo se descargó, pero no pudo prepararse.'
                );
            }
        });
    }

    function attachLoadedModel(model) {
        console.log('[AR Viewer] ATTACH: función ejecutada', model);

console.log('[AR Viewer] ATTACH: referencias', {
    modelRoot: typeof modelRoot,
    coordinateRoot: typeof coordinateRoot,
    THREE: typeof THREE,
    object: model?.object,
    isObject3D: model?.object?.isObject3D
});



        if (!modelRoot || !camera) {
            throw new Error('El ancla del modelo todavía no está preparada.');
        }

        if (loadedModel === model) return;

        loadedModel = model;

        loadedModel.useCamera(camera);

        modelRoot.add(loadedModel.object);

// Diagnóstico de posición y dimensiones del modelo
modelRoot.updateMatrixWorld(true);

const object3D = model?.object;

if (object3D?.isObject3D) {
    const bounds = new THREE.Box3().setFromObject(object3D);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    bounds.getSize(size);
    bounds.getCenter(center);

    console.log('[AR Viewer] DIAGNÓSTICO DEL MODELO:', {
        visible: object3D.visible,
        parent: object3D.parent?.name,
        children: object3D.children.length,
        localPosition: object3D.position.toArray(),
        localRotation: object3D.rotation.toArray(),
        localScale: object3D.scale.toArray(),
        worldPosition: object3D.getWorldPosition(new THREE.Vector3()).toArray(),
        boundingBox: {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray()
        },
        coordinateRoot: {
            position: coordinateRoot.position.toArray(),
            rotation: coordinateRoot.rotation.toArray(),
            scale: coordinateRoot.scale.toArray()
        },
        modelRoot: {
            position: modelRoot.position.toArray(),
            rotation: modelRoot.rotation.toArray(),
            scale: modelRoot.scale.toArray()
        }
    });
} else {
    console.error('[AR Viewer] El objeto del modelo no es un THREE.Object3D:', object3D);
}



        // Centrar la geometría del modelo en su propio sistema local.
        const box = new THREE.Box3().setFromObject(loadedModel.object);

        if (!box.isEmpty()) {
            const center = new THREE.Vector3();

            box.getCenter(center);

            loadedModel.object.position.sub(center);
        }

        fragments.core.update(true);

        setModelStatus('Modelo BIM cargado.');

try {
    modelRoot.updateMatrixWorld(true);

    const object3D = model?.object;

    if (!object3D?.isObject3D) {
        console.error('[AR Viewer] El modelo no contiene un Object3D válido.');
        return;
    }

    const bounds = new THREE.Box3().setFromObject(object3D);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    console.log('[AR Viewer] GEOMETRÍA:', {
        visible: object3D.visible,
        parent: object3D.parent?.name,
        children: object3D.children.length,
        position: object3D.position.toArray(),
        rotation: object3D.rotation.toArray(),
        scale: object3D.scale.toArray(),
        bounds: {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray()
        },
        coordinateRoot: {
            position: coordinateRoot.position.toArray(),
            rotation: coordinateRoot.rotation.toArray(),
            scale: coordinateRoot.scale.toArray()
        },
        modelRoot: {
            position: modelRoot.position.toArray(),
            rotation: modelRoot.rotation.toArray(),
            scale: modelRoot.scale.toArray()
        }
    });
} catch (error) {
    console.error('[AR Viewer] Error en diagnóstico:', error);
}

try {
    modelRoot.updateMatrixWorld(true);

    const object3D = model.object;

    const bounds = new THREE.Box3().setFromObject(object3D);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    const diagnostic = {
        visible: object3D.visible,
        children: object3D.children.length,

        position: object3D.position.toArray(),
        rotation: object3D.rotation.toArray(),
        quaternion: object3D.quaternion.toArray(),
        scale: object3D.scale.toArray(),

        worldPosition: object3D.getWorldPosition(
            new THREE.Vector3()
        ).toArray(),

        bounds: {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray()
        },

        coordinateRoot: {
            position: coordinateRoot.position.toArray(),
            rotation: coordinateRoot.rotation.toArray(),
            scale: coordinateRoot.scale.toArray()
        },

        modelRoot: {
            position: modelRoot.position.toArray(),
            rotation: modelRoot.rotation.toArray(),
            scale: modelRoot.scale.toArray()
        }
    };

    console.log(
        '[AR Viewer] GEOMETRÍA COMPLETA:',
        JSON.stringify(diagnostic, null, 2)
    );

} catch (error) {
    console.error('[AR Viewer] Error diagnóstico:', error);
}
    }

    // =========================================================
    // MINDAR
    // =========================================================

    async function initializeMindAR() {
        if (initialized) return;

        if (initializing) {
            throw new Error('El visualizador todavía se está inicializando.');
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

            // Iluminación.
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

            // Una experiencia contiene un único target.
            anchor = mindarThree.addAnchor(0);

            // =================================================
            // CONVERSIÓN DE COORDENADAS
            // =================================================

            coordinateRoot = new THREE.Group();

            coordinateRoot.name = 'ARCoordinateRoot';

            coordinateRoot.rotation.x = Math.PI / 2;

            // MindAR normaliza el ancho del target a una unidad.
            coordinateRoot.scale.setScalar(
                1 / experienceData.planeWidth
            );

            anchor.group.add(coordinateRoot);

            modelRoot = new THREE.Group();

            modelRoot.name = 'ARExperienceModel';

            modelRoot.position.set(
                experienceData.position.x,
                experienceData.position.y,
                experienceData.position.z
            );

            modelRoot.rotation.set(
                THREE.MathUtils.degToRad(experienceData.rotation.x),
                THREE.MathUtils.degToRad(experienceData.rotation.y),
                THREE.MathUtils.degToRad(experienceData.rotation.z)
            );

            modelRoot.scale.setScalar(experienceData.scale);

            coordinateRoot.add(modelRoot);

            anchor.onTargetFound = () => {
                setTargetState(true);
            };

            anchor.onTargetLost = () => {
                setTargetState(false);
            };

            await initializeFragments();

            if (disposed) {
                throw new Error('El visualizador fue cerrado.');
            }

            initialized = true;

        } finally {
            initializing = false;
        }
    }

    // =========================================================
    // CARGA FRAG
    // =========================================================

async function loadModel() {
    console.log('[AR Viewer] 1. Iniciando descarga del modelo:', experienceData.fragUrl);

    const response = await fetch(experienceData.fragUrl);

    console.log('[AR Viewer] 2. Respuesta FRAG:', {
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get('content-type')
    });

    if (!response.ok) {
        throw new Error(`Error HTTP al descargar FRAG: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    console.log('[AR Viewer] 3. Buffer recibido:', buffer.byteLength);

    if (!buffer.byteLength) {
        throw new Error('El archivo FRAG está vacío.');
    }

    activeFragmentId = `ar-viewer-${experienceData.id}`;

    console.log('[AR Viewer] 4. Ejecutando fragments.core.load()...');

    await fragments.core.load(buffer, {
        modelId: activeFragmentId
    });

    console.log('[AR Viewer] 5. fragments.core.load() terminó.');

    loadedModel = fragments.list.get(activeFragmentId);

    console.log('[AR Viewer] 6. Modelo obtenido:', loadedModel);

    if (!loadedModel) {
        throw new Error(`No se encontró el modelo ${activeFragmentId} en fragments.list.`);
    }

    attachLoadedModel(loadedModel);

    console.log('[AR Viewer] 7. Modelo adjuntado a la escena.');

    fragments.core.update(true);
}

    // =========================================================
    // ACTUALIZACIÓN DE FRAGMENTS
    // =========================================================

    function updateFragments() {
        if (!running || disposed) return;

        if (fragments && loadedModel) {
            fragments.core.update();
        }

        fragmentsAnimationFrame =
            requestAnimationFrame(updateFragments);
    }

    function startFragmentsLoop() {
        stopFragmentsLoop();

        fragmentsAnimationFrame =
            requestAnimationFrame(updateFragments);
    }

    function stopFragmentsLoop() {
        if (fragmentsAnimationFrame !== null) {
            cancelAnimationFrame(fragmentsAnimationFrame);
            fragmentsAnimationFrame = null;
        }
    }

    // =========================================================
    // REDIMENSIONAMIENTO
    // =========================================================

    function setupResizeObserver() {
        if (!cameraContainer || typeof ResizeObserver === 'undefined') {
            return;
        }

        resizeObserver = new ResizeObserver(() => {
            if (!renderer || disposed) return;

            const width = cameraContainer.clientWidth;
            const height = cameraContainer.clientHeight;

            if (!width || !height) return;

            renderer.setSize(width, height);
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

        showLoading('Preparando el motor de realidad aumentada...');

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

            // IMPORTANTE:
            // start() se ejecuta directamente desde la acción del usuario.
            await mindarThree.start();

            if (disposed) {
                await mindarThree.stop();
                return;
            }

            running = true;

            startFragmentsLoop();

            welcomeScreen?.classList.add('d-none');

            hideLoading();

            setTargetState(false);

            console.log('[AR Viewer] Experiencia iniciada.');

        } catch (error) {
            console.error(
                '[AR] No se pudo iniciar la experiencia:',
                error
            );

            running = false;

            stopFragmentsLoop();

            try {
                await mindarThree?.stop();
            } catch (stopError) {
                console.warn(
                    '[AR] No se pudo detener MindAR:',
                    stopError
                );
            }

            cameraScreen?.classList.add('d-none');

            showError(
                error.message || 'No se pudo iniciar la experiencia AR.'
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

        stopFragmentsLoop();

        try {
            if (mindarThree) {
                await mindarThree.stop();
            }
        } catch (error) {
            console.warn(
                '[AR] Error deteniendo la cámara:',
                error
            );
        }

        cameraScreen?.classList.add('d-none');

        if (!disposed) {
            welcomeScreen?.classList.remove('d-none');
        }

        setStatus('Experiencia detenida.', 'muted');
    }

    // =========================================================
    // LIBERAR RECURSOS
    // =========================================================

    async function disposeViewer() {
        if (disposed) return;

        disposed = true;

        running = false;

        stopFragmentsLoop();

        resizeObserver?.disconnect();
        resizeObserver = null;

        try {
            if (mindarThree) {
                await mindarThree.stop();
            }
        } catch (error) {
            console.warn('[AR] Error cerrando MindAR:', error);
        }

        try {
            if (fragments && activeFragmentId) {
                if (fragments.list.get(activeFragmentId)) {
                    await fragments.core.disposeModel(activeFragmentId);
                }
            }
        } catch (error) {
            console.warn('[AR] Error liberando el modelo:', error);
        }

        try {
            if (components) {
                await components.dispose();
            }
        } catch (error) {
            console.warn('[AR] Error liberando componentes OBC:', error);
        }

        if (workerBlobUrl) {
            URL.revokeObjectURL(workerBlobUrl);
            workerBlobUrl = null;
        }

        loadedModel = null;
        fragments = null;
        components = null;
        mindarThree = null;

        initialized = false;

        delete root.dataset.arViewerInitialized;
    }

    // =========================================================
    // EVENTOS
    // =========================================================

    function bindEvents() {
        startButton?.addEventListener('click', handleStart);
        stopButton?.addEventListener('click', handleStop);
        exitButton?.addEventListener('click', handleStop);
        retryButton?.addEventListener('click', handleRetry);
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
    // INICIO
    // =========================================================

    function boot() {
        if (!cameraContainer) {
            throw new Error(
                'No se encontró el contenedor de cámara AR.'
            );
        }

        bindEvents();

        setupResizeObserver();

        setStatus('Experiencia lista para iniciar.', 'success');

        setModelStatus('Modelo pendiente de carga.');

        console.log('[AR Viewer] Eventos registrados.');
    }

    try {
        boot();
    } catch (error) {
        console.error('[AR Viewer] Error durante boot:', error);

        delete root.dataset.arViewerInitialized;

        showError(error.message);

        throw error;
    }

    return disposeViewer;
}

// =============================================================
// REGISTRO E INICIALIZACIÓN CON LIVEWIRE
// =============================================================

(() => {
    const initializedViewers = new WeakMap();

    function initializeRoot(root) {
        if (!root || !root.matches?.('[data-ar-viewer]')) {
            return;
        }

        if (initializedViewers.has(root)) {
            return;
        }

        console.log('[AR Viewer] Detectado en DOM.');

        try {
            const dispose = initARViewer(root);

            initializedViewers.set(root, dispose);

            console.log('[AR Viewer] Inicialización completada.');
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

        container.querySelectorAll?.('[data-ar-viewer]').forEach(root => {
            initializeRoot(root);
        });
    }

    function cleanup(container) {
        if (!container) return;

        const roots = [];

        if (container.matches?.('[data-ar-viewer]')) {
            roots.push(container);
        }

        container.querySelectorAll?.('[data-ar-viewer]').forEach(root => {
            roots.push(root);
        });

        roots.forEach(root => {
            const dispose = initializedViewers.get(root);

            if (!dispose) return;

            dispose();

            initializedViewers.delete(root);
        });
    }

    // Escuchar el ciclo de vida de Livewire.
    function registerLivewireHooks() {
        if (!window.Livewire || window.__arViewerHooksRegistered) {
            return;
        }

        window.__arViewerHooksRegistered = true;

        window.Livewire.hook('component.init', ({ component, cleanup: componentCleanup }) => {
            const element = component.el;

            scan(element);

            componentCleanup(() => {
                cleanup(element);
            });
        });

        window.Livewire.hook('morph.added', ({ el }) => {
            scan(el);
        });

        window.Livewire.hook('morph.removing', ({ el }) => {
            cleanup(el);
        });

        console.log('[AR Viewer] Hooks de Livewire registrados.');

        // También buscar componentes ya renderizados.
        scan(document);
    }

    // Observar inserciones DOM para cubrir navegación y renderizados.
    function startObserver() {
        scan(document);

        const observer = new MutationObserver(mutations => {
            for (const mutation of mutations) {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        scan(node);
                    }
                });

                mutation.removedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        cleanup(node);
                    }
                });
            }
        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        window.__arViewerObserver = observer;
    }

    // Livewire 3/4 puede estar listo antes o después de este archivo.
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
