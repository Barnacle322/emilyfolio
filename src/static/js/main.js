const { createApp } = Vue;
import { initDither } from "./dither.js?v=2";
import { initCardDither } from "./cards.js?v=2";

// shared behaviour for the case study popups: Esc closes, focus starts on "All work",
// "Next project" emits next, "Back to top" scrolls the popup
const caseStudy = {
    emits: ["close", "next"],
    mounted() {
        this.onKey = (e) => e.key === "Escape" && this.$emit("close");
        addEventListener("keydown", this.onKey);
        this.$refs.close?.focus({ preventScroll: true });
    },
    unmounted() {
        removeEventListener("keydown", this.onKey);
    },
    methods: {
        toTop() {
            this.$el.scrollTo({ top: 0, behavior: "smooth" });
        },
        // the name in the top bar closes the case study and goes back to the top of the home page
        goHome() {
            this.$emit("close");
            setTimeout(() => scrollTo({ top: 0, behavior: "instant" }), 50);
        },
    },
};

const AlbumCovers = { template: "#albumcovers", mixins: [caseStudy] };
const Namaste = { template: "#namaste", mixins: [caseStudy] };
const Bob = { template: "#bob", mixins: [caseStudy] };
const Clickbuddy = { template: "#clickbuddy", mixins: [caseStudy] };
const Necoloco = { template: "#necoloco", mixins: [caseStudy] };
const Advance = { template: "#advance", mixins: [caseStudy] };
const NmLive = { template: "#nmlive", mixins: [caseStudy] };
const Webake = { template: "#webake", mixins: [caseStudy] };

const Twin = {
    template: "#twin",
};

const Threed = {
    template: "#threed",
};

const Corners = {
    template: "#corners",
};

const Story = {
    template: "#story",
};

createApp({
    data() {
        return {
            albumcovers: false,
            namaste: false,
            bob: false,
            clickbuddy: false,
            necoloco: false,
            advance: false,
            nmlive: false,
            webake: false,
            twin: false,
            threed: false,
            corners: false,
            story: false,
            bobVideoObserver: null,
            bobVideoElements: [],
        };
    },
    components: {
        AlbumCovers,
        Namaste,
        Bob,
        Clickbuddy,
        Necoloco,
        Advance,
        NmLive,
        Webake,
        Twin,
        Threed,
        Corners,
        Story,
    },
    delimiters: ["[[", "]]"],

    computed: {
        anyOpen() {
            return this.albumcovers || this.namaste || this.bob || this.clickbuddy || this.necoloco || this.advance || this.nmlive || this.webake || this.twin || this.threed || this.corners || this.story;
        },
    },

    watch: {
        bob(isOpen) {
            if (isOpen) {
                this.$nextTick(() => {
                    this.setupBobVideos();
                });
            } else {
                this.teardownBobVideos();
            }
        },
        anyOpen(isOpen) {
            // stop the page behind a case study from scrolling
            document.documentElement.style.overflow = isOpen ? "hidden" : "";
            // give each open case study its own history step, so swiping back
            // or pressing the browser's back button closes it
            if (isOpen) {
                history.pushState({ caseStudy: true }, "");
            } else if (!this.closedByBack && history.state?.caseStudy) {
                this.skipPop = true;
                history.back();
            }
            this.closedByBack = false;
        },
    },

    methods: {
        closeAll() {
            ["albumcovers", "namaste", "bob", "clickbuddy", "necoloco", "advance", "nmlive", "webake", "twin", "threed", "corners", "story"]
                .forEach((k) => (this[k] = false));
        },
        openAlbumCovers() {
            this.albumcovers = true;
        },
        openNamaste() {
            this.namaste = true;
        },
        openBob() {
            this.bob = true;
        },
        openClickbuddy() {
            this.clickbuddy = true;
        },
        openAdvance() {
            this.advance = true;
        },
        openNmLive() {
            this.nmlive = true;
        },
        openWebake() {
            this.webake = true;
        },
        openNecoloco() {
            this.necoloco = true;
        },
        openTwin() {
            this.twin = true;
        },
        openThreed() {
            this.threed = true;
        },
        openCorners() {
            this.corners = true;
        },
        openStory() {
            this.story = true;
        },
        setupBobVideos() {
            this.teardownBobVideos();

            const modal = document.querySelector('section[data-modal="bob"]');
            if (!modal) {
                return;
            }

            const videos = Array.from(
                modal.querySelectorAll("video[data-bob-video]")
            );

            if (!videos.length) {
                return;
            }

            const loadVideo = (video) => {
                if (video.dataset.loaded === "true") {
                    return;
                }

                const sourceElements = Array.from(
                    video.querySelectorAll("source[data-src]")
                );

                if (sourceElements.length) {
                    sourceElements.forEach((sourceEl) => {
                        if (!sourceEl.dataset.src) {
                            return;
                        }
                        sourceEl.src = sourceEl.dataset.src;
                    });
                    video.load();
                    video.dataset.loaded = "true";
                    return;
                }

                const fallbackSource = video.dataset.src;
                if (!fallbackSource) {
                    return;
                }

                video.src = fallbackSource;
                video.load();
                video.dataset.loaded = "true";
            };

            const playVideo = (video) => {
                if (video.dataset.autoplay !== "true") {
                    return;
                }

                const playPromise = video.play();
                if (playPromise && typeof playPromise.catch === "function") {
                    playPromise.catch(() => {});
                }
            };

            const pauseVideo = (video) => {
                if (!video.paused) {
                    video.pause();
                }
            };

            if (!("IntersectionObserver" in window)) {
                videos.forEach((video) => {
                    loadVideo(video);
                    playVideo(video);
                });

                this.bobVideoElements = videos;
                return;
            }

            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        const video = entry.target;
                        if (entry.isIntersecting) {
                            loadVideo(video);
                            playVideo(video);
                        } else {
                            pauseVideo(video);
                        }
                    });
                },
                {
                    root: modal,
                    rootMargin: "15% 0px",
                    threshold: 0.35,
                }
            );

            videos.forEach((video) => {
                if (video.dataset.priority === "true") {
                    loadVideo(video);
                    playVideo(video);
                }

                observer.observe(video);
            });

            this.bobVideoObserver = observer;
            this.bobVideoElements = videos;
        },

        teardownBobVideos() {
            if (this.bobVideoObserver) {
                this.bobVideoObserver.disconnect();
                this.bobVideoObserver = null;
            }

            if (!this.bobVideoElements || !this.bobVideoElements.length) {
                this.bobVideoElements = [];
                return;
            }

            this.bobVideoElements.forEach((video) => {
                video.pause();

                const sourceElements = Array.from(
                    video.querySelectorAll("source[data-src]")
                );

                if (sourceElements.length) {
                    sourceElements.forEach((sourceEl) => {
                        if (sourceEl.hasAttribute("src")) {
                            sourceEl.removeAttribute("src");
                        }
                    });
                }

                if (video.hasAttribute("src")) {
                    video.removeAttribute("src");
                }

                video.load();
                video.dataset.loaded = "";
            });

            this.bobVideoElements = [];
        },

    },

    mounted() {
        addEventListener("popstate", () => {
            if (this.skipPop) {
                this.skipPop = false;
                return;
            }
            if (this.anyOpen) {
                this.closedByBack = true;
                this.closeAll();
            }
        });
        // Vue has replaced the body's DOM by now, so look up the live canvases here
        this.$nextTick(() => {
            this.dithers = Array.from(
                document.querySelectorAll("canvas[data-dither]")
            ).map((canvas) => initDither(canvas, canvas.dataset.dither));
            document.querySelectorAll(".card").forEach(initCardDither);
        });
    },

    beforeUnmount() {
        this.teardownBobVideos();
        (this.dithers || []).forEach((d) => d && d.destroy());
    },
}).mount("#app");
