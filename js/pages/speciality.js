// Speciality page: material sections built from js/specialities-store.js, material gallery, lightbox and reveals
(() => {
const { gsap, ScrollTrigger } = window;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const mount = document.getElementById('duSpecialitiesMount');
const quickNav = document.getElementById('duSpecQuickNav');
const specimenDeck = document.getElementById('duSpecimenDeck');
const exploreCounter = document.getElementById('duExploreCounter');

// Lightbox State
const lb = {
  root: document.getElementById('duLightbox'),
  bg: document.getElementById('duLbBg'),
  counter: document.getElementById('duLbCounter'),
  close: document.getElementById('duLbClose'),
  prev: document.getElementById('duLbPrev'),
  next: document.getElementById('duLbNext'),
  stage: document.getElementById('duLbStage'),
  img: document.getElementById('duLbImg'),
  cap: document.getElementById('duLbCap'),
  items: [],
  index: 0,
  lastFocus: null
};

function renderLightbox() {
  const cur = lb.items[lb.index];
  if (!cur) return;
  lb.img.src = cur.url;
  lb.img.alt = cur.caption || 'Material photograph';
  lb.cap.textContent = cur.caption || '';
  lb.counter.textContent = `${String(lb.index + 1).padStart(2, '0')} / ${String(lb.items.length).padStart(2, '0')}`;
  if (!reducedMotion && gsap) {
    gsap.fromTo(lb.img, { opacity: 0.35, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.32, ease: 'power2.out' });
  }
}

function openLightbox(items, index = 0, trigger = null) {
  if (!items || !items.length) return;
  lb.items = items;
  lb.index = index;
  lb.lastFocus = trigger || document.activeElement;
  lb.root.hidden = false;
  document.body.style.overflow = 'hidden';
  renderLightbox();
  lb.close.focus();
}

function closeLightbox() {
  if (lb.root.hidden) return;
  lb.root.hidden = true;
  document.body.style.overflow = '';
  if (lb.lastFocus && lb.lastFocus.focus) lb.lastFocus.focus();
}

function stepLightbox(d) {
  if (lb.items.length <= 1) return;
  lb.index = (lb.index + d + lb.items.length) % lb.items.length;
  renderLightbox();
}

lb.close.addEventListener('click', closeLightbox);
lb.bg.addEventListener('click', closeLightbox);
lb.prev.addEventListener('click', () => stepLightbox(-1));
lb.next.addEventListener('click', () => stepLightbox(1));

window.addEventListener('keydown', (e) => {
  if (lb.root.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') stepLightbox(-1);
  if (e.key === 'ArrowRight') stepLightbox(1);
});

let touchX = 0;
lb.stage.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
lb.stage.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
}, { passive: true });

const esc = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

const calm = reducedMotion;
const pad = (n) => String(n).padStart(2, '0');

/* "Lime Plaster" -> Lime <em>Plaster</em> */
const heading = (title) => {
  const words = String(title).trim().split(/\s+/);
  const last = words.pop();
  return `${esc(words.join(' '))} <em>${esc(last)}</em>`;
};
const galleryOf = (spec) => (spec.gallery?.length ? spec.gallery : [{ url: spec.coverImage, caption: spec.title }]);
const picture = (item, alt, extra = '') => `<img src="${esc(item.url)}" alt="${esc(item.caption || alt)}" loading="lazy" decoding="async"${extra}>`;
const button = (text, kind = '') => `<button type="button" class="mx-btn${kind}" data-gallery="0"><span>${text}</span><span class="mx-btn-arrow" aria-hidden="true">↗</span></button>`;
const shot = (item, i, alt, cls = '', delay = 0, reveal = 'curtain') =>
  `<button type="button" class="mx-shot ${cls}" data-gallery="${i}" data-r="${reveal}" style="--d:${delay}s" aria-label="Enlarge: ${esc(item.caption || alt)}">${picture(item, alt)}</button>`;
const copy = (spec, action, kind) => `
  <div class="mx-copy">
    <p class="mx-kind" data-r="up">${esc(spec.label || 'Natural material')}</p>
    <h2 class="mx-title" id="${esc(spec.slug)}-title" data-r="up" style="--d:0.06s">${heading(spec.title)}</h2>
    <p class="mx-lead" data-r="up" style="--d:0.12s">${esc(spec.detailedDescription || spec.shortDescription)}</p>
    ${(spec.benefits || []).length ? `<ul class="mx-points">${spec.benefits.map((b) => `<li><strong>${esc(b.title)}</strong> ${esc(b.note || '')}</li>`).join('')}</ul>` : ''}
    <div data-r="up" style="--d:0.18s">${button(action, kind)}</div>
  </div>`;

/* ---- the layouts: each material is shown its own way ---- */
const LAYOUTS = {
  /* drag to compare the mixed material with the finished wall */
  lime(spec, g) {
    const texture = { url: spec.textureImage || g[1]?.url || spec.coverImage, caption: `${spec.title} material` };
    return `<div class="mx-wrap mx-split">
      <div class="mx-compare" data-r="curtain">
        <img src="${esc(spec.coverImage)}" alt="${esc(spec.title)} being applied" loading="lazy" decoding="async">
        <img class="mx-compare-top" src="${esc(texture.url)}" alt="${esc(texture.caption)}" loading="lazy" decoding="async">
        <span class="mx-compare-line" aria-hidden="true"><span>↔</span></span>
        <input type="range" min="6" max="94" value="52" aria-label="Compare the material with the finished application">
        <span class="mx-side mx-side--a">Material</span><span class="mx-side mx-side--b">Application</span>
      </div>
      ${copy(spec, 'View Gallery')}
    </div>`;
  },
  /* a row of photographs to swipe through */
  cseb(spec, g) {
    return `<div class="mx-wrap">
      ${copy(spec, 'View Gallery')}
      <ul class="mx-row">
        ${g.slice(0, 4).map((item, i) => `<li data-r="up" style="--d:${i * 0.1}s">${shot(item, i, spec.title, '', i * 0.1)}<p>${esc(item.caption || spec.title)}</p></li>`).join('')}
      </ul>
    </div>`;
  },
  /* one large photograph with a smaller one laid over its corner */
  rammed(spec, g) {
    return `<div class="mx-wrap mx-split mx-split--flip">
      ${copy(spec, 'View Gallery', ' mx-btn--white')}
      <div class="mx-stack">
        ${shot(g[0], 0, spec.title, 'mx-stack-main')}
        ${shot(g[1] || g[0], g[1] ? 1 : 0, spec.title, 'mx-stack-inset', 0.25)}
      </div>
    </div>`;
  },
  /* mosaic: one wide photograph over two, beside the text */
  debri(spec, g) {
    const pick = (i) => (g[i] ? i : 0);
    return `<div class="mx-wrap mx-split">
      <div class="mx-mosaic">
        ${[2, 0, 1].map((i, k) => shot(g[pick(i)], pick(i), spec.title, k ? '' : 'mx-mosaic-wide', k * 0.14)).join('')}
      </div>
      ${copy(spec, 'View Gallery')}
    </div>`;
  }
};

function buildSection(spec) {
  const gallery = galleryOf(spec);
  const type = LAYOUTS[spec.layoutType] ? spec.layoutType : 'debri';
  const sec = document.createElement('section');
  sec.className = `mx-sec mx-${type}`;
  sec.id = spec.slug;
  sec.setAttribute('aria-labelledby', `${spec.slug}-title`);
  sec.innerHTML = LAYOUTS[type](spec, gallery);

  sec.querySelectorAll('[data-gallery]').forEach((el) => {
    el.addEventListener('click', () => openLightbox(gallery, Number(el.dataset.gallery), el));
  });
  const compare = sec.querySelector('.mx-compare');
  if (compare) {
    compare.querySelector('input').addEventListener('input', (e) => compare.style.setProperty('--split', `${e.target.value}%`));
  }
  return sec;
}

/* ---- hero tiles and the floating switcher ---- */
function renderNavigation(list) {
  const track = document.querySelector('.mx-nav-track');
  quickNav.innerHTML = list.map((s, i) => `
    <a class="mx-tile" href="#${esc(s.slug)}" data-r="up" style="--d:${0.15 + i * 0.09}s">
      <img src="${esc(s.coverImage)}" alt="" decoding="async">
      <span class="mx-tile-name">${esc(s.title)}</span><span class="mx-tile-go" aria-hidden="true">↓</span>
    </a>`).join('');
  track.innerHTML = list.map((s) => `<a href="#${esc(s.slug)}">${esc(s.title.replace(/ (Wall )?Construction$/, ''))}</a>`).join('');
}

function followScroll(list) {
  const nav = document.getElementById('mxNav');
  const track = nav.querySelector('.mx-nav-track');
  const links = Array.from(track.children);
  const sections = list.map((s) => document.getElementById(s.slug));
  const after = document.getElementById('materialGallery');
  if (!sections.length) return;
  let current = -1, queued = false;
  const follow = () => {
    queued = false;
    const line = window.innerHeight * 0.42;
    nav.classList.toggle('is-shown', sections[0].getBoundingClientRect().top < line && after.getBoundingClientRect().top > line);
    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < line) idx = i; });
    if (idx === current) return;
    current = idx;
    links.forEach((l, i) => l.classList.toggle('is-active', i === idx));
    track.scrollTo({ left: links[idx].offsetLeft - (track.clientWidth - links[idx].offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  };
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener('resize', follow);
  follow();
}

/* ---- material exploration: panels that open on desktop, a swipe row on smaller screens ---- */
function renderSpecimenGallery(list) {
  let active = 0;
  specimenDeck.innerHTML = list.map((s) => `
    <article class="mx-specimen" tabindex="0">
      <img src="${esc(s.coverImage)}" alt="${esc(s.title)}" loading="lazy" decoding="async">
      <span class="mx-specimen-spine" aria-hidden="true">${esc(s.title)}</span>
      <div class="mx-specimen-body">
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.shortDescription || s.detailedDescription)}</p>
        <a href="#${esc(s.slug)}">See the technique <span aria-hidden="true">↑</span></a>
      </div>
    </article>`).join('');
  const panels = Array.from(specimenDeck.children);
  const swipe = window.matchMedia('(max-width: 991.98px)');

  const mark = (idx) => {
    active = (idx + panels.length) % panels.length;
    panels.forEach((p, i) => p.classList.toggle('is-active', i === active));
    exploreCounter.textContent = `${pad(active + 1)} / ${pad(panels.length)}`;
  };
  const go = (idx) => {
    mark(idx);
    if (swipe.matches) specimenDeck.scrollTo({ left: panels[active].offsetLeft - panels[0].offsetLeft, behavior: calm ? 'auto' : 'smooth' });
  };
  panels.forEach((p, i) => {
    p.addEventListener('mouseenter', () => { if (window.matchMedia('(hover: hover) and (min-width: 992px)').matches) mark(i); });
    p.addEventListener('click', () => { if (!swipe.matches) mark(i); });
    p.addEventListener('focusin', () => { if (!swipe.matches) mark(i); });
    p.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(active + 1);
      if (e.key === 'ArrowLeft') go(active - 1);
    });
  });
  /* keep the counter in step with swiping */
  let waiting = false;
  specimenDeck.addEventListener('scroll', () => {
    if (waiting || !swipe.matches) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      const step = panels.length > 1 ? panels[1].offsetLeft - panels[0].offsetLeft : 1;
      const end = specimenDeck.scrollLeft >= specimenDeck.scrollWidth - specimenDeck.clientWidth - 4;
      mark(end ? panels.length - 1 : Math.round(specimenDeck.scrollLeft / step));
    });
  }, { passive: true });
  document.getElementById('duExplorePrev').onclick = () => go(active - 1);
  document.getElementById('duExploreNext').onclick = () => go(active + 1);
  mark(0);
}

/* ---- reveal on view ---- */
function initAnimations() {
  if (calm) return;
  if ('IntersectionObserver' in window) {
    document.getElementById('main').classList.add('mx-anim');
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => { io.unobserve(e.target); e.target.classList.add('is-in'); });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('#main [data-r]').forEach((el) => io.observe(el));
  }
}

/* =====================================================================
   BOOT FROM THE SPECIALITIES STORE
   ===================================================================== */
async function boot() {
  const list = await window.SpecialitiesStore.list({ includeUnpublished: false });
  renderNavigation(list);
  mount.innerHTML = '';
  list.forEach((spec) => mount.appendChild(buildSection(spec)));
  renderSpecimenGallery(list);
  followScroll(list);
  initAnimations();
  /* a link straight to a material, e.g. speciality.html#lime-plaster */
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target) target.scrollIntoView();
}

boot();
})();
