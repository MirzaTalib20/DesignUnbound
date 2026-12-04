// Our Principles — light, reversible-free reveal (plays once). Respects prefers-reduced-motion.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.getElementById('duSpeciality');
  if (!section) return;

  const eyebrow = section.querySelector('.du-spec-eyebrow');
  const eyebrowBar = document.getElementById('duSpecEyebrowBar');
  const heading = document.getElementById('duSpecHeading');
  const sub = document.getElementById('duSpecSub');
  const grid = document.getElementById('duPrinciplesGrid');
  const cards = Array.from(section.querySelectorAll('.du-principle'));

  /* tap / keyboard: lift one principle at a time (hover does the same on desktop) */
  cards.forEach((card) => {
    const toggle = () => {
      const was = card.classList.contains('is-active');
      cards.forEach((c) => { c.classList.remove('is-active'); c.setAttribute('aria-pressed', 'false'); });
      if (!was) { card.classList.add('is-active'); card.setAttribute('aria-pressed', 'true'); }
    };
    card.addEventListener('click', () => {
      if (window.matchMedia('(hover: none), (max-width: 767.98px)').matches) toggle();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    /* introduction: subtle fade-up */
    const introItems = [eyebrow, heading, sub].filter(Boolean);
    gsap.set(introItems, { y: 22, opacity: 0 });
    gsap.set(eyebrowBar, { scaleX: 0 });

    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 78%', once: true } })
      .to(introItems, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power2.out' }, 0)
      .to(eyebrowBar, { scaleX: 1, duration: 0.7, ease: 'power2.out' }, 0.1);

    /* principles: illustration, number, divider, title and text in a gentle stagger, row by row */
    cards.forEach((card) => {
      const art = card.querySelector('.du-p-icon-wrap');
      const num = card.querySelector('.du-p-num');
      const divider = card.querySelector('.du-p-divider');
      const text = [card.querySelector('.du-p-title-wrap'), card.querySelector('.du-p-desc')];

      gsap.set(art, { y: 22, opacity: 0, scale: 0.94 });
      gsap.set(num, { x: -14, opacity: 0 });
      gsap.set(divider, { scaleX: 0, transformOrigin: 'left center' });
      gsap.set(text, { y: 14, opacity: 0 });

      gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 88%', once: true } })
        .to(art, { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: 'power3.out' }, 0)
        .to(num, { x: 0, opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.18)
        .to(divider, { scaleX: 1, duration: 0.7, ease: 'power2.out' }, 0.24)
        .to(text, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0.3);
    });
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
