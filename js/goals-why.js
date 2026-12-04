// Section 09: Why Choose Us (Section 08, Goals, lives in goals.js)
(() => {
  const { gsap, ScrollTrigger, SplitText } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // Helper: prepare SVG shapes for stroke-dashoffset self-drawing
  function armStrokes(shapes) {
    shapes.forEach((s) => {
      const len = typeof s.getTotalLength === 'function' ? Math.ceil(s.getTotalLength()) : 140;
      s.style.strokeDasharray = `${len}`;
      s.style.strokeDashoffset = `${len}`;
    });
    return shapes;
  }

  function clearStrokes(shapes) {
    shapes.forEach((s) => {
      s.style.removeProperty('stroke-dasharray');
      s.style.removeProperty('stroke-dashoffset');
    });
  }

  /* =====================================================================
     DOM REFERENCES — SECTION 09
     ===================================================================== */
  const s9 = {
    section: document.getElementById('duWhy'),
    stage: document.getElementById('duWhyStage'),
    mask: document.getElementById('duWhyMask'),
    img: document.getElementById('duWhyImg'),
    caption: document.getElementById('duWhyCaption'),
    eyebrow: document.getElementById('duWhyEyebrow'),
    heading: document.getElementById('duWhyHeading'),
    railFill: document.getElementById('duWhyRailFill'),
    benefits: Array.from(document.querySelectorAll('.du-benefit'))
  };

  /* =====================================================================
     SECTION 09 ACTIVE BENEFIT CONTROLLER (SCROLL + DESKTOP HOVER + MOBILE TAP)
     ===================================================================== */
  let scrollActiveBenefit = 0;
  let hoveredBenefit = null;

  function applyActiveBenefit(idx) {
    s9.benefits.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
    });
  }

  s9.benefits.forEach((benefit, idx) => {
    benefit.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover) and (min-width: 1024px)').matches) {
        hoveredBenefit = idx;
        s9.stage.setAttribute('data-hover-benefit', String(idx));
        applyActiveBenefit(idx);
      }
    });

    benefit.addEventListener('mouseleave', () => {
      if (hoveredBenefit === idx) {
        hoveredBenefit = null;
        s9.stage.removeAttribute('data-hover-benefit');
        applyActiveBenefit(scrollActiveBenefit);
      }
    });

    benefit.addEventListener('click', () => {
      scrollActiveBenefit = idx;
      applyActiveBenefit(idx);
    });

    benefit.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        scrollActiveBenefit = idx;
        applyActiveBenefit(idx);
      }
    });
  });

  /* =====================================================================
     GSAP MATCHMEDIA — COORDINATED TIMELINES WITH CLEANUP
     ===================================================================== */
  const mm = gsap.matchMedia();

  // ---------------------------------------------------------------------
  // DESKTOP (>= 1024px): SECTION 09 (refreshPriority 0: measured after all earlier pins)
  // ---------------------------------------------------------------------
  mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
    /* ==================== SECTION 09 TIMELINE ==================== */
    const s9HeadingSplit = SplitText.create(s9.heading, { type: 'words' });   /* no mask: it crops the italic letters */

    /* entrance: heading and reasons arrive as the section scrolls in, so the pinned screen is never blank */
    gsap.set(s9HeadingSplit.words, { yPercent: 40, opacity: 0 });
    gsap.set(s9.benefits, { y: 28, opacity: 0 });
    const enter9 = gsap.timeline({ scrollTrigger: { trigger: s9.section, start: 'top 70%', toggleActions: 'play none none reverse' } });
    enter9
      .to(s9HeadingSplit.words, { yPercent: 0, opacity: 1, stagger: 0.04, duration: 0.6, ease: 'power3.out' }, 0)
      .to(s9.benefits, { y: 0, opacity: 1, stagger: 0.1, duration: 0.6, ease: 'power3.out' }, 0.2);

    /* while pinned: the photograph opens from the centre and the horizontal line fills */
    gsap.set(s9.mask, { clipPath: 'inset(0% 24% 0% 24%)' });
    gsap.set(s9.img, { yPercent: -7, scale: 1.12 });
    gsap.set(s9.railFill, { scaleX: 0, scaleY: 1 });

    const tl9 = gsap.timeline({
      scrollTrigger: {
        trigger: s9.section,
        start: 'top top',
        end: '+=130%',
        pin: true,
        scrub: 1.1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        refreshPriority: 0,
        onUpdate: (self) => {
          // Map the benefit progression window [0.04 .. 0.90] cleanly onto benefits 0..3
          const norm = Math.max(0, Math.min(0.999, (self.progress - 0.04) / 0.86));
          const nextIdx = Math.floor(norm * s9.benefits.length);
          if (nextIdx !== scrollActiveBenefit) {
            scrollActiveBenefit = nextIdx;
            if (hoveredBenefit === null) {
              applyActiveBenefit(scrollActiveBenefit);
            }
          }
        }
      }
    });

    tl9
      .to(s9.mask, { clipPath: 'inset(0% 0% 0% 0%)', duration: 34, ease: 'power2.inOut' }, 0)
      .to(s9.img, { yPercent: 7, scale: 1.0, duration: 100, ease: 'none' }, 0)
      .to(s9.railFill, { scaleX: 1, duration: 86, ease: 'none' }, 4)
      .to({}, { duration: 10 }, 90);

    // Cleanup both timelines & SplitText wrappers on breakpoint change
    return () => {
      enter9.kill();
      tl9.kill();
      s9HeadingSplit.revert();
      gsap.set([s9.mask, s9.img, s9.railFill, ...s9.benefits], { clearProps: 'all' });
    };
  });

  // ---------------------------------------------------------------------
  // TABLET & MOBILE (< 1024px): UNPINNED STACKED LAYOUTS & LIGHTWEIGHT REVEALS
  // ---------------------------------------------------------------------
  mm.add('(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)', () => {
    const cleanups = [];

    // Section 09 Lightweight Unpinned Reveals + Rail Scrub
    const s9HeadSplit = SplitText.create(s9.heading, { type: 'words' });

    const imgTl = gsap.timeline({
      scrollTrigger: {
        trigger: s9.mask,
        start: 'top 84%',
        toggleActions: 'play none none reverse'
      }
    });
    imgTl
      .fromTo(
        s9.mask,
        { clipPath: 'inset(0% 52% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'power3.out' },
        0
      )
      .fromTo(s9.img, { scale: 1.08 }, { scale: 1.0, duration: 0.9, ease: 'power2.out' }, 0);

    const mobileParallax = gsap.fromTo(
      s9.img,
      { yPercent: -4 },
      {
        yPercent: 4,
        ease: 'none',
        scrollTrigger: {
          trigger: s9.mask,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6
        }
      }
    );

    const s9TextTl = gsap.timeline({
      scrollTrigger: {
        trigger: s9.heading,
        start: 'top 85%',
        toggleActions: 'play none none reverse'
      }
    });
    s9TextTl
      .from(s9.eyebrow, { opacity: 0, x: -12, duration: 0.45, ease: 'power2.out' }, 0)
      .from(s9HeadSplit.words, { yPercent: 40, opacity: 0, stagger: 0.04, duration: 0.6, ease: 'power3.out' }, 0.06);

    const railST = ScrollTrigger.create({
      trigger: document.getElementById('duBenefitsWrap'),
      start: 'top 78%',
      end: 'bottom 76%',
      scrub: 0.6,
      onUpdate: (self) => {
        gsap.set(s9.railFill, { scaleX: 1, scaleY: self.progress });
        const idx = Math.min(s9.benefits.length - 1, Math.floor(self.progress * s9.benefits.length));
        scrollActiveBenefit = idx;
        applyActiveBenefit(idx);
      }
    });

    s9.benefits.forEach((b) => {
      const bTween = gsap.from(b, {
        y: 22,
        opacity: 0,
        duration: 0.55,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: b,
          start: 'top 88%',
          toggleActions: 'play none none reverse'
        }
      });
      cleanups.push(() => bTween.kill());
    });

    cleanups.push(() => {
      imgTl.kill();
      mobileParallax.kill();
      s9TextTl.kill();
      railST.kill();
      s9HeadSplit.revert();
      gsap.set([s9.mask, s9.img, s9.eyebrow, s9.railFill, ...s9.benefits], { clearProps: 'all' });
    });

    return () => cleanups.forEach((fn) => fn());
  });

  const refreshAll = () => ScrollTrigger.refresh();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(refreshAll);
  }
  if (!s9.img.complete) {
    s9.img.addEventListener('load', refreshAll, { once: true });
  }
})();
