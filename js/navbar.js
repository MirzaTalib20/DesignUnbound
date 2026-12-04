// Shared navbar: frosted bar state, gliding hover pill, full-screen mobile panel, "#top" links, home-page section highlight
(() => {
  const nav = document.getElementById('duNav');
  if (!nav) return;
  const panel = document.getElementById('nbPanel');
  const toggle = document.getElementById('nbToggle');
  const linksWrap = nav.querySelector('.nb-links');
  const pill = nav.querySelector('.nb-pill');
  const links = Array.from(nav.querySelectorAll('.nb-link'));
  const panelLinks = panel ? Array.from(panel.querySelectorAll('.nb-plink, .nb-pcta')) : [];
  const allLinks = links.concat(panelLinks, Array.from(nav.querySelectorAll('.nb-cta')));
  const desktop = window.matchMedia('(min-width: 860px)');

  /* ---- scrolled state ---- */
  let ticking = false;
  const onScroll = () => { ticking = false; nav.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---- gliding pill (desktop) ---- */
  const currentLink = () => links.find((l) => l.classList.contains('is-current') || l.hasAttribute('aria-current')) || null;
  const markUnder = (el) => links.forEach((l) => l.classList.toggle('is-under', l === el));   /* lets CSS recolour the link under the pill */
  const moveTo = (el) => {
    if (!pill || !el || !desktop.matches) return;
    markUnder(el);
    const wasOn = pill.classList.contains('is-on');
    if (!wasOn) pill.classList.add('is-jump');
    pill.style.width = el.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + el.offsetLeft + 'px)';
    if (!wasOn) { void pill.offsetWidth; pill.classList.add('is-on'); requestAnimationFrame(() => pill.classList.remove('is-jump')); }
  };
  const rest = () => {
    const cur = currentLink();
    if (cur) moveTo(cur); else { markUnder(null); if (pill) pill.classList.remove('is-on'); }
  };
  links.forEach((l) => {
    l.addEventListener('mouseenter', () => moveTo(l));
    l.addEventListener('focus', () => moveTo(l));
  });
  if (linksWrap) {
    linksWrap.addEventListener('mouseleave', rest);
    linksWrap.addEventListener('focusout', (e) => { if (!linksWrap.contains(e.relatedTarget)) rest(); });
  }
  window.addEventListener('resize', rest);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
  rest();

  /* ---- mobile panel ---- */
  let lastFocus = null;
  const setOpen = (open) => {
    if (!panel || !toggle) return;
    nav.classList.toggle('is-open', open);
    panel.classList.toggle('is-open', open);
    document.body.classList.toggle('nb-lock', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    panel.setAttribute('aria-hidden', String(!open));
    if (open) { lastFocus = document.activeElement; const first = panel.querySelector('.nb-plink'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 60); }
    else if (lastFocus && lastFocus.focus) { lastFocus.focus({ preventScroll: true }); lastFocus = null; }
  };
  if (toggle) toggle.addEventListener('click', () => setOpen(!panel.classList.contains('is-open')));
  panelLinks.forEach((l) => l.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (!panel || !panel.classList.contains('is-open')) return;
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key === 'Tab') {   // keep focus inside the open menu
      const f = [toggle].concat(panelLinks);
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  desktop.addEventListener('change', (e) => { if (e.matches) setOpen(false); rest(); });

  /* ---- "#top" links scroll smoothly to the top ---- */
  allLinks.concat(Array.from(nav.querySelectorAll('.nb-brand'))).forEach((a) => {
    if (a.getAttribute('href') === '#top') {
      a.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    }
  });

  /* ---- home page only: mark the section that is on screen ---- */
  const spy = [
    { key: 'home', el: document.getElementById('duHero') },
    { key: 'speciality', el: document.getElementById('duSpeciality') },
    { key: 'contact', el: document.getElementById('contact') }
  ].filter((s) => s.el);
  if (spy.length && 'IntersectionObserver' in window && !links.some((l) => l.hasAttribute('aria-current'))) {
    const visible = new Map();
    const mark = () => {
      let best = null;
      visible.forEach((ratio, key) => { if (!best || ratio > visible.get(best)) best = key; });
      document.querySelectorAll('#duNav [data-nb], #nbPanel [data-nb]').forEach((l) => l.classList.toggle('is-current', !!best && l.dataset.nb === best));
      rest();
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const key = spy.find((s) => s.el === en.target).key;
        if (en.isIntersecting) visible.set(key, en.intersectionRatio); else visible.delete(key);
      });
      mark();
    }, { threshold: [0.05, 0.25, 0.5, 0.75], rootMargin: '-30% 0px -30% 0px' });
    spy.forEach((s) => io.observe(s.el));
  }
})();
