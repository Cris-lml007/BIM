(() => {
    'use strict';

    const root = $wire.$el;

    if (!root || root.dataset.arDeveloperInitialized === 'true') {
        return;
    }

    root.dataset.arDeveloperInitialized = 'true';

    // =========================================================
    // ESTADO GENERAL
    // =========================================================

    let THREE;
    let OBC;
    let TransformControls;

    let components;
    let world;
    let fragments;

    let scene;
    let renderer;
    let camera;

    let modelRoot;
    let plane;
    let planeMaterial;

    let transformControls;

    let selectedModelId = null;
    let activeFragmentId = null;

    let initialized = false;
    let initializing = false;
    let generating = false;
    let loadingModel = false;

    let animationFrame = null;
    let resizeObserver = null;

    // En edición conservamos las transformaciones recibidas desde PHP.
    let initialTransformPending = true;

    // =========================================================
    // ELEMENTOS DEL DOM
    // =========================================================

    const canvasContainer = root.querySelector('[data-ar-canvas]');

    const trackingSelect = root.querySelector('[data-tracking-image]');
    const modelSelect = root.querySelector('[data-bim-model]');

    const widthInput = root.querySelector('[data-plane-width]');
    const heightInput = root.querySelector('[data-plane-height]');

    const generateButton = root.querySelector('[data-generate-mind]');
    const saveButton = root.querySelector('[data-save-experience]');

    const progressContainer = root.querySelector('[data-progress]');
    const progressBar = progressContainer?.querySelector('.progress-bar')
        ?? root.querySelector('[data-progress-bar]');

    const statusElement = root.querySelector('[data-status]');

    const transformInputs = root.querySelectorAll('[data-transform]');
    const transformModeButtons = root.querySelectorAll('[data-transform-mode]');

    const isEditing = root.dataset.editing === 'true';

    // =========================================================
    // UTILIDADES
    // =========================================================

    function getWireValue(name) {
        const element = root.querySelector(`[data-transform="${name}"]`);
        return element ? parseFloat(element.value) || 0 : 0;
    }

    function setWireProperty(name, value) {
        if (typeof $wire !== 'undefined' && typeof $wire.set === 'function') {
            $wire.set(name, value);
        }
    }

    function updateStatus(message, type = 'info') {
        if (!statusElement) return;

        statusElement.textContent = message;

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

    function updateProgress(value, message = null) {
        const percentage = Math.max(0, Math.min(100, Number(value) || 0));

        if (progressContainer) {
            progressContainer.classList.remove('d-none');
        }

        if (progressBar) {
            progressBar.style.width = `${percentage}%`;
            progressBar.setAttribute('aria-valuenow', percentage);
        }

        if (message) {
            updateStatus(message);
        }
    }

    function hideProgress() {
        if (progressContainer) {
            progressContainer.classList.add('d-none');
        }

        if (progressBar) {
            progressBar.style.width = '0%';
            progressBar.setAttribute('aria-valuenow', 0);
        }
    }

    function setButtonLoading(button, loading, loadingText = 'Procesando...') {
        if (!button) return;

        if (loading) {
            button.dataset.originalHtml = button.innerHTML;
            button.disabled = true;
            button.innerHTML = `
                <span class="spinner-border spinner-border-sm mr-2"
                      role="status"
                      aria-hidden="true"></span>
                ${loadingText}
            `;
        } else {
            button.disabled = false;

            if (button.dataset.originalHtml) {
                button.innerHTML = button.dataset.originalHtml;
                delete button.dataset.originalHtml;
            }
        }
    }

    function getSelectedTrackingImage() {
        if (!trackingSelect) return null;

        const option = trackingSelect.options[trackingSelect.selectedIndex];

        if (!option || !option.value) return null;

        return {
            id: option.value,
            url: option.dataset.imageUrl || null,
            name: option.textContent.trim(),
        };
    }

    function getSelectedModel() {
        if (!modelSelect) return null;

        const option = modelSelect.options[modelSelect.selectedIndex];

        if (!option || !option.value) return null;

        return {
            id: option.value,
            url: option.dataset.fragUrl || null,
            name: option.textContent.trim(),
        };
    }

    function getPlaneDimensions() {
        return {
            width: parseFloat(widthInput?.value) || 0.2159,
            height: parseFloat(heightInput?.value) || 0.2794,
        };
    }

    // =========================================================
    // INICIALIZACIÓN THREE.JS / OBC
    // =========================================================

    async function initializeEditor(container) {
        if (initialized || initializing || !container) {
            return;
        }

        initializing = true;

        try {
            THREE = window.THREE;
            OBC = window.OBC;
            TransformControls = window.TransformControls;

            if (!THREE || !OBC || !TransformControls) {
                throw new Error(
                    'No se encontraron las dependencias THREE, OBC o TransformControls.'
                );
            }

            components = new OBC.Components();

            world = components.get(OBC.Worlds).create();

            world.scene = new OBC.SimpleScene(components);
            world.renderer = new OBC.SimpleRenderer(components, container);
            world.camera = new OBC.SimpleCamera(components);

            components.init();

            scene = world.scene.three;
            renderer = world.renderer.three;
            camera = world.camera.three;

            world.scene.setup();

            scene.background = new THREE.Color(0x20242b);

            world.camera.controls.setLookAt(
                2,
                2,
                2,
                0,
                0,
                0
            );

            // Luces.
            const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
            scene.add(ambientLight);

            const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
            directionalLight.position.set(4, 8, 5);
            scene.add(directionalLight);

            const hemisphereLight = new THREE.HemisphereLight(
                0xffffff,
                0x444444,
                1
            );

            scene.add(hemisphereLight);

            // Grid.
            const grid = new THREE.GridHelper(10, 50, 0x555b66, 0x343942);
            scene.add(grid);

            // Plano de seguimiento.
            const dimensions = getPlaneDimensions();

            const planeGeometry = new THREE.PlaneGeometry(
                dimensions.width,
                dimensions.height
            );

            planeMaterial = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                side: THREE.DoubleSide,
                roughness: 0.85,
                metalness: 0,
            });

            plane = new THREE.Mesh(planeGeometry, planeMaterial);

            plane.rotation.x = -Math.PI / 2;
            plane.position.y = 0;

            scene.add(plane);

            // Grupo que contiene el modelo BIM.
            modelRoot = new THREE.Group();
            modelRoot.name = 'ARExperienceModel';

            scene.add(modelRoot);

            // Gizmo de transformación.
            transformControls = new TransformControls(
                camera,
                renderer.domElement
            );

            const transformHelper = transformControls.getHelper();
            scene.add(transformHelper);

            transformControls.setMode('translate');
            transformControls.setSpace('local');
            transformControls.setSize(0.8);

            transformControls.addEventListener('dragging-changed', (event) => {
                world.camera.controls.enabled = !event.value;
            });

            transformControls.addEventListener('objectChange', () => {
                syncTransformInputs();
            });

            // Inicialización del worker de Fragments.
            const workerUrl =
                'https://thatopen.github.io/engine_fragment/resources/worker.mjs';

            const workerResponse = await fetch(workerUrl);

            if (!workerResponse.ok) {
                throw new Error('No se pudo descargar el worker de Fragments.');
            }

            const workerBlob = await workerResponse.blob();
            const workerBlobUrl = URL.createObjectURL(workerBlob);

            fragments = components.get(OBC.FragmentsManager);

            await fragments.init(workerBlobUrl);
            // Mantener Fragments sincronizado con los movimientos de cámara.
            world.camera.controls.addEventListener('update', () => {
                if (fragments?.list?.size) {
                    fragments.core.update();
                }
            });

            // Actualizar la cámara asociada a los modelos cuando cambia la cámara activa.
            world.onCameraChanged.add((newCamera) => {
                for (const [, model] of fragments.list) {
                    model.useCamera(newCamera.three);
                }

                fragments.core.update(true);
            });

            // Evento cuando un modelo termina de cargarse.
fragments.list.onItemSet.add(({ value: loadedModel }) => {
    if (!loadedModel || loadedModel.modelId !== activeFragmentId) {
        return;
    }

    try {
        // Asociar la cámara antes de incorporar el modelo.
        loadedModel.useCamera(camera);

        modelRoot.clear();
        modelRoot.add(loadedModel.object);

        // Centrar la geometría dentro del grupo.
        const box = new THREE.Box3().setFromObject(modelRoot);

        if (!box.isEmpty()) {
            const center = new THREE.Vector3();
            box.getCenter(center);

            loadedModel.object.position.sub(center);
        }

        transformControls.attach(modelRoot);

        if (initialTransformPending) {
            applyTransformValues(false);
            initialTransformPending = false;
        } else {
            syncTransformInputs();
        }

        // Actualizar Fragments después de incorporar y centrar el modelo.
        fragments.core.update(true);

        // Segundo ciclo de actualización para estabilizar la carga inicial.
        requestAnimationFrame(() => {
            if (
                fragments &&
                activeFragmentId === loadedModel.modelId
            ) {
                fragments.core.update(true);
            }
        });

        updateStatus('Modelo BIM cargado correctamente.', 'success');

    } catch (error) {
        console.error('Error preparando el modelo BIM:', error);

        updateStatus(
            'El modelo se cargó, pero ocurrió un error al prepararlo.',
            'error'
        );
    }
});

            initialized = true;

            startAnimation();

            // Ajuste del renderer cuando cambia el tamaño del viewport.
            if (typeof ResizeObserver !== 'undefined') {
                resizeObserver = new ResizeObserver(() => {
                    resizeRenderer();
                });

                resizeObserver.observe(container);
            }

            window.addEventListener('resize', resizeRenderer);

        } catch (error) {
            console.error('Error inicializando el desarrollador AR:', error);

            updateStatus(
                error.message || 'No se pudo inicializar el editor 3D.',
                'error'
            );

            throw error;
        } finally {
            initializing = false;
        }
    }

    // =========================================================
    // RENDERIZADO
    // =========================================================

    function startAnimation() {
        if (animationFrame) {
            cancelAnimationFrame(animationFrame);
        }

        function animate() {
            animationFrame = requestAnimationFrame(animate);

            if (!initialized || !renderer || !scene || !camera) {
                return;
            }

            renderer.render(scene, camera);
        }

        animate();
    }

    function resizeRenderer() {
        if (!renderer || !camera || !canvasContainer) return;

        const width = canvasContainer.clientWidth;
        const height = canvasContainer.clientHeight;

        if (!width || !height) return;

        renderer.setSize(width, height);

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    }

    // =========================================================
    // TRANSFORMACIONES
    // =========================================================

    function syncTransformInputs() {
        if (!modelRoot) return;

        const values = {
            positionX: modelRoot.position.x,
            positionY: modelRoot.position.y,
            positionZ: modelRoot.position.z,

            rotationX: THREE.MathUtils.radToDeg(modelRoot.rotation.x),
            rotationY: THREE.MathUtils.radToDeg(modelRoot.rotation.y),
            rotationZ: THREE.MathUtils.radToDeg(modelRoot.rotation.z),

            scale: modelRoot.scale.x,
        };

        Object.entries(values).forEach(([name, value]) => {
            const input = root.querySelector(`[data-transform="${name}"]`);

            if (input) {
                input.value = Number(value).toFixed(4);
            }

            setWireProperty(name, value);
        });
    }

    function applyTransformValues(syncWire = true) {
        if (!modelRoot || !THREE) return;

        modelRoot.position.set(
            getWireValue('positionX'),
            getWireValue('positionY'),
            getWireValue('positionZ')
        );

        modelRoot.rotation.set(
            THREE.MathUtils.degToRad(getWireValue('rotationX')),
            THREE.MathUtils.degToRad(getWireValue('rotationY')),
            THREE.MathUtils.degToRad(getWireValue('rotationZ'))
        );

        const scaleInput = root.querySelector('[data-transform="scale"]');
        const scale = Math.max(0.001, parseFloat(scaleInput?.value) || 1);

        modelRoot.scale.setScalar(scale);

        if (syncWire) {
            syncTransformInputs();
        }
    }

    function setTransformMode(mode) {
        if (!transformControls) return;

        if (!['translate', 'rotate', 'scale'].includes(mode)) {
            return;
        }

        transformControls.setMode(mode);

        transformModeButtons.forEach((button) => {
            const active = button.dataset.transformMode === mode;

            button.classList.toggle('active', active);
            button.classList.toggle('btn-primary', active);
            button.classList.toggle('btn-outline-light', !active);
        });
    }

    // =========================================================
    // IMAGEN Y DIMENSIONES DEL PLANO
    // =========================================================

let planeTextureRequest = 0;

function updatePlaneImage(url) {
    if (!plane || !planeMaterial) {
        console.warn('[AR] El plano todavía no está inicializado.');
        return;
    }

    if (!url) {
        console.warn('[AR] No se recibió URL de imagen.');
        updateStatus('No se encontró la URL de la imagen.', 'warning');
        return;
    }

    const requestId = ++planeTextureRequest;

    updateStatus('Cargando imagen de seguimiento...', 'info');

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
        url,
        (texture) => {
            if (requestId !== planeTextureRequest) {
                texture.dispose();
                return;
            }

            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = renderer?.capabilities?.getMaxAnisotropy() || 1;

            if (planeMaterial.map) {
                planeMaterial.map.dispose();
            }

            planeMaterial.map = texture;
            planeMaterial.color.set(0xffffff);
            planeMaterial.needsUpdate = true;

            updateStatus('Imagen de seguimiento cargada.', 'success');
        },
        undefined,
        (error) => {
            if (requestId !== planeTextureRequest) return;

            console.error('[AR] Error cargando textura:', url, error);

            updateStatus(
                'No se pudo cargar la imagen. Comprueba su URL y permisos.',
                'error'
            );
        }
    );
}

    function updatePlaneDimensions(width, height, syncWire = true) {
        width = parseFloat(width);
        height = parseFloat(height);

        if (
            !plane ||
            !Number.isFinite(width) ||
            !Number.isFinite(height) ||
            width <= 0 ||
            height <= 0
        ) {
            return;
        }

        const oldGeometry = plane.geometry;

        plane.geometry = new THREE.PlaneGeometry(width, height);

        oldGeometry?.dispose();

        if (syncWire) {
            setWireProperty('planeWidth', width);
            setWireProperty('planeHeight', height);
        }
    }

    // =========================================================
    // CARGA DE MODELOS FRAG
    // =========================================================

    async function loadFrag(url, modelId) {
        if (!initialized || !fragments || !url || !modelId || loadingModel) {
            return;
        }

        loadingModel = true;

        if (modelSelect) {
            modelSelect.disabled = true;
        }

        updateStatus('Cargando modelo BIM...', 'info');

        try {
            const response = await fetch(url, {
                credentials: 'same-origin',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            if (!response.ok) {
                throw new Error(
                    `No se pudo descargar el modelo FRAG. Código: ${response.status}`
                );
            }

            const buffer = await response.arrayBuffer();

            if (!buffer.byteLength) {
                throw new Error('El archivo FRAG está vacío.');
            }

            transformControls.detach();
            modelRoot.clear();

            // Liberar el modelo anterior.
            if (
                activeFragmentId &&
                fragments.list.get(activeFragmentId)
            ) {
                try {
                    await fragments.core.disposeModel(activeFragmentId);
                } catch (disposeError) {
                    console.warn(
                        'No se pudo liberar el modelo anterior:',
                        disposeError
                    );
                }
            }

            activeFragmentId = null;
            selectedModelId = modelId;

            const fragmentId = `ar-editor-${modelId}`;

            activeFragmentId = fragmentId;

await fragments.core.load(buffer, {
    modelId: fragmentId,
});

// Actualizar inmediatamente.
fragments.core.update(true);

// Esperar dos ciclos de renderizado para que se estabilicen
// los recursos y la actualización visual de Fragments.
await new Promise((resolve) => {
    requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
    });
});

fragments.core.update(true);

        } catch (error) {
            console.error('Error cargando FRAG:', error);

            activeFragmentId = null;
            selectedModelId = null;

            modelRoot.clear();
            transformControls.detach();

            updateStatus(
                error.message || 'Error al cargar el modelo BIM.',
                'error'
            );

        } finally {
            loadingModel = false;

            if (modelSelect) {
                modelSelect.disabled = false;
            }
        }
    }

    // =========================================================
    // COMPILACIÓN MINDAR
    // =========================================================

    async function compileMindImage(imageUrl) {
        if (!window.MINDAR?.IMAGE?.Compiler) {
            throw new Error(
                'MindAR Compiler no está disponible. Revisa la importación de MindAR.'
            );
        }

        const compiler = new window.MINDAR.IMAGE.Compiler();

        updateProgress(5, 'Preparando imagen de seguimiento...');

        const image = new Image();

        image.crossOrigin = 'anonymous';

        await new Promise((resolve, reject) => {
            image.onload = resolve;

            image.onerror = () => {
                reject(
                    new Error('No se pudo cargar la imagen para compilar MindAR.')
                );
            };

            image.src = imageUrl;
        });

        updateProgress(15, 'Analizando imagen...');

        await compiler.compileImageTargets(
            [image],
            (progress) => {
                const percentage = 15 + (progress * 75);

                updateProgress(
                    percentage,
                    `Generando seguimiento: ${Math.round(progress * 100)}%`
                );
            }
        );

        updateProgress(95, 'Exportando archivo MindAR...');

        const exportedData = await compiler.exportData();

        if (!exportedData || !exportedData.byteLength) {
            throw new Error('MindAR generó un archivo vacío.');
        }

        return exportedData;
    }

    // =========================================================
    // SUBIDA DEL ARCHIVO MIND
    // =========================================================

    function uploadMindFile(file) {
        return new Promise((resolve, reject) => {
            $wire.upload(
                'mindFile',
                file,
                () => resolve(),
                (error) => {
                    reject(
                        new Error(
                            error?.message || 'Error subiendo el archivo MindAR.'
                        )
                    );
                },
                (event) => {
                    if (!event || !event.detail) return;

                    const percentage = event.detail.progress || 0;

                    updateProgress(
                        95 + (percentage * 0.05),
                        `Subiendo archivo MindAR: ${Math.round(percentage)}%`
                    );
                }
            );
        });
    }

    // =========================================================
    // GUARDAR EXPERIENCIA
    // =========================================================

    async function saveExperience() {
        if (generating || loadingModel) {
            return;
        }

        generating = true;

        const button = saveButton || generateButton;

        setButtonLoading(
            button,
            true,
            isEditing ? 'Guardando cambios...' : 'Generando experiencia...'
        );

        try {
            const trackingImage = getSelectedTrackingImage();
            const selectedModel = getSelectedModel();

            if (!trackingImage) {
                throw new Error('Selecciona una imagen de seguimiento.');
            }

            if (!selectedModel) {
                throw new Error('Selecciona un modelo BIM.');
            }

            if (!selectedModel.url) {
                throw new Error('El modelo seleccionado no tiene una URL FRAG válida.');
            }

            if (!modelRoot || !modelRoot.children.length) {
                throw new Error('Espera a que el modelo BIM termine de cargar.');
            }

            applyTransformValues();

            const dimensions = getPlaneDimensions();

            if (dimensions.width <= 0 || dimensions.height <= 0) {
                throw new Error('Las dimensiones del plano deben ser mayores a cero.');
            }

            updatePlaneDimensions(
                dimensions.width,
                dimensions.height
            );

            // En edición no se regenera el .mind:
            // el archivo sigue correspondiendo a la misma imagen.
            if (!isEditing) {
                updateProgress(0, 'Iniciando generación de experiencia...');

                const mindData = await compileMindImage(trackingImage.url);

                const mindFile = new File(
                    [mindData],
                    `tracking-${Date.now()}.mind`,
                    {
                        type: 'application/octet-stream',
                    }
                );

                await uploadMindFile(mindFile);
            }

            updateStatus(
                isEditing
                    ? 'Actualizando configuración...'
                    : 'Guardando experiencia...',
                'info'
            );

const saved = await $wire.save();

if (saved !== true) {
    hideProgress();

    updateStatus(
        'No se guardó la experiencia. Revisa los campos obligatorios.',
        'warning'
    );

    return;
}

updateProgress(100, 'Experiencia guardada correctamente.');

updateStatus(
    isEditing
        ? 'Cambios guardados correctamente.'
        : 'Experiencia creada correctamente.',
    'success'
);

            // Permitir que Livewire muestre el mensaje de sesión.
            setTimeout(() => {
                hideProgress();
const returnUrl = root.dataset.returnUrl;

if (returnUrl) {
    window.location.assign(returnUrl);
}
            }, 2500);

        } catch (error) {
            console.error('Error guardando experiencia AR:', error);

            updateStatus(
                error.message || 'No se pudo guardar la experiencia.',
                'error'
            );

        } finally {
            generating = false;
            setButtonLoading(button, false);
        }
    }

    // =========================================================
    // EVENTOS DE INTERFAZ
    // =========================================================

    function bindEvents() {
        // Imagen de seguimiento.
        if (trackingSelect) {
            if (isEditing) {
                trackingSelect.disabled = true;
                trackingSelect.title =
                    'La imagen de seguimiento no se puede cambiar durante la edición.';
            }

            trackingSelect.addEventListener('change', (event) => {
                if (isEditing) return;

                const option = event.target.options[event.target.selectedIndex];

                if (option?.dataset.imageUrl) {
                    updatePlaneImage(option.dataset.imageUrl);
                }
            });
        }

        // Modelo BIM.
        if (modelSelect) {
            modelSelect.addEventListener('change', async (event) => {
                const option = event.target.options[event.target.selectedIndex];

                if (!option?.dataset.fragUrl || !option.value) {
                    return;
                }

                await loadFrag(
                    option.dataset.fragUrl,
                    event.target.value
                );
            });
        }

        // Dimensiones del plano.
        [widthInput, heightInput].forEach((input) => {
            if (!input) return;

            input.addEventListener('change', () => {
                const dimensions = getPlaneDimensions();

                updatePlaneDimensions(
                    dimensions.width,
                    dimensions.height
                );
            });
        });

        // Transformaciones numéricas.
        transformInputs.forEach((input) => {
            input.addEventListener('input', () => {
                applyTransformValues();
            });

            input.addEventListener('change', () => {
                applyTransformValues();
            });
        });

        // Modos de gizmo.
        transformModeButtons.forEach((button) => {
            button.addEventListener('click', () => {
                setTransformMode(button.dataset.transformMode);
            });
        });

        // Guardar / generar.
        if (saveButton) {
            saveButton.addEventListener('click', (event) => {
                event.preventDefault();
                saveExperience();
            });
        } else if (generateButton) {
            generateButton.addEventListener('click', (event) => {
                event.preventDefault();
                saveExperience();
            });
        }

        // Botón alternativo de generación MindAR, si existe en la vista.
        if (
            generateButton &&
            generateButton !== saveButton
        ) {
            generateButton.addEventListener('click', (event) => {
                event.preventDefault();
                saveExperience();
            });
        }
    }

    // =========================================================
    // INICIO
    // =========================================================

    async function boot() {
        if (!canvasContainer) {
            console.error('No se encontró el contenedor [data-ar-canvas].');
            return;
        }

        try {
            updateStatus('Inicializando editor 3D...', 'info');

            await initializeEditor(canvasContainer);

            bindEvents();

            // Cargar dimensiones iniciales.
            const dimensions = getPlaneDimensions();

            updatePlaneDimensions(
                dimensions.width,
                dimensions.height,
                false
            );

            // Cargar imagen inicial.
            const trackingImage = getSelectedTrackingImage();

            if (trackingImage?.url) {
                updatePlaneImage(trackingImage.url);
            }

            // Cargar modelo inicial.
            const selectedModel = getSelectedModel();

            if (selectedModel?.url && selectedModel.id) {
                await loadFrag(
                    selectedModel.url,
                    selectedModel.id
                );
            } else {
                updateStatus(
                    'Selecciona un modelo BIM para comenzar.',
                    'warning'
                );
            }

            // Aplicar transformación inicial incluso si no hay modelo.
            // Cuando el modelo termine de cargar, el evento onItemSet
            // volverá a aplicarla si initialTransformPending sigue activo.
            if (initialTransformPending && modelRoot) {
                applyTransformValues(false);
            }

            updateStatus(
                isEditing
                    ? 'Experiencia cargada. Puedes modificar sus propiedades.'
                    : 'Editor listo para crear una experiencia AR.',
                'success'
            );

        } catch (error) {
            console.error('No se pudo iniciar el editor:', error);

            updateStatus(
                error.message || 'Error al iniciar el editor AR.',
                'error'
            );
        }
    }

    boot();

    // =========================================================
    // LIMPIEZA
    // =========================================================

    window.addEventListener('beforeunload', () => {
        if (animationFrame) {
            cancelAnimationFrame(animationFrame);
        }

        resizeObserver?.disconnect();

        window.removeEventListener('resize', resizeRenderer);
    });

})();
