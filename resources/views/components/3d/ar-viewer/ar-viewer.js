
(() => {
    'use strict';

    const THREE = window.THREE;
    const OBC = window.OBC;
    const MindARThree = window.MindARThree;

    if (!THREE || !OBC || !MindARThree) {
        console.error('[AR Viewer] Faltan dependencias globales:', {
            THREE: !!THREE,
            OBC: !!OBC,
            MindARThree: !!MindARThree,
        });
        return;
    }

    const instances = new WeakMap();

    function initARViewer(root) {
        if (!root || instances.has(root)) return;

        const experienceData = {
            id: root.dataset.experienceId,
            name: root.dataset.experienceName || 'Experiencia AR',
            imageUrl: root.dataset.imageUrl || '',
            mindUrl: root.dataset.mindUrl || '',
            fragUrl: root.dataset.fragUrl || '',
            planeWidth: Number(root.dataset.planeWidth) || 0.2159,
            planeHeight: Number(root.dataset.planeHeight) || 0.2794,
            position: {
                x: Number(root.dataset.positionX) || 0,
                y: Number(root.dataset.positionY) || 0,
                z: Number(root.dataset.positionZ) || 0,
            },
            rotation: {
                x: Number(root.dataset.rotationX) || 0,
                y: Number(root.dataset.rotationY) || 0,
                z: Number(root.dataset.rotationZ) || 0,
            },
            scale: Number(root.dataset.scale) || 0.011,
        };

        const welcomeScreen = root.querySelector('.ar-welcome');
        const cameraScreen = root.querySelector('.ar-camera-screen');
        const cameraContainer = root.querySelector('[data-ar-container]');
        const startButton = root.querySelector('[data-ar-start]');
        const exitButton = root.querySelector('[data-ar-exit]');
        const stopButton = root.querySelector('[data-ar-stop]');
        const retryButton = root.querySelector('[data-ar-retry]');
        const loadingOverlay = root.querySelector('[data-ar-loading]');
        const errorOverlay = root.querySelector('[data-ar-error]');
        const errorMessage = root.querySelector('[data-ar-error-message]');
        const statusElement = root.querySelector('[data-ar-status]');
        const statusText = root.querySelector('[data-ar-status-text]');
        const hintElement = root.querySelector('[data-ar-hint]');
        const modelStatus = root.querySelector('[data-ar-model-status]');

        if (!cameraContainer) {
            console.error('[AR Viewer] No se encontró el contenedor de cámara.');
            return;
        }

        let components = null;
        let fragments = null;
        let mindarThree = null;
        let renderer = null;
        let scene = null;
        let camera = null;
        let anchor = null;

        let trackingRoot = null;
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

        let targetVisible = false;
        let trackingPoseInitialized = false;
        let lastTrackingFrame = 0;

        let activeFragmentId = `experience-${experienceData.id || 'default'}`;
        let workerBlobUrl = null;
        let resizeObserver = null;
        let animationErrorLogged = false;
        let fragmentsErrorLogged = false;

        const trackingPosition = new THREE.Vector3();
        const trackingQuaternion = new THREE.Quaternion();
        const trackingScale = new THREE.Vector3(1, 1, 1);

        const trackingSmoothness = 18;

        function log(...args) {
            console.log('[AR Viewer]', ...args);
        }

        function setStatus(text, state = 'info') {
            if (statusText) statusText.textContent = text;

            if (statusElement) {
                statusElement.dataset.state = state;
            }
        }

        function setHint(text) {
            if (hintElement) hintElement.textContent = text;
        }

        function setModelStatus(text) {
            if (modelStatus) modelStatus.textContent = text;
        }

        function showLoading(message = 'Preparando experiencia AR...') {
            if (!loadingOverlay) return;

            const messageElement = loadingOverlay.querySelector(
                '[data-ar-loading-message]'
            );

            if (messageElement) messageElement.textContent = message;

            loadingOverlay.classList.remove('d-none');
        }

        function hideLoading() {
            loadingOverlay?.classList.add('d-none');
        }

        function showError(message) {
            hideLoading();

            if (errorMessage) {
                errorMessage.textContent = message;
            }

            errorOverlay?.classList.remove('d-none');
            log('Error:', message);
        }

        function hideError() {
            errorOverlay?.classList.add('d-none');
        }

        function showWelcome() {
            welcomeScreen?.classList.remove('d-none');
            cameraScreen?.classList.add('d-none');
        }

        function showCamera() {
            welcomeScreen?.classList.add('d-none');
            cameraScreen?.classList.remove('d-none');
        }

        function setTargetState(found) {
            if (found) {
                setStatus('Marcador detectado', 'success');
                setHint('Mantén el marcador dentro de la cámara.');
            } else {
                setStatus('Buscando marcador...', 'waiting');
                setHint('Apunta la cámara hacia la imagen de seguimiento.');
            }
        }

        function validateExperience() {
            if (!experienceData.mindUrl) {
                throw new Error('No se ha configurado la imagen de seguimiento.');
            }

            if (!experienceData.fragUrl) {
                throw new Error('No se ha configurado el modelo 3D.');
            }

            if (
                !Number.isFinite(experienceData.planeWidth) ||
                experienceData.planeWidth <= 0
            ) {
                throw new Error('El ancho del marcador no es válido.');
            }
        }

        async function initializeFragments() {
            if (fragments) return;

            log('Inicializando Fragments...');

            components = new OBC.Components();
            components.init();

            fragments = components.get(OBC.FragmentsManager);

            const workerUrl =
                'https://thatopen.github.io/engine_fragment/resources/worker.mjs';

            const response = await fetch(workerUrl);

            if (!response.ok) {
                throw new Error(
                    `No se pudo descargar el worker de Fragments (${response.status}).`
                );
            }

            const workerCode = await response.text();

            workerBlobUrl = URL.createObjectURL(
                new Blob([workerCode], {
                    type: 'text/javascript',
                })
            );

            await fragments.init(workerBlobUrl);

            fragments.list.onItemSet.add(({ value }) => {
                if (!value || disposed) return;

                if (value.modelId === activeFragmentId) {
                    attachLoadedModel(value);
                }
            });

            log('Fragments inicializado.');
        }

        function attachLoadedModel(model) {
            if (!model || disposed || !modelRoot) return;

            if (loadedModel === model && modelAttached) return;

            try {
                model.useCamera(camera);

                if (model.object.parent) {
                    model.object.parent.remove(model.object);
                }

                modelRoot.add(model.object);

                loadedModel = model;
                modelAttached = true;

                modelRoot.updateMatrixWorld(true);

                fragments?.core.update(true);

                setModelStatus('Modelo cargado');
                log('Modelo adjuntado:', model.modelId);
            } catch (error) {
                console.error('[AR Viewer] Error adjuntando modelo:', error);
                throw error;
            }
        }

        async function loadModel() {
            if (loadingModel || loadedModel) return;

            loadingModel = true;
            setModelStatus('Cargando modelo 3D...');

            try {
                log('Descargando FRAG:', experienceData.fragUrl);

                const response = await fetch(experienceData.fragUrl, {
                    headers: {
                        Accept: 'application/octet-stream',
                    },
                });

                if (!response.ok) {
                    throw new Error(
                        `Error descargando FRAG: HTTP ${response.status}`
                    );
                }

                const buffer = await response.arrayBuffer();

                if (!buffer.byteLength) {
                    throw new Error('El archivo FRAG está vacío.');
                }

                log('FRAG descargado:', buffer.byteLength, 'bytes');

                await fragments.core.load(buffer, {
                    modelId: activeFragmentId,
                });

                const model = fragments.list.get(activeFragmentId);

                if (!model) {
                    throw new Error(
                        'Fragments terminó la carga, pero no se encontró el modelo.'
                    );
                }

                attachLoadedModel(model);

                log('Modelo FRAG cargado correctamente.');
            } finally {
                loadingModel = false;
            }
        }

        function initializeSceneHierarchy() {
            /*
             * La raíz de seguimiento copia la transformación del anchor.
             * El modelo no se agrega directamente al anchor porque así
             * podemos suavizar el movimiento sin modificar el tracking
             * original de MindAR.
             */
            trackingRoot = new THREE.Group();
            trackingRoot.name = 'ARSmoothTrackingRoot';
            trackingRoot.visible = false;

            scene.add(trackingRoot);

            coordinateRoot = new THREE.Group();
            coordinateRoot.name = 'ARCoordinateRoot';

            coordinateRoot.rotation.x = Math.PI / 2;
            coordinateRoot.scale.setScalar(
                1 / experienceData.planeWidth
            );

            trackingRoot.add(coordinateRoot);

            modelRoot = new THREE.Group();
            modelRoot.name = 'ARModelRoot';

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

            modelRoot.visible = false;

            coordinateRoot.add(modelRoot);

            log('Jerarquía de escena creada:', {
                planeWidth: experienceData.planeWidth,
                planeHeight: experienceData.planeHeight,
                scale: experienceData.scale,
                position: experienceData.position,
                rotation: experienceData.rotation,
            });
        }

        function initializeMindAR() {
            log('Inicializando MindAR...');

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

            const hemisphereLight = new THREE.HemisphereLight(
                0xffffff,
                0x444444,
                2
            );

            scene.add(hemisphereLight);

            const directionalLight = new THREE.DirectionalLight(
                0xffffff,
                2
            );

            directionalLight.position.set(1, 2, 3);
            scene.add(directionalLight);

            anchor = mindarThree.addAnchor(0);

            initializeSceneHierarchy();

            anchor.onTargetFound = () => {
                if (disposed) return;

                log('Marcador detectado.');

                targetVisible = true;
                trackingPoseInitialized = false;
                lastTrackingFrame = 0;

                if (trackingRoot) trackingRoot.visible = true;
                if (modelRoot && loadedModel) modelRoot.visible = true;

                setTargetState(true);
            };

            anchor.onTargetLost = () => {
                if (disposed) return;

                log('Marcador perdido.');

                targetVisible = false;
                trackingPoseInitialized = false;
                lastTrackingFrame = 0;

                if (trackingRoot) trackingRoot.visible = false;
                if (modelRoot) modelRoot.visible = false;

                setTargetState(false);
            };

            log('MindAR inicializado.');

            return initializeFragments();
        }

        function updateSmoothedTracking() {
            if (
                !anchor ||
                !trackingRoot ||
                !targetVisible ||
                disposed
            ) {
                return;
            }

            const now = performance.now();

            const delta = lastTrackingFrame
                ? Math.min((now - lastTrackingFrame) / 1000, 0.05)
                : 0;

            lastTrackingFrame = now;

            /*
             * Obtener la matriz mundial del anchor después de que MindAR
             * haya actualizado la pose del marcador.
             */
            anchor.group.updateMatrixWorld(true);

            anchor.group.matrixWorld.decompose(
                trackingPosition,
                trackingQuaternion,
                trackingScale
            );

            /*
             * Primera detección: copiar directamente la pose para evitar
             * que el modelo aparezca desplazándose desde el origen.
             */
            if (!trackingPoseInitialized) {
                trackingRoot.position.copy(trackingPosition);
                trackingRoot.quaternion.copy(trackingQuaternion);
                trackingRoot.scale.copy(trackingScale);

                trackingPoseInitialized = true;

                trackingRoot.updateMatrixWorld(true);

                return;
            }

            /*
             * Suavizado exponencial independiente del frame rate.
             */
            const alpha = 1 - Math.exp(
                -trackingSmoothness * delta
            );

            trackingRoot.position.lerp(
                trackingPosition,
                alpha
            );

            trackingRoot.quaternion.slerp(
                trackingQuaternion,
                alpha
            );

            trackingRoot.scale.lerp(
                trackingScale,
                alpha
            );

            trackingRoot.updateMatrixWorld(true);
        }

        function diagnoseFragments() {
            if (!renderer || !loadedModel) return;

            // Evitar generar mensajes excesivos en consola.
            if (!diagnoseFragments.lastLog) {
                diagnoseFragments.lastLog = performance.now();
            }

            const now = performance.now();

            if (now - diagnoseFragments.lastLog < 5000) return;

            diagnoseFragments.lastLog = now;

            log('Diagnóstico:', {
                targetVisible,
                modelAttached,
                modelVisible: modelRoot?.visible,
                trackingVisible: trackingRoot?.visible,
                calls: renderer.info.render.calls,
                triangles: renderer.info.render.triangles,
                geometries: renderer.info.memory.geometries,
                textures: renderer.info.memory.textures,
            });
        }

        function startRenderLoop() {
            if (!renderer || !scene || !camera) {
                throw new Error('El motor gráfico no está preparado.');
            }

            log('Iniciando ciclo de renderizado...');

            animationErrorLogged = false;
            fragmentsErrorLogged = false;

            renderer.setAnimationLoop(() => {
                if (disposed || !running) return;

                try {
                    if (fragments && loadedModel) {
                        try {
                            fragments.core.update();
                        } catch (error) {
                            if (!fragmentsErrorLogged) {
                                fragmentsErrorLogged = true;
                                console.error(
                                    '[AR Viewer] Error actualizando Fragments:',
                                    error
                                );
                            }
                        }
                    }

                    updateSmoothedTracking();

                    renderer.render(scene, camera);

                    diagnoseFragments();
                } catch (error) {
                    if (!animationErrorLogged) {
                        animationErrorLogged = true;

                        console.error(
                            '[AR Viewer] Error en renderizado:',
                            error
                        );
                    }
                }
            });
        }

        function stopRenderLoop() {
            if (renderer) {
                renderer.setAnimationLoop(null);
            }
        }

        function observeResize() {
            if (!renderer || !cameraContainer) return;

            resizeObserver?.disconnect();

            resizeObserver = new ResizeObserver(() => {
                if (!renderer || disposed) return;

                const width = cameraContainer.clientWidth;
                const height = cameraContainer.clientHeight;

                if (width <= 0 || height <= 0) return;

                renderer.setSize(width, height, false);
            });

            resizeObserver.observe(cameraContainer);
        }

        async function initialize() {
            if (initialized || initializing) return;

            initializing = true;
            disposed = false;

            try {
                validateExperience();

                showLoading('Inicializando motor AR...');

                await initializeMindAR();

                observeResize();

                initialized = true;

                log('Inicialización completada.');
            } catch (error) {
                console.error(
                    '[AR Viewer] Error de inicialización:',
                    error
                );

                showError(
                    error.message || 'No se pudo inicializar la experiencia AR.'
                );

                throw error;
            } finally {
                initializing = false;
                hideLoading();
            }
        }

        async function startExperience() {
            if (starting || running || disposed) return;

            starting = true;

            hideError();
            showCamera();
            showLoading('Preparando cámara y modelo 3D...');

            try {
                await initialize();

                await loadModel();

                setStatus('Iniciando cámara...', 'waiting');

                await mindarThree.start();

                cameraStarted = true;
                running = true;

                startRenderLoop();

                setTargetState(false);

                log('Experiencia iniciada.');
            } catch (error) {
                console.error(
                    '[AR Viewer] Error iniciando experiencia:',
                    error
                );

                running = false;

                showError(
                    error.message || 'No se pudo iniciar la experiencia AR.'
                );
            } finally {
                starting = false;
                hideLoading();
            }
        }

        async function stopExperience() {
            if (disposed) return;

            log('Deteniendo experiencia...');

            running = false;
            targetVisible = false;
            trackingPoseInitialized = false;
            lastTrackingFrame = 0;

            stopRenderLoop();

            if (trackingRoot) trackingRoot.visible = false;
            if (modelRoot) modelRoot.visible = false;

            if (cameraStarted && mindarThree) {
                try {
                    await mindarThree.stop();
                } catch (error) {
                    console.warn(
                        '[AR Viewer] Error deteniendo cámara:',
                        error
                    );
                }
            }

            cameraStarted = false;

            setStatus('Experiencia detenida', 'info');

            log('Experiencia detenida.');
        }

        async function disposeViewer() {
            if (disposed) return;

            log('Liberando recursos...');

            await stopExperience();

            disposed = true;

            resizeObserver?.disconnect();
            resizeObserver = null;

            try {
                if (loadedModel?.object?.parent) {
                    loadedModel.object.parent.remove(
                        loadedModel.object
                    );
                }

                loadedModel = null;

                if (components) {
                    components.dispose();
                }
            } catch (error) {
                console.warn(
                    '[AR Viewer] Error liberando componentes:',
                    error
                );
            }

            if (workerBlobUrl) {
                URL.revokeObjectURL(workerBlobUrl);
                workerBlobUrl = null;
            }

            if (renderer) {
                renderer.setAnimationLoop(null);
                renderer.dispose();
            }

            components = null;
            fragments = null;
            mindarThree = null;
            renderer = null;
            scene = null;
            camera = null;
            anchor = null;

            trackingRoot = null;
            coordinateRoot = null;
            modelRoot = null;

            initialized = false;
            initializing = false;
            starting = false;
            running = false;
            cameraStarted = false;
            loadingModel = false;
            modelAttached = false;

            targetVisible = false;
            trackingPoseInitialized = false;
            lastTrackingFrame = 0;

            log('Recursos liberados.');
        }

        function handleStart() {
            startExperience();
        }

        function handleExit() {
            stopExperience().finally(() => {
                showWelcome();
                hideError();
            });
        }

        function handleRetry() {
            hideError();
            startExperience();
        }

        startButton?.addEventListener('click', handleStart);
        exitButton?.addEventListener('click', handleExit);
        stopButton?.addEventListener('click', handleExit);
        retryButton?.addEventListener('click', handleRetry);

        const instance = {
            start: startExperience,
            stop: stopExperience,
            dispose: disposeViewer,
        };

        instances.set(root, instance);

        log('Eventos registrados.');

        return instance;
    }

    function scanViewers() {
        document.querySelectorAll('[data-ar-viewer]').forEach((root) => {
            if (!instances.has(root)) {
                initARViewer(root);
            }
        });
    }

    function cleanupViewers() {
        document.querySelectorAll('[data-ar-viewer]').forEach((root) => {
            const instance = instances.get(root);

            if (instance) {
                instance.dispose();
                instances.delete(root);
            }
        });
    }

    if (!window.__bimnovaARViewerEventsRegistered) {
        window.__bimnovaARViewerEventsRegistered = true;

        document.addEventListener('DOMContentLoaded', scanViewers);

        document.addEventListener('livewire:navigated', scanViewers);

        document.addEventListener('livewire:navigating', cleanupViewers);

        document.addEventListener('livewire:init', () => {
            if (!window.Livewire) return;

            window.Livewire.hook('component.init', ({ component }) => {
                const root = component.el?.matches?.('[data-ar-viewer]')
                    ? component.el
                    : component.el?.querySelector?.('[data-ar-viewer]');

                if (root) initARViewer(root);
            });

            window.Livewire.hook('morph.added', ({ el }) => {
                if (el.matches?.('[data-ar-viewer]')) {
                    initARViewer(el);
                }

                el.querySelectorAll?.('[data-ar-viewer]').forEach(initARViewer);
            });

            window.Livewire.hook('morph.removing', ({ el }) => {
                const root = el.matches?.('[data-ar-viewer]')
                    ? el
                    : el.querySelector?.('[data-ar-viewer]');

                if (!root) return;

                const instance = instances.get(root);

                if (instance) {
                    instance.dispose();
                    instances.delete(root);
                }
            });
        });
    }

    /*
     * MutationObserver como respaldo para navegación dinámica.
     */
    if (!window.__bimnovaARViewerObserver) {
        window.__bimnovaARViewerObserver = new MutationObserver(() => {
            scanViewers();
        });

        window.__bimnovaARViewerObserver.observe(
            document.documentElement,
            {
                childList: true,
                subtree: true,
            }
        );
    }

    scanViewers();
})();
