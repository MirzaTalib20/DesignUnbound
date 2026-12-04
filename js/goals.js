// Section 08 — Designing for a better tomorrow: header fades up, then the three pillar cards rise in turn. Plays once.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.getElementById('duGoals');
  if (!section) return;

  const header = [
    document.getElementById('duGoalsHeading'),
    document.getElementById('duGoalsIntro')
  ].filter(Boolean);
  const cards = Array.from(section.querySelectorAll('.du-goal'));

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.set(header, { y: 22, opacity: 0 });

    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 75%', once: true } })
      .to(header, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'power2.out' }, 0);

    /* each card has its own trigger so stacked cards on phones reveal as they arrive */
    cards.forEach((card, i) => {
      const photo = card.querySelector('.du-goal-photo');
      const content = card.querySelector('.du-goal-content');
      gsap.set(card, { y: 40, opacity: 0 });
      gsap.set(photo, { scale: 1.08 });
      gsap.set(content, { y: 12, opacity: 0 });

      gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 88%', once: true }, delay: window.innerWidth >= 992 ? i * 0.12 : 0 })
        .to(card, { y: 0, opacity: 1, duration: 0.85, ease: 'power3.out' }, 0)
        .to(photo, { scale: 1, duration: 1.3, ease: 'power2.out' }, 0)
        .to(content, { y: 0, opacity: 1, duration: 0.7, ease: 'power2.out' }, 0.2);
    });
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
