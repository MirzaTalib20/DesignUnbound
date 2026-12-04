/* Fit-to-screen: make each ordinary section exactly one window tall.
   Sections whose content is taller than the window have their content scaled down (CSS zoom),
   never below MIN_ZOOM so text stays readable. */
(function () {
  'use strict';
  var MIN_ZOOM = 0.72;
  var SELECTORS = [
    /* about */ '#about-studio', '#philosophy', '#team',
    /* contact */ '#contactHero', '#contact-details', '#find-studio', '.du-closing-cta',
    /* home */ '#duGoals', '#duMetrics', '#duImpact', '#duSpeciality', '#duStreams'
  ];
  var HEROES = ['about-studio', 'servicesHero', 'duProjHero', 'contactHero', 'matHero'];

  var sections = [];
  SELECTORS.forEach(function (sel) {
    document.querySelectorAll('section' + sel.replace(/^(?=[.#])/, '')).forEach(function (el) {
      if (sections.indexOf(el) === -1) sections.push(el);
    });
  });
  if (!sections.length) return;
  sections.forEach(function (s) {
    s.classList.add('fit-screen');
    if (HEROES.indexOf(s.id) > -1) s.classList.add('fit-hero');
  });

  function kids(s) {
    return Array.prototype.filter.call(s.children, function (c) {
      return getComputedStyle(c).position !== 'absolute' && getComputedStyle(c).display !== 'none';
    });
  }

  function fit(s) {
    var k = kids(s);
    k.forEach(function (c) { c.style.zoom = ''; });
    /* stacked cards cannot fit a phone screen without tiny text: let those sections scroll */
    if ((s.id === 'duSpeciality' && window.innerWidth < 768) || ((s.id === 'duImpact' || s.id === 'duMetrics' || s.id === 'duStreams') && window.innerWidth < 992) || (s.id === 'duGoals' && window.innerWidth < 768) || (s.id === 'about-studio' && window.innerWidth < 992) || (s.id === 'team' && window.innerWidth < 1024)) return;
    var vh = window.innerHeight;
    var sub = document.querySelector('.du-subnav');
    var stick = sub && getComputedStyle(sub).position === 'sticky' ? sub.offsetHeight : 0;
    var target = vh - stick;
    var z = 1;
    for (var i = 0; i < 5; i++) {
      var h = s.getBoundingClientRect().height;
      if (h <= target + 1) break;
      var cs = getComputedStyle(s);
      var pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      var content = h - pad;
      var next = Math.max(MIN_ZOOM, z * (target - pad) / content);
      if (Math.abs(next - z) < 0.005) break;
      z = next;
      k.forEach(function (c) { c.style.zoom = z.toFixed(3); });
    }
  }

  var t;
  function run() { sections.forEach(fit); }
  function schedule() { clearTimeout(t); t = setTimeout(run, 120); }
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  window.addEventListener('load', function () { run(); setTimeout(run, 600); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  run();
})();
