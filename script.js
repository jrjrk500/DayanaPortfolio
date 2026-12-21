document.addEventListener("DOMContentLoaded", () => {
    const landing = document.getElementById("landing");
    const portfolio = document.getElementById("portfolio");
    const enterButton = document.getElementById("enterPortfolio");
    const navigationButtons = document.querySelectorAll(".nav-button");
    const screens = document.querySelectorAll(".screen");

    if (!landing || !portfolio || !enterButton) {
        console.error("Portfolio elements could not be found.");
        return;
    }

    const slideOrder = [
        "about", "project-select", "projects", "project-two", "objects-page",
        "animation-select", "animation-character-page", "animation-animal-page",
        "animation-environment-page"
    ];
    const backDestinations = {
        "project-select": "about",
        "projects": "project-select",
        "project-two": "project-select",
        "objects-page": "project-select",
        "animation-select": "project-select",
        "animation-character-page": "animation-select",
        "animation-animal-page": "animation-select",
        "animation-environment-page": "animation-select"
    };
    const nextDestinations = { "about": "project-select" };
    const contentScreens = new Set([
        "projects", "project-two", "objects-page", "animation-character-page",
        "animation-animal-page", "animation-environment-page"
    ]);

    const overlay = document.createElement("div");
    overlay.className = "transition-overlay";
    document.body.appendChild(overlay);
    let transitionRunning = false;

    /* Defer every gallery image and poster until someone navigates near it. */
    const imageRequests = new WeakMap();
    let mediaObserver;
    let modelModuleRequest;

    function loadImage(image, priority = false) {
        if (imageRequests.has(image)) return imageRequests.get(image);
        const request = new Promise(resolve => {
            const originalAlt = image.alt;
            let done = false;
            const finish = success => {
                if (done) return;
                done = true;
                image.removeEventListener("load", onLoad);
                image.removeEventListener("error", onError);
                image.classList.toggle("asset-loaded", success);
                image.classList.toggle("asset-error", !success);
                if (!success) {
                    image.alt = originalAlt + " — Image failed to load. Reload the page.";
                    image.title = "Image unavailable. Try reloading the page.";
                }
                resolve(success);
            };
            const onLoad = () => finish(image.naturalWidth > 0);
            const onError = () => finish(false);
            image.addEventListener("load", onLoad);
            image.addEventListener("error", onError);
            // IntersectionObserver controls deferral; initial previews take priority.
            image.loading = "eager";
            image.fetchPriority = priority ? "high" : "auto";
            image.src = image.dataset.src;
            if (image.complete) finish(image.naturalWidth > 0);
        });
        imageRequests.set(image, request);
        return request;
    }

    function activateVideo(video) {
        if (video.classList.contains("asset-activated")) return;
        video.classList.add("asset-activated");
        video.addEventListener("loadedmetadata", () => {
            video.classList.add("video-metadata-ready");
        }, { once: true });
        if (video.dataset.poster) video.poster = video.dataset.poster;
        video.querySelectorAll("source[data-src]").forEach(source => {
            source.src = source.dataset.src;
        });
        // Do not preload large animation files. Load them when played.
        video.preload = "none";
        video.load();
    }

    function observeScreenMedia(screen) {
        mediaObserver?.disconnect();
        const media = screen.querySelectorAll("img[data-src], video");
        const activate = item => {
            if (item.tagName === "IMG") loadImage(item);
            else activateVideo(item);
        };

        if ("IntersectionObserver" in window) {
            const observer = new IntersectionObserver(entries => {
                if (!screen.classList.contains("active-screen")) return;
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        activate(entry.target);
                        observer.unobserve(entry.target);
                    }
                });
            }, { rootMargin: "350px 0px" });
            mediaObserver = observer;
            media.forEach(item => observer.observe(item));
        } else {
            // Compatibility fallback: load the open screen only.
            media.forEach(activate);
        }
    }

    function prepareModels() {
        if (modelModuleRequest) return;
        // Three.js and its loaders are not needed on the landing or other projects.
        modelModuleRequest = import("./model-viewer.js").catch(error => {
            console.error("3D viewer could not be started:", error);
            ["model-loading", "chibi-loading", "soveyr-loading"].forEach(id => {
                const message = document.getElementById(id);
                if (message) {
                    message.style.display = "block";
                    message.textContent = "3D viewer could not load. Please reload the page or try another browser.";
                }
            });
        });
    }

    /* Actual loading progress for the first few previews, not a fake timer. */
    const loader = document.getElementById("project-loading");
    const progress = document.getElementById("project-loading-progress");
    const status = document.getElementById("project-loading-status");
    const skip = document.getElementById("skip-project-loading");
    let loadingSession = 0;
    let loadingTimeout;
    let returnFocus;

    function hideProjectLoading() {
        loadingSession++;
        clearTimeout(loadingTimeout);
        if (!loader || loader.hidden) return;
        loader.hidden = true;
        portfolio.inert = false;
        landing.inert = false;
        if (returnFocus && returnFocus.getClientRects().length) {
            returnFocus.focus({ preventScroll: true });
        } else {
            document.querySelector(".nav-button.active")?.focus({ preventScroll: true });
        }
    }

    skip?.addEventListener("click", hideProjectLoading);
    loader?.addEventListener("keydown", event => {
        if (event.key === "Escape") hideProjectLoading();
        if (event.key === "Tab") {
            const actions = [...loader.querySelectorAll("button, a[href]")];
            const index = actions.indexOf(document.activeElement);
            if (event.shiftKey && index <= 0) {
                event.preventDefault();
                actions.at(-1)?.focus();
            } else if (!event.shiftKey && (index < 0 || index === actions.length - 1)) {
                event.preventDefault();
                actions[0]?.focus();
            }
        }
    });

    function startProjectLoading(screen, anchorId) {
        const anchor = anchorId && document.getElementById(anchorId);
        const previewRoot = anchor && screen.contains(anchor) ? anchor : screen;
        const previews = [...previewRoot.querySelectorAll("img[data-src]")].slice(0, 4);
        // Some anchors are headings rather than containers.
        if (!previews.length) previews.push(...[...screen.querySelectorAll("img[data-src]")].slice(0, 4));
        if (!previews.length) return;
        const requests = previews.map(image => loadImage(image, true));
        if (!loader || !progress || !status) return;
        if (previews.every(image => image.classList.contains("asset-loaded"))) return;

        hideProjectLoading();
        const session = ++loadingSession;
        let completed = 0;
        let failed = 0;
        returnFocus = document.activeElement;
        progress.value = 0;
        status.textContent = "Preparing project previews...";
        loader.hidden = false;
        portfolio.inert = true;
        landing.inert = true;
        skip?.focus({ preventScroll: true });

        // Never keep someone trapped behind a slow or failed download.
        loadingTimeout = setTimeout(hideProjectLoading, 6500);
        requests.forEach(request => {
            request.then(success => {
                if (session !== loadingSession) return;
                completed++;
                if (!success) failed++;
                progress.value = Math.round(completed / requests.length * 100);
                status.textContent = failed
                    ? `${completed}/${requests.length} checked — some previews unavailable. Reload if needed.`
                    : `${completed}/${requests.length} previews ready`;
                if (completed === requests.length) {
                    clearTimeout(loadingTimeout);
                    loadingTimeout = setTimeout(hideProjectLoading, failed ? 1800 : 250);
                }
            });
        });
    }

    /* Existing screen navigation and wipes. */
    function showScreen(screenId, anchorId = null) {
        const selectedScreen = document.getElementById(screenId);
        if (!selectedScreen) {
            console.error("Screen not found:", screenId);
            return;
        }
        hideProjectLoading();
        screens.forEach(screen => {
            screen.classList.remove("active-screen");
            if (screen !== selectedScreen) {
                screen.querySelectorAll("video").forEach(video => video.pause());
            }
        });
        navigationButtons.forEach(button => button.classList.remove("active"));
        selectedScreen.classList.add("active-screen");
        const navigationId = screenId === "about" ? "about" : "project-select";
        document.querySelector(`.nav-button[data-screen="${navigationId}"]`)?.classList.add("active");
        window.scrollTo(0, 0);

        // Prioritize a few preview files; the rest load only near the viewport.
        if (contentScreens.has(screenId)) startProjectLoading(selectedScreen, anchorId);
        observeScreenMedia(selectedScreen);
        if (screenId === "projects") prepareModels();
    }

    function transitionTo(screenId, anchorId = null) {
        if (transitionRunning || !slideOrder.includes(screenId)) return;
        if (!document.getElementById(screenId)) return;
        transitionRunning = true;
        overlay.className = "transition-overlay play";

        setTimeout(() => {
            showScreen(screenId, anchorId);
            overlay.className = "transition-overlay finish";
        }, 500);

        setTimeout(() => {
            overlay.className = "transition-overlay";
            transitionRunning = false;
            if (anchorId) {
                const anchor = document.getElementById(anchorId);
                if (anchor) {
                    const header = portfolio.querySelector(".portfolio-header");
                    if (header && getComputedStyle(header).position === "sticky") {
                        anchor.style.scrollMarginTop = (header.offsetHeight + 12) + "px";
                    }
                    anchor.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }
        }, 1000);
    }

    enterButton.addEventListener("click", () => {
        if (transitionRunning) return;
        transitionRunning = true;
        enterButton.disabled = true;
        overlay.className = "transition-overlay play";
        setTimeout(() => {
            landing.style.display = "none";
            portfolio.classList.remove("hidden");
            showScreen("about");
            overlay.className = "transition-overlay finish";
        }, 500);
        setTimeout(() => {
            overlay.className = "transition-overlay";
            transitionRunning = false;
            enterButton.disabled = false;
        }, 1000);
    });

    navigationButtons.forEach(button => {
        button.addEventListener("click", () => transitionTo(button.dataset.screen));
    });

    document.querySelectorAll(".project-choice-button").forEach(button => {
        button.addEventListener("click", () => {
            transitionTo(button.dataset.target, button.dataset.anchor);
        });
    });

    screens.forEach(screen => {
        const screenId = screen.id;
        if (!slideOrder.includes(screenId)) return;
        const backDestination = backDestinations[screenId];
        const nextDestination = nextDestinations[screenId];
        if (!backDestination && !nextDestination) return;

        const controls = document.createElement("div");
        controls.className = "slide-controls";
        controls.innerHTML = `
            <span class="slide-controls-spacer" aria-hidden="true"></span>
            <button type="button" class="slide-button back-button">← BACK</button>
            <button type="button" class="slide-button next-button">NEXT →</button>
        `;
        screen.appendChild(controls);
        const backButton = controls.querySelector(".back-button");
        const nextButton = controls.querySelector(".next-button");
        if (backDestination) backButton.addEventListener("click", () => transitionTo(backDestination));
        else backButton.style.visibility = "hidden";
        if (nextDestination) nextButton.addEventListener("click", () => transitionTo(nextDestination));
        else nextButton.style.visibility = "hidden";
    });

    /* Fullscreen image viewer remains unchanged except for unavailable images. */
    const lightbox = document.getElementById("image-lightbox");
    const lightboxImage = document.getElementById("lightbox-image");
    const closeLightbox = document.getElementById("close-lightbox");
    if (lightbox && lightboxImage && closeLightbox) {
        const closeImageViewer = () => {
            lightbox.classList.remove("active");
            lightboxImage.removeAttribute("src");
        };
        document.querySelectorAll(".model-gallery img").forEach(image => {
            image.addEventListener("click", () => {
                if (!image.complete || !image.naturalWidth) return;
                lightboxImage.src = image.currentSrc || image.src;
                lightboxImage.alt = image.alt;
                lightbox.classList.add("active");
            });
        });
        closeLightbox.addEventListener("click", closeImageViewer);
        lightbox.addEventListener("click", event => {
            if (event.target === lightbox) closeImageViewer();
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && lightbox.classList.contains("active")) closeImageViewer();
        });
    }
});
