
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

    /*
     * Altura máxima del deslizador, expresada en unidades del IFC.
     *
     * El importador IFC de That Open trabaja normalmente en metros.
     * Si el modelo utiliza otro rango de coordenadas, este valor
     * será el único que tendremos que ajustar.
     */
    const SECTION_MAX_HEIGHT = 100;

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

        /*
         * ==========================================
         * ESTADO DEL CORTE
         * ==========================================
         */

        let sectionEnabled = false;
        let sectionPanelVisible = false;

        let sectionHeight = SECTION_MAX_HEIGHT;

        /*
         * El plano se define inicialmente en coordenadas
         * locales del modelo IFC.
         *
         * Z es el eje vertical original del IFC.
         *
         * Normal (0, 0, -1):
         * conserva el contenido situado debajo del plano.
         */
        const sectionPlaneLocal = new THREE.Plane(
            new THREE.Vector3(0, -1, 0),
            SECTION_MAX_HEIGHT
        );

        /*
         * Este es el plano transformado a coordenadas mundiales.
         * Es el mismo objeto que recibirán los materiales y Fragments.
         */
        const sectionPlaneWorld = new THREE.Plane(
            new THREE.Vector3(0, -1, 0),
            SECTION_MAX_HEIGHT
        );

        /*
         * Materiales administrados por Fragments.
         * No recorremos model.object ni sus geometrías.
         */
        const sectionMaterials = new Set();

        let sectionToggleButton = null;
        let sectionPanel = null;
        let sectionSlider = null;
        let sectionValueLabel = null;
        let sectionCloseButton = null;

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

        /*
         * ==========================================
         * INTERFAZ DE CORTE
         * ==========================================
         */

        function createSectionControls() {
            if (sectionToggleButton) return;

            const style = document.createElement('style');

            style.dataset.arSectionStyles = '';

            style.textContent = `
                .ar-section-toggle {
                    position: absolute;
                    z-index: 35;
                    right: 18px;
                    top: 50%;
                    transform: translateY(-50%);
                    width: 50px;
                    height: 50px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid rgba(255,255,255,.2);
                    border-radius: 15px;
                    background: rgba(20,24,32,.88);
                    color: #fff;
                    box-shadow: 0 4px 18px rgba(0,0,0,.3);
                    backdrop-filter: blur(12px);
                    cursor: pointer;
                    transition: background .2s, transform .2s;
                }

                .ar-section-toggle:active {
                    transform: translateY(-50%) scale(.94);
                }

                .ar-section-toggle:disabled {
                    opacity: .4;
                    cursor: not-allowed;
                }

                .ar-section-toggle svg {
                    width: 25px;
                    height: 25px;
                }

                .ar-section-panel {
                    position: absolute;
                    z-index: 35;
                    right: 18px;
                    top: 50%;
                    transform: translateY(-50%);
                    width: 58px;
                    height: 290px;
                    padding: 12px 7px;
                    display: none;
                    flex-direction: column;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    border: 1px solid rgba(255,255,255,.18);
                    border-radius: 18px;
                    background: rgba(20,24,32,.9);
                    box-shadow: 0 4px 18px rgba(0,0,0,.35);
                    backdrop-filter: blur(12px);
                }

                .ar-section-panel.is-visible {
                    display: flex;
                }

                .ar-section-title {
                    color: #fff;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: .5px;
                    text-transform: uppercase;
                }

                .ar-section-slider {
                    appearance: slider-vertical;
                    -webkit-appearance: slider-vertical;
                    writing-mode: vertical-lr;
                    direction: rtl;
                    width: 28px;
                    height: 205px;
                    margin: 0;
                    padding: 0;
                    cursor: pointer;
                    accent-color: #f59e0b;
                    background: transparent;
                }

                .ar-section-slider::-webkit-slider-runnable-track {
                    width: 5px;
                    border-radius: 10px;
                    background: rgba(255,255,255,.25);
                }

                .ar-section-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    width: 20px;
                    height: 20px;
                    border-radius: 50%;
                    background: #f59e0b;
                    border: 3px solid #fff;
                    box-shadow: 0 2px 8px rgba(0,0,0,.35);
                }

                .ar-section-slider::-moz-range-track {
                    width: 5px;
                    border-radius: 10px;
                    background: rgba(255,255,255,.25);
                }

                .ar-section-slider::-moz-range-thumb {
                    width: 15px;
                    height: 15px;
                    border-radius: 50%;
                    background: #f59e0b;
                    border: 3px solid #fff;
                    box-shadow: 0 2px 8px rgba(0,0,0,.35);
                }

                .ar-section-value {
                    color: #f59e0b;
                    font-size: 11px;
                    font-weight: 700;
                    white-space: nowrap;
                }

                .ar-section-close {
                    width: 30px;
                    height: 30px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 0;
                    border-radius: 9px;
                    background: rgba(255,255,255,.12);
                    color: #fff;
                    cursor: pointer;
                }

                .ar-section-close svg {
                    width: 17px;
                    height: 17px;
                }

                @media (max-width: 480px) {
                    .ar-section-toggle {
                        right: 12px;
                        width: 46px;
                        height: 46px;
                    }

                    .ar-section-panel {
                        right: 12px;
                        height: 270px;
                    }
                }
            `;

            root.appendChild(style);

            sectionToggleButton = document.createElement('button');

            sectionToggleButton.type = 'button';
            sectionToggleButton.className = 'ar-section-toggle';
            sectionToggleButton.disabled = true;
            sectionToggleButton.title = 'Corte del modelo';
            sectionToggleButton.setAttribute(
                'aria-label',
                'Mostrar herramienta de corte'
            );

            sectionToggleButton.innerHTML = `
                <svg viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round">
                    <circle cx="6" cy="6" r="3"></circle>
                    <circle cx="6" cy="18" r="3"></circle>
                    <path d="M8.12 8.12 20 20"></path>
                    <path d="M14.8 9.2 20 4"></path>
                    <path d="m8.12 15.88 3.2-3.2"></path>
                </svg>
            `;

            sectionPanel = document.createElement('div');
            sectionPanel.className = 'ar-section-panel';

            sectionPanel.innerHTML = `
                <div class="ar-section-title">Corte</div>

                <input
                    class="ar-section-slider"
                    type="range"
                    min="0"
                    max="1000"
                    step="1"
                    value="1000"
                    aria-label="Altura del corte"
                >

                <div class="ar-section-value">100.0 m</div>

                <button
                    type="button"
                    class="ar-section-close"
                    title="Ocultar corte"
                    aria-label="Ocultar herramienta de corte"
                >
                    <svg viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round">
                        <path d="m18 6-12 12"></path>
                        <path d="m6 6 12 12"></path>
                    </svg>
                </button>
            `;

            root.appendChild(sectionToggleButton);
            root.appendChild(sectionPanel);

            sectionSlider = sectionPanel.querySelector(
                '.ar-section-slider'
            );

            sectionValueLabel = sectionPanel.querySelector(
                '.ar-section-value'
            );

            sectionCloseButton = sectionPanel.querySelector(
                '.ar-section-close'
            );

            sectionSlider.addEventListener('input', () => {
                const value = Number(sectionSlider.value);

                sectionHeight =
                    (value / 1000) * SECTION_MAX_HEIGHT;

                updateSectionPlane();
                updateSectionValue();

                /*
                 * El ciclo de renderizado ya ejecuta
                 * fragments.core.update() continuamente.
                 * No enviamos una petición adicional por cada movimiento.
                 */
            });

            sectionToggleButton.addEventListener('click', () => {
                showSectionPanel();
            });

            sectionCloseButton.addEventListener('click', () => {
                hideSectionPanel();
            });

            updateSectionValue();

            log('Controles de corte creados.');
        }

        function updateSectionValue() {
            if (!sectionValueLabel) return;

            sectionValueLabel.textContent =
                `${sectionHeight.toFixed(1)} m`;
        }

        function showSectionPanel() {
            if (!loadedModel || disposed) return;

            sectionPanelVisible = true;

            sectionPanel?.classList.add('is-visible');
            sectionToggleButton?.classList.add('d-none');

            setSectionEnabled(true);

            log('Herramienta de corte activada.');
        }

        function hideSectionPanel() {
            sectionPanelVisible = false;

            sectionPanel?.classList.remove('is-visible');
            sectionToggleButton?.classList.remove('d-none');

            setSectionEnabled(false);

            log('Herramienta de corte ocultada.');
        }

        /*
         * ==========================================
         * THAT OPEN - SISTEMA NATIVO DE CORTE
         * ==========================================
         */

        function updateSectionPlane() {
            if (!modelRoot) return;

            /*
             * Actualizamos el plano en coordenadas locales IFC.
             *
             * n = (0, 0, -1)
             * d = altura
             *
             * Se conserva la parte inferior del edificio.
             */
            sectionPlaneLocal.set(
                new THREE.Vector3(0, -1, 0),
                sectionHeight
            );

            /*
             * Transformamos el plano a coordenadas mundiales.
             * Esto respeta modelRoot, coordinateRoot y trackingRoot.
             */
            modelRoot.updateMatrixWorld(true);

            sectionPlaneWorld
                .copy(sectionPlaneLocal)
                .applyMatrix4(modelRoot.matrixWorld);
        }

        function applySectionToMaterial(material) {
            if (!material) return;

            /*
             * El plano visual se aplica a los materiales
             * que administra Fragments.
             *
             * No recorremos el Object3D del modelo.
             */
            if (!('clippingPlanes' in material)) return;

            material.clippingPlanes = sectionEnabled
                ? [sectionPlaneWorld]
                : [];

            material.needsUpdate = true;
        }

        function setSectionEnabled(enabled) {
            sectionEnabled = !!enabled;

            updateSectionPlane();

            for (const material of sectionMaterials) {
                applySectionToMaterial(material);
            }

            if (loadedModel) {
                /*
                 * Fragments recibe los planos activos mediante
                 * getClippingPlanesEvent.
                 */
                try {
                    fragments?.core.update(true);
                } catch (error) {
                    console.warn(
                        '[AR Viewer] No se pudo actualizar el corte:',
                        error
                    );
                }
            }
        }

        function registerFragmentsMaterial(material) {
            if (!material) return;

            sectionMaterials.add(material);

            applySectionToMaterial(material);
        }

        function registerFragmentsMaterials() {
            if (!fragments) return;

            /*
             * Se registra antes de cargar el modelo.
             * Así recibimos los materiales a medida que
             * Fragments los incorpora.
             */
            fragments.core.models.materials.list.onItemSet.add(
                ({ value }) => {
                    registerFragmentsMaterial(value);
                }
            );

            log('Registro de materiales de corte preparado.');
        }

        function configureModelClipping(model) {
            if (!model) return;

            /*
             * API nativa de That Open Fragments.
             *
             * El worker recibe los planos activos del modelo.
             */
            model.getClippingPlanesEvent = () => {
                return sectionEnabled
                    ? [sectionPlaneWorld]
                    : [];
            };

            log('Evento nativo de clipping configurado.');
        }

        /*
         * ==========================================
         * FRAGMENTS
         * ==========================================
         */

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

            /*
             * Registrar los materiales antes de cargar el FRAG.
             */
            registerFragmentsMaterials();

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

console.log('MODEL:', model);
console.log('BOX:', model.box);
console.log('OBJECT:', model.object);
console.log('MODEL KEYS:', Object.keys(model));

console.log('BBOX:', model._bbox);
console.log('BOX MANAGER:', model._boxManager);
console.log('BOX MANAGER KEYS:', Object.keys(model._boxManager ?? {}));

console.log('BOX MANAGER PROTOTYPE:', Object.getOwnPropertyNames(
    Object.getPrototypeOf(model._boxManager)
));

console.log('BBOX MANAGER:', model._boxManager);

model._boxManager.getMergedBox().then(box => {
    console.log('MERGED BOX:', box);
    console.log('MIN:', box?.min);
    console.log('MAX:', box?.max);
    console.log('SIZE:', box?.getSize(new THREE.Vector3()));
}).catch(error => {
    console.error('ERROR BOX:', error);
});
                /*
                 * Configurar clipping después de que el modelo
                 * esté cargado y adjuntado a su jerarquía AR.
                 */
                configureModelClipping(model);

                updateSectionPlane();

                modelRoot.updateMatrixWorld(true);

                /*
                 * Habilitar recorte local del renderer.
                 */
                renderer.localClippingEnabled = true;

                /*
                 * Habilitar el botón de tijeras.
                 */
                if (sectionToggleButton) {
                    sectionToggleButton.disabled = false;
                }

                /*
                 * Actualizar los materiales que ya estén registrados.
                 */
                for (const material of sectionMaterials) {
                    applySectionToMaterial(material);
                }

                fragments?.core.update(true);

                setModelStatus('Modelo cargado');

                log('Modelo adjuntado:', model.modelId);
            } catch (error) {
                console.error(
                    '[AR Viewer] Error adjuntando modelo:',
                    error
                );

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

                /*
                 * IMPORTANTE:
                 * core.load devuelve directamente el modelo cargado.
                 *
                 * Evitamos consultar fragments.list.get() antes
                 * de que el worker haya terminado de registrar el modelo.
                 */
                const model = await fragments.core.load(buffer, {
                    modelId: activeFragmentId,
                });

                if (!model) {
                    throw new Error(
                        'Fragments terminó la carga, pero no devolvió el modelo.'
                    );
                }

                attachLoadedModel(model);

                log('Modelo FRAG cargado correctamente.');
            } finally {
                loadingModel = false;
            }
        }

        /*
         * ==========================================
         * JERARQUÍA DE ESCENA
         * ==========================================
         */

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

            /*
             * Conversión de IFC Z-up al espacio de MindAR.
             */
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

        /*
         * ==========================================
         * MINDAR
         * ==========================================
         */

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

            /*
             * Activar clipping local para los materiales
             * administrados por Fragments.
             */
            renderer.localClippingEnabled = true;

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

        /*
         * ==========================================
         * SEGUIMIENTO SUAVIZADO
         * ==========================================
         */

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

            anchor.group.updateMatrixWorld(true);

            anchor.group.matrixWorld.decompose(
                trackingPosition,
                trackingQuaternion,
                trackingScale
            );

            if (!trackingPoseInitialized) {
                trackingRoot.position.copy(trackingPosition);
                trackingRoot.quaternion.copy(trackingQuaternion);
                trackingRoot.scale.copy(trackingScale);

                trackingPoseInitialized = true;

                trackingRoot.updateMatrixWorld(true);

                return;
            }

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

        /*
         * ==========================================
         * DIAGNÓSTICO
         * ==========================================
         */

        function diagnoseFragments() {
            if (!renderer || !loadedModel) return;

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
                sectionEnabled,
                sectionPanelVisible,
                sectionHeight,
                calls: renderer.info.render.calls,
                triangles: renderer.info.render.triangles,
                geometries: renderer.info.memory.geometries,
                textures: renderer.info.memory.textures,
            });
        }

        /*
         * ==========================================
         * RENDERIZADO
         * ==========================================
         */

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

                    /*
                     * El plano mundial debe seguir la transformación
                     * del marcador AR.
                     */
                    if (sectionEnabled && modelRoot) {
                        updateSectionPlane();
                    }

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

        /*
         * ==========================================
         * REDIMENSIONADO
         * ==========================================
         */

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

        /*
         * ==========================================
         * INICIALIZACIÓN
         * ==========================================
         */

        async function initialize() {
            if (initialized || initializing) return;

            initializing = true;
            disposed = false;

            try {
                validateExperience();

                createSectionControls();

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

        /*
         * ==========================================
         * INICIO DE EXPERIENCIA
         * ==========================================
         */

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

        /*
         * ==========================================
         * DETENER EXPERIENCIA
         * ==========================================
         */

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

            /*
             * Desactivar el corte al salir de la experiencia.
             */
            hideSectionPanel();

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

        /*
         * ==========================================
         * LIBERAR RECURSOS
         * ==========================================
         */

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

                sectionMaterials.clear();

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

            sectionToggleButton?.remove();
            sectionPanel?.remove();

            root.querySelector('[data-ar-section-styles]')?.remove();

            sectionToggleButton = null;
            sectionPanel = null;
            sectionSlider = null;
            sectionValueLabel = null;
            sectionCloseButton = null;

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

            sectionEnabled = false;
            sectionPanelVisible = false;

            log('Recursos liberados.');
        }

        /*
         * ==========================================
         * EVENTOS
         * ==========================================
         */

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

    /*
     * ==========================================
     * DETECTAR VISUALIZADORES
     * ==========================================
     */

    function scanViewers() {
        document.querySelectorAll('[data-ar-viewer]').forEach((root) => {
            if (!instances.has(root)) {
                initARViewer(root);
            }
        });
    }

    /*
     * ==========================================
     * LIMPIEZA DE VISUALIZADORES
     * ==========================================
     */

    function cleanupViewers() {
        document.querySelectorAll('[data-ar-viewer]').forEach((root) => {
            const instance = instances.get(root);

            if (instance) {
                instance.dispose();
                instances.delete(root);
            }
        });
    }

    /*
     * ==========================================
     * EVENTOS LIVEWIRE
     * ==========================================
     */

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
