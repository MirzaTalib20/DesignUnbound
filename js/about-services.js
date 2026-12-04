// About (pinned reveal) + Services (pinned horizontal strip)
(() => {
  const { gsap, ScrollTrigger, SplitText } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // Shared DOM references
  const about = {
    section: document.getElementById('duAbout'),
    photoFrame: document.getElementById('photoFrame'),
    photoMask: document.getElementById('photoMask'),
    photoImg: document.getElementById('photoImg'),
    photoCaption: document.getElementById('photoCaption'),
    geoPowder: document.getElementById('geoPowder'),
    geoCoralFrame: document.getElementById('geoCoralFrame'),
    geoRedBar: document.getElementById('geoRedBar'),
    geoRedSquare: document.getElementById('geoRedSquare'),
    spineLine: document.getElementById('spineLine'),
    verticalLabel: document.getElementById('verticalLabel'),
    spineDot: document.getElementById('spineDot'),
    aboutIndex: document.getElementById('aboutIndex'),
    heading: document.getElementById('duAboutHeading'),
    copyRule: document.getElementById('copyRule'),
    paragraphs: Array.from(document.querySelectorAll('#aboutParagraphs p')),
    ctaWrap: document.getElementById('ctaWrap'),
    visual: document.getElementById('duAboutVisual'),
    content: document.querySelector('.du-about-content')
  };

  const services = {
    section: document.getElementById('duServices'),
    bgWordmark: document.getElementById('duBgWordmark'),
    band: document.getElementById('duBand'),
    strip: document.getElementById('duStrip'),
    clip: document.getElementById('duCardsClip'),
    leadCopy: document.getElementById('duLeadCopy'),
    progressFill: document.getElementById('duProgressFill'),
    cards: Array.from(document.querySelectorAll('.du-card'))
  };

  // Track live ScrollTrigger instances for accurate anchor navigation across pinned sections
  let activeAboutST = null;
  let activeServicesST = null;

  const mm = gsap.matchMedia();

  /* =====================================================================
     1. ABOUT US — DESKTOP PINNED SEQUENCE (>= 900px, ~135% SCROLL)
     refreshPriority: 2 ensures About pin spacer is always measured first
     ===================================================================== */
  mm.add('(min-width: 900px)', () => {
    const headingSplit = SplitText.create(about.heading, {
      type: 'words',
      mask: 'words'
    });

    const paraSplit = SplitText.create(about.paragraphs, {
      type: 'lines',
      mask: 'lines'
    });

    gsap.set(about.photoMask, { clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.set(about.photoFrame, {
      scale: 0.92,
      transformOrigin: 'center center'
    });
    gsap.set(about.photoImg, { yPercent: -4 });
    gsap.set(about.photoCaption, { opacity: 0, y: 12 });

    gsap.set(about.geoPowder, { scaleX: 0, opacity: 0 });
    gsap.set(about.geoCoralFrame, { scale: 0.84, opacity: 0 });
    gsap.set(about.geoRedBar, { scaleY: 0, opacity: 0 });
    gsap.set(about.geoRedSquare, { scale: 0, rotation: -12, opacity: 0 });

    gsap.set(about.spineLine, { scaleY: 0 });
    gsap.set(about.verticalLabel, { opacity: 0, y: 18 });
    gsap.set(about.spineDot, { scale: 0 });

    gsap.set(about.aboutIndex, { opacity: 0, x: -16 });
    gsap.set(headingSplit.words, { yPercent: 112, opacity: 0 });
    gsap.set(about.copyRule, { scaleX: 0 });
    gsap.set(paraSplit.lines, { yPercent: 108, opacity: 0 });
    gsap.set(about.ctaWrap, { y: 24, opacity: 0 });
    /* entrance: photo slides in from the left edge, text from the right edge, meeting in the middle */
    gsap.set(about.visual, { xPercent: -45, opacity: 0 });
    gsap.set(about.content, { xPercent: 45, opacity: 0 });

    const tl = gsap.timeline({
      scrollTrigger: {
        /* not pinned: the content builds while the section scrolls up from under the hero,
           so there is never a blank white screen between the hero and About */
        trigger: about.section,
        /* time-based, not scrubbed: the entrance plays at a fixed, smooth speed whatever the scroll speed,
           and reverses when the section is scrolled back out of view */
        start: 'top 72%',
        toggleActions: 'play none none reverse',
        invalidateOnRefresh: true,
        refreshPriority: 2
      }
    });

    activeAboutST = null; /* unpinned: anchor links use offsetTop */

    // 1, 2, 3. Clip-path mask + 0.85 -> 1.0 scale + subtle 3D perspective depth
    tl.to(about.visual, { xPercent: 0, opacity: 1, duration: 34, ease: 'power3.out' }, 0)
      .to(about.content, { xPercent: 0, opacity: 1, duration: 34, ease: 'power3.out' }, 0)
      .to(about.photoMask, { clipPath: 'inset(0% 0% 0% 0%)', duration: 30, ease: 'power3.inOut' }, 0)
      .to(about.photoFrame, { scale: 1, duration: 36, ease: 'power2.out' }, 0)
      .to(about.photoCaption, { opacity: 1, y: 0, duration: 12, ease: 'power2.out' }, 24)
      // 6. Geometric accents & vertical WHO WE ARE spine
      .to(about.geoPowder, { scaleX: 1, opacity: 0.42, duration: 20, ease: 'power3.out' }, 8)
      .to(about.geoRedBar, { scaleY: 1, opacity: 1, duration: 18, ease: 'power3.out' }, 18)
      .to(about.geoRedSquare, { scale: 1, rotation: 0, opacity: 1, duration: 16, ease: 'back.out(1.4)' }, 22)
      .to(about.geoCoralFrame, { scale: 1, opacity: 1, duration: 20, ease: 'power2.out' }, 20)
      .to(about.spineLine, { scaleY: 1, duration: 16, ease: 'power2.out' }, 14)
      .to(about.verticalLabel, { opacity: 1, y: 0, duration: 16, ease: 'power2.out' }, 18)
      .to(about.spineDot, { scale: 1, duration: 10, ease: 'power2.out' }, 24)
      .to(about.aboutIndex, { opacity: 1, x: 0, duration: 14, ease: 'power2.out' }, 18)
      // 4. Word-by-word heading reveal
      .to(headingSplit.words, { yPercent: 0, opacity: 1, stagger: 2.2, duration: 18, ease: 'power3.out' }, 22)
      .to(about.copyRule, { scaleX: 1, duration: 14, ease: 'power2.out' }, 38)
      // 5. Line-by-line paragraph reveal
      .to(paraSplit.lines, { yPercent: 0, opacity: 1, stagger: 2.6, duration: 16, ease: 'power2.out' }, 42)
      // 7. CTA appears last + brief settled hold before release
      .to(about.ctaWrap, { y: 0, opacity: 1, duration: 14, ease: 'power2.out' }, 72)
      .to({}, { duration: 4 }, 86);

    tl.timeScale(tl.duration() / 1.5); /* authored in ~100 units; plays in about 1.5s */

    /* the only scroll-linked part: a gentle parallax drift of the photo inside its frame */
    const parallax = gsap.fromTo(about.photoImg, { yPercent: -4 }, {
      yPercent: 4,
      ease: 'none',
      scrollTrigger: { trigger: about.section, start: 'top bottom', end: 'bottom top', scrub: true }
    });

    return () => {
      activeAboutST = null;
      parallax.kill();
      tl.kill();
      headingSplit.revert();
      paraSplit.revert();
      gsap.set(
        [
          about.photoMask, about.photoFrame, about.photoImg, about.photoCaption,
          about.geoPowder, about.geoCoralFrame, about.geoRedBar, about.geoRedSquare,
          about.spineLine, about.verticalLabel, about.spineDot, about.aboutIndex,
          about.copyRule, about.ctaWrap, about.visual, about.content
        ],
        { clearProps: 'all' }
      );
    };
  });

  /* =====================================================================
     1B. ABOUT US — MOBILE & TABLET UNPINNED STACK (< 900px)
     ===================================================================== */
  mm.add('(max-width: 899.98px)', () => {
    const headingSplit = SplitText.create(about.heading, {
      type: 'words',
      mask: 'words'
    });

    const paraSplit = SplitText.create(about.paragraphs, {
      type: 'lines',
      mask: 'lines'
    });

    const visualTl = gsap.timeline({
      scrollTrigger: {
        trigger: about.photoFrame,
        start: 'top 85%',
        once: true
      }
    });

    visualTl
      .fromTo(
        about.photoMask,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power3.out' },
        0
      )
      .fromTo(
        about.photoFrame,
        { scale: 0.88 },
        { scale: 1, duration: 0.95, ease: 'power2.out' },
        0
      )
      .from(
        [about.geoPowder, about.geoRedBar, about.geoRedSquare, about.geoCoralFrame],
        { opacity: 0, scale: 0.9, stagger: 0.08, duration: 0.65, ease: 'power2.out' },
        0.25
      );

    const mobileParallax = gsap.fromTo(
      about.photoImg,
      { yPercent: -5 },
      {
        yPercent: 5,
        ease: 'none',
        scrollTrigger: {
          trigger: about.photoFrame,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6
        }
      }
    );

    const textTl = gsap.timeline({
      scrollTrigger: {
        trigger: about.heading,
        start: 'top 86%',
        once: true
      }
    });

    textTl
      .from(about.verticalLabel, { opacity: 0, x: -12, duration: 0.5, ease: 'power2.out' }, 0)
      .from(headingSplit.words, { yPercent: 105, opacity: 0, stagger: 0.04, duration: 0.65, ease: 'power3.out' }, 0.08)
      .from(about.copyRule, { scaleX: 0, duration: 0.55, ease: 'power2.out' }, 0.35)
      .from(paraSplit.lines, { yPercent: 100, opacity: 0, stagger: 0.06, duration: 0.6, ease: 'power2.out' }, 0.4)
      .from(about.ctaWrap, { y: 18, opacity: 0, duration: 0.55, ease: 'power2.out' }, 0.7);

    return () => {
      visualTl.kill();
      mobileParallax.kill();
      textTl.kill();
      headingSplit.revert();
      paraSplit.revert();
    };
  });

  /* =====================================================================
     2. SERVICES — DESKTOP & TABLET: FIXED LEAD BLOCK + AUTO-SCROLLING CARDS
     No pin and no scroll-jacking: the cards drift left on their own in a seamless loop,
     ease to a stop while the pointer is over them, and only run while the section is on screen.
     ===================================================================== */
  function buildServicesAuto() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lead = services.section.querySelector('.du-lead');
    const cardsEl = document.getElementById('duCards');
    const SPEED = 42; /* px per second */

    gsap.set(services.band, { y: 0, yPercent: 102 });
    gsap.set(lead, { y: 48, opacity: 0 });

    /* entrance: band rises and the lead block fades up as the section scrolls into view */
    const intro = gsap.timeline({
      scrollTrigger: {
        trigger: services.section,
        start: 'top 80%',
        toggleActions: 'play none none reverse',
        invalidateOnRefresh: true
      }
    });
    intro
      .to(services.band, { yPercent: 0, duration: 0.9, ease: 'power3.out' }, 0)
      .to(lead, { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out' }, 0.15);

    /* reduced motion: no autoplay, the cards are simply scrollable by hand */
    if (reduced) {
      services.clip.style.overflowX = 'auto';
      services.clip.style.webkitMaskImage = 'none';
      services.clip.style.maskImage = 'none';
      return () => {
        intro.kill();
        services.clip.style.cssText = '';
        gsap.set([services.band, lead], { clearProps: 'all' });
      };
    }

    /* seamless loop: enough copies of the card row to always cover the clip, shifted by exactly one row + gap */
    const clones = [];
    const gap = () => parseFloat(getComputedStyle(services.strip).columnGap) || 0;
    const rowWidth = () => cardsEl.offsetWidth + gap();
    const need = Math.max(1, Math.ceil(services.clip.clientWidth / rowWidth()) + 1);
    for (let i = 0; i < need; i++) {
      const c = cardsEl.cloneNode(true);
      c.removeAttribute('id');
      c.setAttribute('aria-hidden', 'true');
      services.strip.appendChild(c);
      clones.push(c);
    }

    const loop = gsap.to(services.strip, {
      x: () => -rowWidth(),
      duration: () => rowWidth() / SPEED,
      ease: 'none',
      repeat: -1,
      paused: true,
      invalidateOnRefresh: true
    });

    /* run only while visible */
    const visibility = ScrollTrigger.create({
      trigger: services.section,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? loop.play() : loop.pause())
    });

    /* ease to a stop while hovering / focusing, ease back up on leave */
    const slow = () => gsap.to(loop, { timeScale: 0, duration: 0.5, overwrite: true });
    const resume = () => gsap.to(loop, { timeScale: 1, duration: 0.6, overwrite: true });
    services.clip.addEventListener('mouseenter', slow);
    services.clip.addEventListener('mouseleave', resume);

    return () => {
      services.clip.removeEventListener('mouseenter', slow);
      services.clip.removeEventListener('mouseleave', resume);
      visibility.kill();
      loop.kill();
      intro.kill();
      clones.forEach((c) => c.remove());
      gsap.set([services.band, services.strip, lead], { clearProps: 'all' });
    };
  }

  // Services Desktop (>= 1024px)
  mm.add('(min-width: 768px)', () => buildServicesAuto());


  // Services Mobile (< 768px): Unpinned swipeable cards
  mm.add('(max-width: 767.98px)', () => {
    const mobileTween = gsap.from(services.cards, {
      y: 22,
      opacity: 0,
      duration: 0.6,
      stagger: 0.08,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: services.section,
        start: 'top 78%',
        once: true
      }
    });

    return () => {
      mobileTween.kill();
      gsap.set(services.cards, { clearProps: 'transform,opacity' });
    };
  });

  /* =====================================================================
     SMOOTH PIN-AWARE ANCHOR NAVIGATION (NAV & "DISCOVER OUR APPROACH →")
     ===================================================================== */
  document.querySelectorAll('[data-scroll-target]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = link.getAttribute('data-scroll-target');
      if (target === 'about') {
        e.preventDefault();
        const y = activeAboutST ? activeAboutST.start : about.section.offsetTop;
        window.scrollTo({ top: y, behavior: 'smooth' });
      } else if (target === 'services') {
        e.preventDefault();
        // Jump right into the Services reveal (band risen & lead entering) on desktop/tablet
        const y = activeServicesST
          ? activeServicesST.start + (activeServicesST.end - activeServicesST.start) * 0.22
          : services.section.offsetTop - 60;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    });
  });

  // Refresh ScrollTrigger once fonts & hero photograph settle for pixel-accurate pins
  const refreshAll = () => ScrollTrigger.refresh();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(refreshAll);
  }
  if (!about.photoImg.complete) {
    about.photoImg.addEventListener('load', refreshAll, { once: true });
  }
})();
