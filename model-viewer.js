import * as THREE from 'three';

import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';


/* =====================================
   CREATE INTERACTIVE MODEL VIEWER
===================================== */

function createModelViewer(config) {

    const container = document.getElementById(config.container);
    const loadingText = document.getElementById(config.loading);
    const solidButton = document.getElementById(config.solidButton);
    const wireframeButton = document.getElementById(config.wireframeButton);

    if (!container) return;

    let characterModel = null;
    let wireframeEnabled = false;


    /* SCENE */

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(0x050a18);


    /* CAMERA */

    const camera = new THREE.PerspectiveCamera(
        45,
        1,
        0.1,
        1000
    );

    camera.position.set(0, 1.5, 6);


    /* RENDERER */

    const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false
    });

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2)
    );

    renderer.setSize(1, 1);

    renderer.outputColorSpace = THREE.SRGBColorSpace;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;

    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";

    container.appendChild(renderer.domElement);


    /* LIGHTING */

    const ambientLight = new THREE.AmbientLight(
        0xffffff,
        0.8
    );

    scene.add(ambientLight);


    const mainLight = new THREE.DirectionalLight(
        0xffffff,
        2
    );

    mainLight.position.set(5, 8, 5);

    scene.add(mainLight);


    const blueLight = new THREE.PointLight(
        0x42bfff,
        30,
        20
    );

    blueLight.position.set(-4, 2, -3);

    scene.add(blueLight);


    /* ORBIT CONTROLS */

    const controls = new OrbitControls(
        camera,
        renderer.domElement
    );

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


    /* CURSOR */

    renderer.domElement.style.cursor = "grab";

    renderer.domElement.addEventListener("pointerdown", () => {

        renderer.domElement.style.cursor = "grabbing";

    });

    window.addEventListener("pointerup", () => {

        renderer.domElement.style.cursor = "grab";

    });

    renderer.domElement.addEventListener("pointerleave", () => {

        renderer.domElement.style.cursor = "grab";

    });


    /* RESIZE VIEWER */

    function resizeViewer() {

        const width = container.clientWidth;
        const height = container.clientHeight;

        if (width === 0 || height === 0) return;

        camera.aspect = width / height;

        camera.updateProjectionMatrix();

        renderer.setSize(width, height, false);

    }

    const resizeObserver = new ResizeObserver(resizeViewer);

    resizeObserver.observe(container);

    window.addEventListener("resize", resizeViewer);


    /* SOLID / WIREFRAME MODE */

    function setWireframe(enabled) {

        wireframeEnabled = enabled;

        if (characterModel) {

            characterModel.traverse(object => {

                if (!object.isMesh || !object.material) return;

                const materials = Array.isArray(object.material)
                    ? object.material
                    : [object.material];

                materials.forEach(material => {

                    if (material && "wireframe" in material) {

                        material.wireframe = enabled;
                        material.needsUpdate = true;

                    }

                });

            });

        }

        if (solidButton) {

            solidButton.classList.toggle("active", !enabled);

            solidButton.setAttribute(
                "aria-pressed",
                String(!enabled)
            );

        }

        if (wireframeButton) {

            wireframeButton.classList.toggle("active", enabled);

            wireframeButton.setAttribute(
                "aria-pressed",
                String(enabled)
            );

        }

    }


    solidButton?.addEventListener("click", () => {

        setWireframe(false);

    });

    wireframeButton?.addEventListener("click", () => {

        setWireframe(true);

    });


    /* LOAD FBX MODEL */

    const loader = new FBXLoader();

    const modelUrl = new URL(
        config.modelPath,
        import.meta.url
    ).href;


    loader.load(

        modelUrl,

        function (model) {

            const box = new THREE.Box3().setFromObject(model);

            const size = box.getSize(new THREE.Vector3());

            const center = box.getCenter(new THREE.Vector3());

            const maxDimension = Math.max(
                size.x,
                size.y,
                size.z
            );


            /* CENTRE AND SCALE MODEL */

            const modelGroup = new THREE.Group();

            model.position.sub(center);

            modelGroup.add(model);

            if (maxDimension > 0) {

                modelGroup.scale.setScalar(
                    3 / maxDimension
                );

            }

            characterModel = modelGroup;

            scene.add(modelGroup);


            /* RESET CAMERA */

            controls.target.set(0, 0, 0);

            camera.position.set(0, 1.5, 6);

            controls.update();

            resizeViewer();

            setWireframe(wireframeEnabled);

            if (loadingText) {

                loadingText.style.display = "none";

            }

        },


        /* LOADING PROGRESS */

        function (progress) {

            if (loadingText && progress.total > 0) {

                const percent = Math.round(
                    (progress.loaded / progress.total) * 100
                );

                loadingText.textContent =
                    `LOADING MODEL... ${percent}%`;

            }

        },


        /* LOADING ERROR */

        function (error) {

            console.error(
                "FBX loading error:",
                modelUrl,
                error
            );

            if (loadingText) {

                loadingText.textContent =
                    "MODEL FAILED TO LOAD — CHECK THE CONSOLE";

                loadingText.style.display = "block";

            }

        }

    );


    /* ANIMATION LOOP */

    function animate() {

        requestAnimationFrame(animate);

        if (
            container.clientWidth === 0 ||
            container.clientHeight === 0
        ) return;

        controls.update();

        renderer.render(scene, camera);

    }

    animate();

}


/* =====================================
   UNFINISHED CHARACTER MODEL
===================================== */

createModelViewer({

    container: "character-viewer",

    loading: "model-loading",

    solidButton: "model-solid-btn",

    wireframeButton: "model-wireframe-btn",

    modelPath: "./3d models/unfinished character 1 Blue.fbx"

});


/* =====================================
   CHIBI CHARACTER MODEL
===================================== */

createModelViewer({

    container: "chibi-viewer",

    loading: "chibi-loading",

    solidButton: "chibi-solid-btn",

    wireframeButton: "chibi-wireframe-btn",

    modelPath: "./3d models/kons gf oc.fbx"

});