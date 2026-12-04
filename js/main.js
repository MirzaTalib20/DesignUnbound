// Global: re-measure every ScrollTrigger once all assets have loaded
window.addEventListener("load", () => window.ScrollTrigger && ScrollTrigger.refresh());
