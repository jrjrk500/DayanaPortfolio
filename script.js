document.addEventListener("DOMContentLoaded", () => {

    /* ELEMENTS */

    const landing = document.getElementById("landing");
    const portfolio = document.getElementById("portfolio");
    const enterButton = document.getElementById("enterPortfolio");

    const navigationButtons = document.querySelectorAll(".nav-button");
    const screens = document.querySelectorAll(".screen");

    if (!landing || !portfolio || !enterButton) {
        console.error("Portfolio elements could not be found.");
        return;
    }

    /* SCREEN LIST */

    const slideOrder = [
        "about",
        "project-select",
        "projects",
        "project-two",
        "objects-page",
        "animation-select",
        "animation-character-page",
        "animation-animal-page",
        "animation-environment-page"
    ];

    /* BACK BUTTON DESTINATIONS */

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

    /* NEXT BUTTON DESTINATIONS */

    const nextDestinations = {
        "about": "project-select"
    };

    /* TRANSITION OVERLAY */

    const overlay = document.createElement("div");
    overlay.className = "transition-overlay";
    document.body.appendChild(overlay);

    let transitionRunning = false;

    /* SHOW SCREEN */

    function showScreen(screenId) {

        const selectedScreen = document.getElementById(screenId);

        if (!selectedScreen) {
            console.error("Screen not found:", screenId);
            return;
        }

        screens.forEach(screen => {
            screen.classList.remove("active-screen");
            if (screen !== selectedScreen) {
                screen.querySelectorAll("video").forEach(video => video.pause());
            }
        });

        navigationButtons.forEach(button => {
            button.classList.remove("active");
        });

        selectedScreen.classList.add("active-screen");

        const navigationId =
            screenId === "about" ? "about" : "project-select";

        const selectedButton = document.querySelector(
            `.nav-button[data-screen="${navigationId}"]`
        );

        if (selectedButton) {
            selectedButton.classList.add("active");
        }

        window.scrollTo(0, 0);

    }

    /* SCREEN TRANSITION */

    function transitionTo(screenId, anchorId = null) {

        if (transitionRunning) return;
        if (!slideOrder.includes(screenId)) return;

        transitionRunning = true;

        overlay.className = "transition-overlay";
        overlay.classList.add("play");

        setTimeout(() => {

            showScreen(screenId);

            overlay.classList.remove("play");
            overlay.classList.add("finish");

        }, 500);

        setTimeout(() => {

            overlay.className = "transition-overlay";
            transitionRunning = false;

            if (anchorId) {

                const anchor = document.getElementById(anchorId);

                if (anchor) {

                    anchor.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });

                }

            }

        }, 1000);

    }

    /* ENTER PORTFOLIO */

    enterButton.addEventListener("click", () => {

        if (transitionRunning) return;

        transitionRunning = true;
        enterButton.disabled = true;

        overlay.className = "transition-overlay";
        overlay.classList.add("play");

        setTimeout(() => {

            landing.style.display = "none";
            portfolio.classList.remove("hidden");

            showScreen("about");

            overlay.classList.remove("play");
            overlay.classList.add("finish");

        }, 500);

        setTimeout(() => {

            overlay.className = "transition-overlay";
            transitionRunning = false;
            enterButton.disabled = false;

        }, 1000);

    });

    /* TOP NAVIGATION */

    navigationButtons.forEach(button => {

        button.addEventListener("click", () => {

            transitionTo(button.dataset.screen);

        });

    });

    /* PROJECT AND ANIMATION CATEGORY SELECTORS */

    document.querySelectorAll(".project-choice-button")
        .forEach(button => {

            button.addEventListener("click", () => {

                const targetScreen = button.dataset.target;
                const anchorId = button.dataset.anchor;

                transitionTo(targetScreen, anchorId);

            });

        });

    /* NEXT / BACK BUTTONS */

    screens.forEach(screen => {

        const screenId = screen.id;

        if (!slideOrder.includes(screenId)) return;

        const backDestination = backDestinations[screenId];
        const nextDestination = nextDestinations[screenId];

        if (!backDestination && !nextDestination) return;

        const controls = document.createElement("div");

        controls.className = "slide-controls";

        controls.innerHTML = `
            <span class="slide-controls-spacer"
                aria-hidden="true">
            </span>

            <button class="slide-button back-button">
                ← BACK
            </button>

            <button class="slide-button next-button">
                NEXT →
            </button>
        `;

        screen.appendChild(controls);

        const backButton = controls.querySelector(".back-button");
        const nextButton = controls.querySelector(".next-button");

        if (backDestination) {

            backButton.addEventListener("click", () => {

                transitionTo(backDestination);

            });

        } else {

            backButton.style.visibility = "hidden";

        }

        if (nextDestination) {

            nextButton.addEventListener("click", () => {

                transitionTo(nextDestination);

            });

        } else {

            nextButton.style.visibility = "hidden";

        }

    });

    /* FULLSCREEN IMAGE VIEWER */

    const lightbox = document.getElementById("image-lightbox");
    const lightboxImage = document.getElementById("lightbox-image");
    const closeLightbox = document.getElementById("close-lightbox");

    if (lightbox && lightboxImage && closeLightbox) {

        const galleryImages = document.querySelectorAll(
            ".model-gallery img"
        );

        function closeImageViewer() {

            lightbox.classList.remove("active");
            lightboxImage.src = "";

        }

        galleryImages.forEach(image => {

            image.addEventListener("click", () => {

                lightboxImage.src = image.src;
                lightboxImage.alt = image.alt;

                lightbox.classList.add("active");

            });

        });

        closeLightbox.addEventListener("click", closeImageViewer);

        lightbox.addEventListener("click", event => {

            if (event.target === lightbox) {

                closeImageViewer();

            }

        });

        document.addEventListener("keydown", event => {

            if (
                event.key === "Escape" &&
                lightbox.classList.contains("active")
            ) {

                closeImageViewer();

            }

        });

    } else {

        console.error("Fullscreen image viewer elements are missing.");

    }

});
