// Services page: discipline tabs, training panels, sticky switcher, and reveal-on-view.
(() => {
  /**
   * Easy Studio Asset & Training Notes Configuration:
   * Define window.DU_SERVICES_MEDIA before this script to replace imagery
   * or inject approved syllabus notes without modifying page markup.
   */
  const media = window.DU_SERVICES_MEDIA || {};
  const swap = (id, url) => { const el = document.getElementById(id); if (el && url) el.src = url; };
  swap('srvHeroImg', media.heroPhoto);
  swap('duExecImg', media.executionPhoto);
  swap('duCollabImg', media.collabPhoto);
  swap('duCtaImg', media.ctaPhoto);
  const each = (list, selector, apply) => (list || []).forEach((value, i) => {
    const el = document.querySelector(selector.replace('#', i));
    if (el && value) apply(el, value);
  });
  each(media.designPhotos, '[data-disc-img="#"]', (el, url) => { el.src = url; });
  each(media.trainingPhotos, '[data-train-img="#"]', (el, url) => { el.src = url; });
  each(media.trainingNotes, '[data-train-note="#"]', (el, text) => { el.textContent = text; });

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 992px)');
  /* scroll a horizontal strip so the chosen item is in view, without moving the page */
  const centre = (strip, item) => strip.scrollTo({ left: item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });

  /* ---- design disciplines: tabs ---- */
  const tabStrip = document.querySelector('.sv-tabs');
  const tabs = Array.from(document.querySelectorAll('.sv-tab'));
  const panes = Array.from(document.querySelectorAll('.sv-pane'));
  const pick = (idx, focus) => {
    tabs.forEach((t, i) => { const on = i === idx; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    panes.forEach((p, i) => p.classList.toggle('is-active', i === idx));
    centre(tabStrip, tabs[idx]);
    if (focus) tabs[idx].focus({ preventScroll: true });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => pick(i));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); pick((i + step + tabs.length) % tabs.length, true); }
    });
  });

  /* ---- training panels: tap to open, hover on desktop ---- */
  const panels = Array.from(document.querySelectorAll('.sv-panel'));
  const open = (idx) => panels.forEach((p, i) => {
    p.classList.toggle('is-open', i === idx);
    p.querySelector('.sv-panel-btn').setAttribute('aria-expanded', String(i === idx));
  });
  panels.forEach((panel, i) => {
    panel.addEventListener('mouseenter', () => { if (mouse.matches) open(i); });
    panel.querySelector('.sv-panel-btn').addEventListener('click', () => open(i));
  });

  /* ---- sticky switcher: appears after the hero, follows the section on screen ---- */
  const nav = document.getElementById('duSubnav');
  const navTrack = nav.querySelector('.sv-nav-track');
  const navLinks = Array.from(nav.querySelectorAll('.sv-nav-link'));
  const sections = navLinks.map((l) => document.getElementById(l.dataset.section));
  const last = document.getElementById('final-cta');
  let current = 0, queued = false;
  const follow = () => {
    queued = false;
    const line = window.innerHeight * 0.42;
    nav.classList.toggle('is-shown', sections[0].getBoundingClientRect().top < line && last.getBoundingClientRect().top > line);
    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < line) idx = i; });
    if (idx === current) return;
    current = idx;
    navLinks.forEach((l, i) => l.classList.toggle('is-active', i === idx));
    centre(navTrack, navLinks[idx]);
  };
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener('resize', follow);
  follow();

  /* ---- reveal on view ---- */
  const marked = Array.from(document.querySelectorAll('[data-r]'));
  if (!calm && 'IntersectionObserver' in window) {
    document.getElementById('main').classList.add('sv-anim');
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        io.unobserve(e.target);
        e.target.classList.add('is-in');
        // once a panel has arrived, drop its stagger delay so it opens without lag
        if (e.target.classList.contains('sv-panel')) setTimeout(() => e.target.style.setProperty('--d', '0s'), 1500);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    marked.forEach((el) => io.observe(el));
  }
})();
