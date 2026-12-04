// About page: data hooks, nav state and the team entrance.
(() => {
  /**
   * Easy Studio Asset & Team Data Override Hooks:
   * Define window.DU_ABOUT_ASSETS or window.DU_TEAM_DATA before this script
   * to inject actual project photographs and verified team details without editing markup.
   */
  const assets = window.DU_ABOUT_ASSETS || {};
  const photo = document.getElementById('introPhoto');
  if (assets.heroPhoto && photo) photo.src = assets.heroPhoto;

  if (Array.isArray(window.DU_TEAM_DATA) && window.DU_TEAM_DATA.length) {
    // Any number of members: clone the first slot as a template, drop unused slots.
    const grid = document.getElementById('duTeamGrid');
    const template = grid.querySelector('.du-member');
    const data = window.DU_TEAM_DATA;
    while (grid.children.length < data.length) grid.appendChild(template.cloneNode(true));
    while (grid.children.length > data.length) grid.lastElementChild.remove();
    data.forEach((member, idx) => {
      const slot = grid.children[idx];
      if (member.photo) {
        const img = slot.querySelector('.du-portrait-img');
        const placeholder = slot.querySelector('.du-portrait-placeholder');
        img.src = member.photo;
        img.alt = member.name ? `${member.name}` : 'Team member portrait';
        img.classList.add('has-photo');
        if (placeholder) placeholder.style.display = 'none';
      }
      if (member.name) slot.querySelector('.du-member-name').textContent = member.name;
    });
  }

  // Team entrance: the heading and each board play once, as they come into view.
  const team = document.getElementById('team');
  if (team && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    team.classList.add('du-anim');
    const head = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      head.disconnect();
      team.classList.add('is-in');
    }, { rootMargin: '0px 0px -18% 0px' });
    head.observe(team.querySelector('.du-team-header'));
    const grid = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, i) => {
        const el = e.target;
        grid.unobserve(el);
        el.style.setProperty('--i', i);
        el.classList.add('is-in');
        setTimeout(() => el.classList.add('is-done'), i * 280 + 2400);
      });
    }, { rootMargin: '0px 0px -18% 0px' });
    team.querySelectorAll('.du-member').forEach((m) => grid.observe(m));
  }

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Philosophy: one-off entrance, then a highlight steps through the words.
  const philosophy = document.getElementById('philosophy');
  if (philosophy) {
    const lines = Array.from(philosophy.querySelectorAll('.du-phil-list li'));
    lines.forEach((li, i) => li.style.setProperty('--i', i));
    // keyboard and reduced-motion: focusing or activating a panel opens it, even when the highlight does not step on its own
    const open = (li) => lines.forEach((x) => x.classList.toggle('is-on', x === li));
    lines.forEach((li) => {
      li.addEventListener('focus', () => open(li));
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(li); } });
      if (calm) li.addEventListener('click', () => open(li));
    });
    if (!calm && 'IntersectionObserver' in window) {
      philosophy.classList.add('du-anim');
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        philosophy.classList.add('is-in');
        setTimeout(() => philosophy.classList.add('is-done'), lines.length * 130 + 1300);
      }, { rootMargin: '0px 0px -25% 0px' });
      io.observe(philosophy.querySelector('.du-phil-list'));
    }
    // while the section is on screen the highlight steps through the words; pointing or tapping holds one
    if (!calm && 'IntersectionObserver' in window) {
      let active = -1, timer = 0, visible = false;
      const show = (i) => { active = i; lines.forEach((li, k) => li.classList.toggle('is-on', k === i)); };
      const stop = () => { clearInterval(timer); timer = 0; };
      const play = () => { stop(); if (visible) timer = setInterval(() => show((active + 1) % lines.length), 1800); };
      new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (!visible) { stop(); return; }
        if (active < 0) setTimeout(() => { if (active < 0) show(0); }, 1500);   // after the words have arrived
        play();
      }, { threshold: 0.35 }).observe(philosophy.querySelector('.du-phil-list'));
      lines.forEach((li, i) => {
        li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { stop(); show(i); } });
        li.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') play(); });
        li.addEventListener('click', () => { show(i); play(); });
      });
    }
  }

  // Timeline: the line fills with the scroll, markers light as it reaches them, entries slide in once.
  const journey = document.getElementById('journey');
  if (journey && !calm && 'IntersectionObserver' in window) {
    const list = journey.querySelector('.du-tl');
    const items = Array.from(journey.querySelectorAll('.du-tl-item'));
    const heading = journey.querySelector('.du-journey-heading');
    journey.classList.add('du-anim');

    const reveal = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        reveal.unobserve(e.target);
        (e.target === heading ? journey : e.target).classList.add('is-in');
      });
    }, { rootMargin: '0px 0px -16% 0px' });
    [heading, ...items].forEach((el) => reveal.observe(el));

    let queued = false;
    const draw = () => {
      queued = false;
      const box = list.getBoundingClientRect();
      const reach = window.innerHeight * 0.68;           // the fill follows this height on the screen
      const filled = Math.max(0, Math.min(box.height, reach - box.top));
      list.style.setProperty('--p', box.height ? (filled / box.height).toFixed(4) : 0);
      items.forEach((item) => item.classList.toggle('is-on', filled >= item.offsetTop + 50));
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    draw();
  } else if (journey) {
    journey.querySelectorAll('.du-tl-item').forEach((item) => item.classList.add('is-on'));
  }

  // Nav scroll elevation state
  const nav = document.getElementById('duNav');
  const syncNav = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', syncNav, { passive: true });
  syncNav();
})();
