// Section 07 — Creating value: the feature panel eases in, then the four tiles slide up one by one. Plays once.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.getElementById('duStreams');
  if (!section) return;

  const feature = document.getElementById('duStreamsFeature');
  const photo = section.querySelector('.du-streams-photo');
  const copy = [
    section.querySelector('.du-streams-heading'),
    section.querySelector('.du-streams-intro')
  ].filter(Boolean);
  const tiles = Array.from(section.querySelectorAll('.du-tile'));

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.set(feature, { y: 30, opacity: 0 });
    gsap.set(photo, { scale: 1.08 });
    gsap.set(copy, { y: 18, opacity: 0 });
    gsap.set(tiles, { y: 26, opacity: 0 });

    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 72%', once: true } })
      .to(feature, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, 0)
      .to(photo, { scale: 1, duration: 1.4, ease: 'power2.out' }, 0)
      .to(copy, { y: 0, opacity: 1, duration: 0.7, stagger: 0.12, ease: 'power2.out' }, 0.3)
      .to(tiles, { y: 0, opacity: 1, duration: 0.7, stagger: 0.12, ease: 'power2.out' }, 0.35);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
