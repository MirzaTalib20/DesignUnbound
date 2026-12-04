// Section 05 — Environmental impact: donut + connectors + priorities. Plays once; no continuous motion.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.getElementById('duImpact');
  if (!section) return;

  const intro = Array.from(section.querySelectorAll('.du-impact-overline, .du-impact-heading, .du-impact-sub'));
  const segments = Array.from(section.querySelectorAll('.du-donut-seg'));
  const door = section.querySelector('.du-donut-door');
  const lines = Array.from(section.querySelectorAll('.du-conn'));
  const logo = section.querySelector('.du-donut-logo');
  const items = Array.from(section.querySelectorAll('.du-impact-item'));

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.set(intro, { y: 22, opacity: 0 });
    gsap.set(segments, { opacity: 0, scale: 0.86, svgOrigin: '0 0' });
    gsap.set(door, { opacity: 0, scale: 1.1, svgOrigin: '0 0' });
    gsap.set(lines, { strokeDashoffset: 1 });
    gsap.set(logo, { opacity: 0, scale: 0.3, rotation: -270, svgOrigin: '0 0' });
    gsap.set(items, { y: 24, opacity: 0 });

    const tl = gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 72%', once: true } });

    tl.to(intro, { y: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: 'power2.out' }, 0)
      .to(segments, { opacity: 1, scale: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.2)
      /* logo spins in at the centre, then gives way to the villa doorway rising up */
      .to(logo, { opacity: 1, scale: 1, rotation: 0, duration: 1, ease: 'power3.out' }, 0.5)
      .to(logo, { opacity: 0, scale: 0.8, duration: 0.4, ease: 'power2.in' }, 1.6)
      .fromTo(door, { opacity: 0, y: 40 }, { opacity: 1, y: 0, scale: 1.45, duration: 0.8, ease: 'power3.out' }, 1.7)
      /* connectors grow from the donut outward */
      .to(lines, { strokeDashoffset: 0, duration: 0.8, stagger: 0.1, ease: 'power2.inOut' }, 0.9)
      .to(items, { y: 0, opacity: 1, duration: 0.7, stagger: 0.12, ease: 'power2.out' }, 0.9);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
