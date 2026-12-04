// Section 06 — Measuring progress: header fade-up, then the four indicators stagger in. Plays once.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.getElementById('duMetrics');
  if (!section) return;

  const heading = document.getElementById('duMetricsHeading');
  const intro = document.getElementById('duMetricsIntro');
  const cards = Array.from(section.querySelectorAll('.du-indicator-card'));

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.set([heading, intro], { y: 22, opacity: 0 });
    gsap.set(cards, { y: 36, opacity: 0 });

    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 75%', once: true } })
      .to([heading, intro], { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power2.out' }, 0)
      .to(cards, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.25);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
