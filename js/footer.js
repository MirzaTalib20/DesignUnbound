// Site footer: the name's letters, entrance on view, back to top, link tabs on phones.
(() => {
  const footer = document.querySelector('.du-footer');
  if (!footer) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const up = footer.querySelector('.ft-up');
  if (up) up.addEventListener('click', () => window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));

  /* phones show one link list at a time, picked with these buttons (hidden on wider screens by css) */
  const nav = footer.querySelector('.ft-nav');
  const columns = nav ? Array.from(nav.querySelectorAll('.ft-col')) : [];
  if (columns.length > 1) {
    const bar = document.createElement('div');
    bar.className = 'ft-tabs';
    const show = (index) => {
      columns.forEach((col, i) => col.classList.toggle('is-on', i === index));
      Array.from(bar.children).forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    };
    columns.forEach((col, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'ft-tab';
      tab.textContent = col.querySelector('.ft-head').textContent;
      tab.addEventListener('click', () => show(i));
      bar.append(tab);
    });
    nav.prepend(bar);
    nav.classList.add('is-tabbed');
    show(0);
  }

  /* split the name into letters, each with its own loose starting position */
  const drift = [-0.34, 0.42, -0.18, 0.3, -0.46, 0.2, -0.26, 0.38, -0.4, 0.16, -0.22, 0.46, -0.3];
  let index = 0;
  footer.querySelectorAll('.ft-w').forEach((word) => {
    const letters = Array.from(word.textContent).map((char) => {
      const span = document.createElement('span');
      const y = drift[index % drift.length];
      span.className = 'ft-l';
      span.textContent = char;
      span.style.setProperty('--i', index);
      span.style.setProperty('--y', `${y}em`);
      span.style.setProperty('--r', `${Math.round(y * 40)}deg`);
      index += 1;
      return span;
    });
    word.replaceChildren(...letters);
  });

  if (calm || !('IntersectionObserver' in window)) return;

  footer.classList.add('ft-anim');
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
      io.unobserve(target);
      target.classList.add('is-in');
      if (target.classList.contains('ft-sign')) setTimeout(() => target.classList.add('is-done'), 1000 + index * 60);
    });
  }, { threshold: 0.2 });
  footer.querySelectorAll('[data-ft], .ft-sign, .ft-base').forEach((el) => io.observe(el));
})();
