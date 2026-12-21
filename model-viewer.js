import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

/* Keep the original appearance and controls; initialize only near the viewer. */
function createModelViewer(config) {
    const container = document.getElementById(config.container);
    const loadingText = document.getElementById(config.loading);
    const solidButton = document.getElementById(config.solidButton);
    const wireframeButton = document.getElementById(config.wireframeButton);
    if (!container) return;

    let characterModel = null;
    let wireframeEnabled = false;

    const showMessage = message => {
        if (!loadingText) return;
        loadingText.textContent = message;
        loadingText.style.display = "block";
    };

    showMessage("LOADING 3D MODEL…");

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (error) {
        console.error("WebGL viewer could not start:", error);
        showMessage("3D viewer unavailable. Please reload the page or try a browser with WebGL support.");
        return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a18);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 1.5, 6);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(1, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    Object.assign(renderer.domElement.style, {
        width: "100%", height: "100%", display: "block",
        touchAction: "none", cursor: "grab"
    });
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const mainLight = new THREE.DirectionalLight(0xffffff, 2);
    mainLight.position.set(5, 8, 5);
    scene.add(mainLight);
    const blueLight = new THREE.PointLight(0x42bfff, 30, 20);
    blueLight.position.set(-4, 2, -3);
    scene.add(blueLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 1;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 12;
    controls.target.set(0, 0, 0);

    renderer.domElement.addEventListener("pointerdown", () => {
        renderer.domElement.style.cursor = "grabbing";
    });
    const restoreCursor = () => { renderer.domElement.style.cursor = "grab"; };
    window.addEventListener("pointerup", restoreCursor);
    renderer.domElement.addEventListener("pointerleave", restoreCursor);

    function resizeViewer() {
        const width = container.clientWidth, height = container.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
    }
    if ("ResizeObserver" in window) new ResizeObserver(resizeViewer).observe(container);
    window.addEventListener("resize", resizeViewer);

    function setWireframe(enabled) {
        wireframeEnabled = enabled;
        characterModel?.traverse(object => {
            if (!object.isMesh || !object.material) return;
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach(material => {
                if (material && "wireframe" in material) {
                    material.wireframe = enabled;
                    material.needsUpdate = true;
                }
            });
        });
        solidButton?.classList.toggle("active", !enabled);
        solidButton?.setAttribute("aria-pressed", String(!enabled));
        wireframeButton?.classList.toggle("active", enabled);
        wireframeButton?.setAttribute("aria-pressed", String(enabled));
    }

    // Honor a display mode selected before the viewer entered the viewport.
    setWireframe(wireframeButton?.classList.contains("active") ?? false);
    solidButton?.addEventListener("click", () => setWireframe(false));
    wireframeButton?.addEventListener("click", () => setWireframe(true));

    /* Stop rendering when offscreen or in a background browser tab. */
    let visible = false;
    let frameId = null;
    function shouldRender() {
        return visible && !document.hidden && !!characterModel &&
            container.clientWidth > 0 && container.clientHeight > 0;
    }
    function renderFrame() {
        frameId = null;
        if (!shouldRender()) return;
        controls.update();
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(renderFrame);
    }
    function syncRendering() {
        if (shouldRender()) {
            resizeViewer();
            if (frameId === null) frameId = requestAnimationFrame(renderFrame);
        } else if (frameId !== null) {
            cancelAnimationFrame(frameId);
            frameId = null;
        }
    }
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
            syncRendering();
        }).observe(container);
    } else {
        const checkVisibility = () => {
            const rect = container.getBoundingClientRect();
            visible = rect.height > 0 && rect.bottom >= 0 && rect.top <= window.innerHeight;
            syncRendering();
        };
        window.addEventListener("scroll", checkVisibility, { passive: true });
        window.addEventListener("resize", checkVisibility);
        new MutationObserver(checkVisibility).observe(container.closest(".screen") || container, {
            attributes: true, attributeFilter: ["class"]
        });
        checkVisibility();
    }
    document.addEventListener("visibilitychange", syncRendering);

    /* FBX loading and progress. */
    const loader = new FBXLoader();
    const modelUrl = new URL(config.modelPath, import.meta.url).href;
    let finished = false;
    const slowTimer = setTimeout(() => {
        if (!finished) showMessage("STILL LOADING 3D MODEL… Large models may take longer. If it never appears, reload the page.");
    }, 15000);

    const showError = error => {
        finished = true;
        clearTimeout(slowTimer);
        console.error("FBX loading error:", modelUrl, error);
        showMessage("MODEL FAILED TO LOAD — Please reload the page. The project images can still be viewed.");
    };

    loader.load(modelUrl, model => {
        try {
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDimension = Math.max(size.x, size.y, size.z);
            const modelGroup = new THREE.Group();
            model.position.sub(center);
            modelGroup.add(model);
            if (maxDimension > 0) modelGroup.scale.setScalar(3 / maxDimension);
            characterModel = modelGroup;
            scene.add(modelGroup);
            controls.target.set(0, 0, 0);
            camera.position.set(0, 1.5, 6);
            controls.update();
            resizeViewer();
            setWireframe(wireframeEnabled);
            finished = true;
            clearTimeout(slowTimer);
            if (loadingText) loadingText.style.display = "none";
            syncRendering();
        } catch (error) {
            showError(error);
        }
    }, progress => {
        if (!finished && progress.total > 0) {
            const percent = Math.min(100, Math.round(progress.loaded / progress.total * 100));
            showMessage(percent === 100 ? "PREPARING 3D MODEL…" : `LOADING 3D MODEL… ${percent}%`);
        }
    }, showError);
}

/* Watch the models, but only fetch each FBX when it is near the viewport. */
function deferModelViewer(config) {
    const container = document.getElementById(config.container);
    if (!container) return;
    const solid = document.getElementById(config.solidButton);
    const wireframe = document.getElementById(config.wireframeButton);
    let started = false;

    const start = () => {
        if (started) return;
        started = true;
        createModelViewer(config);
    };

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                start();
            }
        }, { rootMargin: "450px 0px" });
        observer.observe(container);
        // A deliberate click loads the viewer even if it is just offscreen.
        solid?.addEventListener("click", () => { observer.disconnect(); start(); });
        wireframe?.addEventListener("click", () => {
            if (!started) {
                wireframe.classList.add("active");
                solid?.classList.remove("active");
                observer.disconnect();
                start();
            }
        });
    } else {
        start();
    }
}

deferModelViewer({
    container: "character-viewer",
    loading: "model-loading",
    solidButton: "model-solid-btn",
    wireframeButton: "model-wireframe-btn",
    modelPath: "./3d models/unfinished character 1 Blue.fbx"
});

deferModelViewer({
    container: "chibi-viewer",
    loading: "chibi-loading",
    solidButton: "chibi-solid-btn",
    wireframeButton: "chibi-wireframe-btn",
    modelPath: "./3d models/kons gf oc.fbx"
});

deferModelViewer({
    container: "soveyr-viewer",
    loading: "soveyr-loading",
    solidButton: "soveyr-solid-btn",
    wireframeButton: "soveyr-wireframe-btn",
    modelPath: "./3d models/soveyr.fbx"
});
