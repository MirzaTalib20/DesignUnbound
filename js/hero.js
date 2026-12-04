// Hero: 3D villa, discipline cycle and entrance (needs js/hero-villa-scene.js + Three.js)
(() => {
  const hero = document.getElementById('duHero');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallback = () => hero.classList.add('is-static');

  // 3D villa: falls back to a static sky + headline if WebGL or Three.js is unavailable
  if (!window.THREE || typeof initThreeScene !== 'function') {
    fallback();
  } else {
    try {
      measureStoryRange();
      initThreeScene();
      measureStoryRange();
      onWindowScroll();
      animate(0);
      window.addEventListener('load', () => { measureStoryRange(); onWindowScroll(); });
    } catch (err) {
      console.warn('Hero villa unavailable:', err);
      fallback();
    }
  }

  // Discipline line cycles every 3.2s and steers the villa camera slightly
  const line = document.querySelector('.du-hero-disciplines');
  const words = line.querySelectorAll('.disc-word');
  if (reduce) {
    words.forEach((w) => w.classList.remove('is-active'));
  } else {
    let i = 0, timer = null;
    const show = (n) => {
      i = n;
      words.forEach((w, k) => w.classList.toggle('is-active', k === i));
      if (typeof setHeroDiscipline === 'function') setHeroDiscipline(i);
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const run = () => { stop(); timer = setInterval(() => show((i + 1) % words.length), 3200); };
    line.addEventListener('pointerenter', stop);
    line.addEventListener('pointerleave', run);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
    show(0);
    run();
  }

  // Loader: spinning mark until the page and scene are ready, then it fades to reveal the villa plan
  const loader = document.getElementById('duHeroLoader');
  if (loader) {
    let gone = false;
    const hide = () => { if (!gone) { gone = true; setTimeout(() => loader.classList.add('is-done'), 450); } };
    if (document.readyState === 'complete') hide(); else window.addEventListener('load', hide);
    setTimeout(hide, 4000); // never block the hero on a slow asset
  }

  // Stage caption: follows the villa's build progress
  const cap = document.getElementById('duStageCap');
  if (cap && !hero.classList.contains('is-static')) {
    const STAGES = [[0, 'Site'], [0.14, 'Foundation'], [0.32, 'Structure'], [0.55, 'Envelope'], [0.78, 'Spaces'], [0.93, 'The Villa']];
    const num = document.getElementById('duStageNum');
    const label = document.getElementById('duStageLabel');
    const dots = Array.from(document.querySelectorAll('#duStageDots li'));
    let cur = -1;
    const tick = () => {
      const p = typeof smoothScroll === 'number' ? smoothScroll : 0;
      let k = 0;
      STAGES.forEach((s, n) => { if (p >= s[0]) k = n; });
      if (k !== cur) {
        cur = k;
        if (label && num) {
          label.classList.add('is-swap');
          setTimeout(() => {
            label.textContent = STAGES[k][1];
            num.textContent = String(k + 1).padStart(2, '0');
            label.classList.remove('is-swap');
          }, 200);
        }
      }
      dots.forEach((d, n) => { d.classList.toggle('is-done', n <= k); d.classList.toggle('is-active', n === k); });
      if (!reduce || cur !== k) requestAnimationFrame(tick);
    };
    tick();
    if (reduce) window.addEventListener('scroll', () => requestAnimationFrame(tick), { passive: true });
  }

  // Explore in 3D: free orbit around the finished villa
  const btn3d = document.getElementById('du3dBtn');
  if (btn3d) {
    if (hero.classList.contains('is-static') || typeof toggleOrbitMode !== 'function') {
      btn3d.hidden = true;
    } else {
      const label3d = document.getElementById('du3dLabel');
      const set3d = (on) => {
        btn3d.setAttribute('aria-pressed', String(on));
        label3d.textContent = on ? 'Exit 3D' : 'Explore in 3D';
      };
      btn3d.addEventListener('click', () => set3d(toggleOrbitMode()));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hero.classList.contains('is-orbit')) set3d(toggleOrbitMode()); });
    }
  }

  // Tooltips: hotspots pinned to parts of the villa, shown once it is built
  const stage = hero.querySelector('.du-hero-stage');
  if (stage && !hero.classList.contains('is-static') && typeof buildingRoot !== 'undefined') {
    const SPOTS = [
      { t: 'Pitched roof', d: 'The long slope sheds rain and heat, rising to the back of the house.', p: [6.3, 6.0, -1.6], n: [0, 0.9, 0.45] },
      { t: 'Arched openings', d: 'Tall arched windows pull daylight deep inside and let hot air rise out.', p: [8.5, 3.6, -2.7], n: [1, 0, 0] },
      { t: 'Rear arched windows', d: 'One tall and two small arches light the upper rooms from the back.', p: [6.3, 4.3, -4.6], n: [0, 0, -1] },
      { t: 'Front verandah', d: 'A deep, shaded edge on slim posts that keeps the rooms behind it cool.', p: [0.5, 2.7, 4.3], n: [0, 0.2, 1] },
      { t: 'Sloping wing walls', d: 'Angled walls frame the entrance court and shade the ends of the verandah.', p: [5.65, 3.0, 4.4], n: [0.4, 0.2, 1] },
      { t: 'Arched window', d: 'A framed arch opens the left block to the front garden.', p: [-6.15, 2.5, 1.7], n: [0, 0, 1] },
      { t: 'Side porch', d: 'A low shed roof on slim columns gives the left block its own shaded porch.', p: [-9.3, 3.2, -0.9], n: [-1, 0.2, 0.3] },
      { t: 'Louvred courtyard', d: 'Slats filter the sun over the courtyard while letting air move through.', p: [0.55, 3.6, -5.9], n: [0, 1, 0] }
    ];
    const layer = document.createElement('div');
    layer.className = 'du-tips';
    layer.id = 'duTips';
    const tips = SPOTS.map((sp, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'du-tip';
      b.setAttribute('aria-label', sp.t + ': ' + sp.d);
      b.innerHTML = '<span class="du-tip-dot" aria-hidden="true"></span><span class="du-tip-card" role="tooltip"><b>' + sp.t + '</b>' + sp.d + '</span>';
      b.addEventListener('click', (e) => { e.stopPropagation(); const open = b.classList.contains('is-open'); tipsEls.forEach((x) => x.el.classList.remove('is-open')); if (!open) b.classList.add('is-open'); });
      layer.appendChild(b);
      return { el: b, card: b.querySelector('.du-tip-card'), p: new THREE.Vector3(...sp.p), n: new THREE.Vector3(...sp.n).normalize() };
    });
    var tipsEls = tips;
    document.addEventListener('click', () => tips.forEach((x) => x.el.classList.remove('is-open')));
    window.addEventListener('scroll', () => tips.forEach((x) => x.el.classList.remove('is-open')), { passive: true });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tips.forEach((x) => x.el.classList.remove('is-open')); });
    stage.appendChild(layer);

    const v = new THREE.Vector3(), toCam = new THREE.Vector3(), nW = new THREE.Vector3(), nm = new THREE.Matrix3();
    const place = () => {
      requestAnimationFrame(place);
      const built = typeof smoothScroll === 'number' && smoothScroll > 0.93 && typeof villaRendering !== 'undefined' && villaRendering && camera;
      layer.classList.toggle('is-on', !!built);
      if (!built) return;
      const r = stage.getBoundingClientRect();
      const small = innerWidth < 1024;
      const copyEl = hero.querySelector('.du-hero-copy');
      /* phones and tablets: keep markers clear of the headline above and the controls below */
      const topLimit = hero.classList.contains('is-orbit') ? 80 : (small && copyEl ? copyEl.getBoundingClientRect().bottom - r.top + 10 : 90);
      const bottomLimit = small ? innerHeight - 150 : innerHeight - 24;
      /* UI that must never be covered by a marker: headline, progress, scroll cue, 3D button, header */
      const avoid = Array.from(hero.querySelectorAll('.du-hero-copy, .du-hero-prog, .du-hero-scroll, .du-hero-3d'))
        .concat(Array.from(document.querySelectorAll('#duNav .nb-inner')))
        .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
        .map((el) => el.getBoundingClientRect())
        .filter((b) => b.width > 0 && b.height > 0 && getComputedStyle(hero).display !== 'none');
      const hits = (x, yAbs, pad) => avoid.some((b) => x > b.left - pad && x < b.right + pad && yAbs > b.top - pad && yAbs < b.bottom + pad);
      buildingRoot.updateMatrixWorld();
      nm.getNormalMatrix(buildingRoot.matrixWorld);
      tips.forEach((t) => {
        v.copy(t.p).applyMatrix4(buildingRoot.matrixWorld);
        nW.copy(t.n).applyMatrix3(nm).normalize();
        toCam.copy(camera.position).sub(v).normalize();
        const facing = nW.dot(toCam) > 0.12;
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;   /* the layer lives inside the stage, which scrolls with the canvas: no scroll offset */
        const on = facing && v.z < 1 && x > 24 && x < innerWidth - 24 && y > topLimit && y < bottomLimit && !hits(x, y + r.top, 18);
        t.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        t.el.classList.toggle('is-hidden', !on);
        /* slide the card sideways so it never leaves the screen */
        const half = (t.card.offsetWidth || 200) / 2;
        const tx = Math.max(10 - (x - half), Math.min(0, innerWidth - 10 - (x + half)));
        t.card.style.setProperty('--tx', tx.toFixed(1) + 'px');
        /* open the card below the marker if it would not fit above (or would run over the UI above) */
        const ch = t.card.offsetHeight || 110;
        t.el.classList.toggle('flip-y', y - 26 - ch < topLimit);
      });
    };
    place();
  }

  // Entrance: headline block rises in, staggered
  if (!reduce && window.gsap) {
    gsap.from('[data-hero-in]', { y: 26, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out', delay: 0.15, clearProps: 'transform,opacity' });
  }
})();
