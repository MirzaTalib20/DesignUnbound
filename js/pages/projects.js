// Projects page: filterable portfolio, featured slider, project detail view and lightbox
// NOTE: the exported source file was cut off inside openLightbox(); everything from "renderLightbox();\n els.lightboxClose.focus()"
// onward (lightbox helpers, event bindings, URL start-up) was reconstructed. Review it against your original.
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const TAXONOMY = {
    residential: {
      label: 'Residential Projects',
      shortLabel: 'Residential',
      subcategories: ['Farmhouses', 'Villas', 'Sustainable Homes', 'Passive Houses']
    },
    commercial: {
      label: 'Commercial Projects',
      shortLabel: 'Commercial',
      subcategories: ['Resorts', 'Hospitality Projects', 'Institutional Buildings', 'Interior Projects']
    }
  };

  /* =====================================================================
     STATIC PROJECTS DATA — EDIT TITLES, LOCATIONS, COPY & IMAGE PATHS HERE
     ===================================================================== */
  const STATIC_PROJECTS = [
    {
      slug: 'coastal-courtyard-villa',
      title: 'Coastal Courtyard Villa',
      category: 'residential',
      subcategory: 'Villas',
      location: 'Alibaug, Maharashtra',
      featured: true,
      shortDescription: 'A monsoon-responsive timber and basalt stone residence organized around a shaded central rain courtyard.',
      description: 'Designed for the humid Konkan coastline, this private residence steps gently across its site beneath deep cantilevered overhangs. Living pavilions wrap an open-to-sky courtyard that draws sea breezes through slatted teak screens while shielding interiors from driving monsoon rain.',
      designApproach: 'Passive solar orientation keeps primary facades shielded from harsh western sun. High thermal mass walls paired with operable timber louvers regulate indoor comfort naturally throughout the year.',
      materials: ['Local Basalt Stone', 'Lime Plaster', 'Reclaimed Teak', 'Rainwater Harvesting'],
      additionalInfo: [
        { label: 'Typology', value: 'Private Residence' },
        { label: 'Climate Zone', value: 'Warm & Humid Coastal' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1774516534268-2a0782d063b5?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1774516534268-2a0782d063b5?auto=format&fit=crop&w=1400&q=85', caption: 'Timber louvers and deep cantilevered monsoon overhang' },
        { url: 'https://images.unsplash.com/photo-1512972972907-6d71529c5e92?auto=format&fit=crop&w=1400&q=85', caption: 'Daylit natural stone and timber living volume' },
        { url: 'https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?auto=format&fit=crop&w=1400&q=85', caption: 'Courtyard threshold and landscape integration' }
      ]
    },
    {
      slug: 'sahayadri-retreat-resort',
      title: 'Sahyadri Eco Retreat',
      category: 'commercial',
      subcategory: 'Resorts',
      location: 'Karjat, Maharashtra',
      featured: true,
      shortDescription: 'Low-impact hospitality pavilions nestled among native palms, reflective water courts, and stone walkways.',
      description: 'Set against the Western Ghats foothills, this boutique resort distributes guest suites into quiet low-rise pavilions that preserve existing tree canopies and natural stormwater contours across the land.',
      designApproach: 'Modular structural grids minimise site excavation while reflective water bodies cool prevailing winds before they enter shaded verandas.',
      materials: ['Lime-Washed Masonry', 'Natural Stone Paving', 'Bamboo Screening', 'Solar Water Heating'],
      additionalInfo: [
        { label: 'Typology', value: 'Eco-Hospitality Retreat' },
        { label: 'Strategy', value: 'Site-Preserving Masterplan' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1589923158776-cb4485d99fd6?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1589923158776-cb4485d99fd6?auto=format&fit=crop&w=1400&q=85', caption: 'Pavilion elevation beside cooling water court' },
        { url: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1400&q=85', caption: 'Sunlit architectural colonnade and sky aperture' },
        { url: 'https://images.unsplash.com/photo-1512972972907-6d71529c5e92?auto=format&fit=crop&w=1400&q=85', caption: 'Calm guest suite finished in natural wood and lime' }
      ]
    },
    {
      slug: 'orchard-stone-farmhouse',
      title: 'Orchard Stone Farmhouse',
      category: 'residential',
      subcategory: 'Farmhouses',
      location: 'Lonavala, Maharashtra',
      featured: false,
      shortDescription: 'A grounded weekend farmhouse crafted with dressed stone walls, pitched roofs, and shaded wraparound verandas.',
      description: 'Conceived as a quiet agricultural retreat, the farmhouse sits lightly along an existing mango orchard. Thick stone walls anchor the living spaces while deep verandas blur the edge between indoor dining and planted terraces.',
      designApproach: 'Traditional pitched roofing sheds heavy mountain rain into stone recharge channels while clerestory vents release warm air passively.',
      materials: ['Dressed Local Stone', 'Seasoned Timber', 'Clay Roof Tiles', 'Natural Lime Mortar'],
      additionalInfo: [
        { label: 'Typology', value: 'Agricultural Farmhouse' },
        { label: 'Landscape', value: 'Native Orchard Preservation' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1560840067-ddcaeb7831d2?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1560840067-ddcaeb7831d2?auto=format&fit=crop&w=1400&q=85', caption: 'Tactile masonry craft and natural framing' },
        { url: 'https://images.unsplash.com/photo-1600681709516-44bfdd04549d?auto=format&fit=crop&w=1400&q=85', caption: 'Hand-laid brick and stone wall detail' }
      ]
    },
    {
      slug: 'earth-light-atelier-interiors',
      title: 'Earth & Light Residence Interiors',
      category: 'commercial',
      subcategory: 'Interior Projects',
      location: 'Bandra, Mumbai',
      featured: true,
      shortDescription: 'Minimalist studio and gallery interiors shaped by tactile lime plaster, honed stone, and diffused daylight.',
      description: 'Transforming an urban Mumbai floorplate into a serene architectural studio and client gallery, the interior strips away synthetic claddings in favour of breathable lime walls, reclaimed teak joinery, and quiet daylight corridors.',
      designApproach: 'Internal partitions stop short of the soffit with acoustic glazing, allowing natural daylight from perimeter windows to reach deep into work zones.',
      materials: ['Breathable Lime Plaster', 'Reclaimed Teak Joinery', 'Honed Kota Stone', 'Low-VOC Natural Oils'],
      additionalInfo: [
        { label: 'Typology', value: 'Studio & Gallery Interiors' },
        { label: 'Focus', value: 'Non-Toxic Natural Finishes' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1512972972907-6d71529c5e92?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1512972972907-6d71529c5e92?auto=format&fit=crop&w=1400&q=85', caption: 'Primary timber and natural plaster gallery room' },
        { url: 'https://images.unsplash.com/photo-1486718448742-163732cd1544?auto=format&fit=crop&w=1400&q=85', caption: 'Daylight modulation across monolithic surfaces' }
      ]
    },
    {
      slug: 'centre-for-ecological-craft',
      title: 'Centre for Ecological Craft',
      category: 'commercial',
      subcategory: 'Institutional Buildings',
      location: 'Navi Mumbai, Maharashtra',
      featured: true,
      shortDescription: 'A sunlit learning campus and workshop pavilion built with shaded concrete fins, brick jaalis, and open courts.',
      description: 'Designed as a community hub for sustainable building workshops and exhibitions, the campus pairs crisp modernist structural frames with breathable masonry screens and shaded outdoor amphitheatres.',
      designApproach: 'Every studio bay opens onto planted courtyards on two sides to ensure daylight autonomy and continuous cross-ventilation without relying heavily on mechanical cooling.',
      materials: ['Fly-Ash Concrete', 'Perforated Brick Jaali', 'Recycled Steel', 'Permeable Stone Courts'],
      additionalInfo: [
        { label: 'Typology', value: 'Educational & Cultural Campus' },
        { label: 'Ventilation', value: 'Dual-Aspect Cross-Flow' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1486718448742-163732cd1544?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1486718448742-163732cd1544?auto=format&fit=crop&w=1400&q=85', caption: 'Sculptural daylight geometry along primary facade' },
        { url: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1400&q=85', caption: 'Shaded institutional arrival court' }
      ]
    },
    {
      slug: 'veranda-family-home',
      title: 'The Veranda Courtyard Home',
      category: 'residential',
      subcategory: 'Sustainable Homes',
      location: 'Pune, Maharashtra',
      featured: false,
      shortDescription: 'A multi-generational family home weaving shaded gardens, breathable masonry, and rooftop solar into daily life.',
      description: 'Organised across two stepped levels, this residence balances private bedrooms with generous double-height communal verandas that connect three generations around a sunlit central garden.',
      designApproach: 'Deep south-west projections shade living glazing while recessed balconies create micro-climatic buffers against summer heat.',
      materials: ['Compressed Earth Blocks', 'Lime Finish', 'Recycled Timber', 'Rooftop Solar PV'],
      additionalInfo: [
        { label: 'Typology', value: 'Multi-Generational Home' },
        { label: 'Energy', value: 'Passive Cooling + Solar' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?auto=format&fit=crop&w=1400&q=85', caption: 'Stepped garden elevation and shaded terraces' },
        { url: 'https://images.unsplash.com/photo-1774516534268-2a0782d063b5?auto=format&fit=crop&w=1400&q=85', caption: 'Natural timber screening detail' }
      ]
    },
    {
      slug: 'brick-lattice-passive-house',
      title: 'Brick Lattice Passive House',
      category: 'residential',
      subcategory: 'Passive Houses',
      location: 'Nashik, Maharashtra',
      featured: false,
      shortDescription: 'A low-energy exposed-brick residence utilizing cavity walls, stack ventilation, and shaded courtyards.',
      description: 'Built for Nashik’s wide diurnal temperature swings, this passive residence uses insulated rat-trap bond brickwork and a central thermal chimney to keep interiors naturally cool by day and comfortable through crisp evenings.',
      designApproach: 'Thermal mass cavity masonry combined with north-facing clerestory light eliminates direct solar gain while illuminating every room evenly.',
      materials: ['Rat-Trap Bond Brick', 'Natural Lime Plaster', 'Terracotta Flooring', 'Greywater Reed Bed'],
      additionalInfo: [
        { label: 'Typology', value: 'Passive Residence' },
        { label: 'Envelope', value: 'Insulated Cavity Brickwork' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1600681709516-44bfdd04549d?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1600681709516-44bfdd04549d?auto=format&fit=crop&w=1400&q=85', caption: 'Exposed rat-trap bond brick envelope' },
        { url: 'https://images.unsplash.com/photo-1560840067-ddcaeb7831d2?auto=format&fit=crop&w=1400&q=85', caption: 'Warm natural masonry texture in afternoon light' }
      ]
    },
    {
      slug: 'pavilion-cafe-cultural-stay',
      title: 'Skyline Pavilion & Cultural Stay',
      category: 'commercial',
      subcategory: 'Hospitality Projects',
      location: 'Assagao, Goa',
      featured: false,
      shortDescription: 'An airy boutique hospitality pavilion framing coastal skies through crisp white planes and shaded colonnades.',
      description: 'Merging an open-air cafe with intimate studio suites, the project uses angular white lime-rendered planes to capture coastal breezes and direct soft, reflected daylight into communal dining halls.',
      designApproach: 'Deep recessed loggias protect social spaces from glare and rain while porous landscaping recharges groundwater naturally.',
      materials: ['Mineral Lime Render', 'Laterite Stone Plinth', 'Reclaimed Timber', 'Native Coastal Flora'],
      additionalInfo: [
        { label: 'Typology', value: 'Boutique Hospitality' },
        { label: 'Design', value: 'Open-Air Climate Loggias' }
      ],
      coverImage: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1400&q=85',
      gallery: [
        { url: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1400&q=85', caption: 'Angular lime-rendered pavilion against pale sky' },
        { url: 'https://images.unsplash.com/photo-1589923158776-cb4485d99fd6?auto=format&fit=crop&w=1400&q=85', caption: 'Shaded terrace and tropical planting' }
      ]
    }
  ];

  /* =====================================================================
     PORTFOLIO ENGINE (FILTERING, MASONRY, FEATURED, DETAIL FLIP, LIGHTBOX)
     ===================================================================== */
  const PAGE_SIZE = 6;
  const CARD_CYCLE = [
    'du-proj-card--wide-left',
    'du-proj-card--tall-right',
    'du-proj-card--tall-left',
    'du-proj-card--wide-right',
    'du-proj-card--feature-span',
    'du-proj-card--mid-left',
    'du-proj-card--mid-right'
  ];

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULT_TITLE = document.title;

  const els = {
    portfolioView: document.getElementById('duPortfolioView'),
    detailView: document.getElementById('duDetailView'),
    cursor: document.getElementById('duCursor'),
    flipLayer: document.getElementById('duFlipLayer'),

    heroTrack: document.getElementById('pjTrack'),

    primaryFilters: document.getElementById('duPrimaryFilters'),
    filterIndicator: document.getElementById('duFilterIndicator'),
    subfiltersWrap: document.getElementById('duSubfiltersWrap'),
    subfilters: document.getElementById('duSubfilters'),
    resultSummary: document.getElementById('duResultSummary'),

    emptyState: document.getElementById('duEmptyState'),
    resetFiltersBtn: document.getElementById('duResetFiltersBtn'),
    masonryGrid: document.getElementById('duMasonryGrid'),
    loadMoreWrap: document.getElementById('duLoadMoreWrap'),
    loadMoreBtn: document.getElementById('duLoadMoreBtn'),
    loadMoreCount: document.getElementById('duLoadMoreCount'),

    featuredSection: document.getElementById('duFeaturedSection'),
    featuredTrack: document.getElementById('duFeaturedTrack'),
    featuredCounter: document.getElementById('duFeaturedCounter'),
    featuredBarFill: document.getElementById('duFeaturedBarFill'),

    backBtn: document.getElementById('duBackToProjectsBtn'),
    detailBreadcrumb: document.getElementById('duDetailBreadcrumb'),
    detailHeroImg: document.getElementById('duDetailHeroImg'),
    detailCats: document.getElementById('duDetailCats'),
    detailTitle: document.getElementById('duDetailTitle'),
    detailLocation: document.getElementById('duDetailLocation'),
    detailDescBlock: document.getElementById('duDetailDescBlock'),
    detailDescription: document.getElementById('duDetailDescription'),
    detailApproachBlock: document.getElementById('duDetailApproachBlock'),
    detailApproach: document.getElementById('duDetailApproach'),
    detailMaterialsBlock: document.getElementById('duDetailMaterialsBlock'),
    detailMaterials: document.getElementById('duDetailMaterials'),
    detailExtraBlock: document.getElementById('duDetailExtraBlock'),
    detailExtra: document.getElementById('duDetailExtra'),
    detailGallerySection: document.getElementById('duDetailGallerySection'),
    detailGallery: document.getElementById('duDetailGallery'),
    prevProjectBtn: document.getElementById('duPrevProjectBtn'),
    prevProjectTitle: document.getElementById('duPrevProjectTitle'),
    nextProjectBtn: document.getElementById('duNextProjectBtn'),
    nextProjectTitle: document.getElementById('duNextProjectTitle'),

    lightbox: document.getElementById('duLightbox'),
    lightboxBackdrop: document.getElementById('duLightboxBackdrop'),
    lightboxCounter: document.getElementById('duLightboxCounter'),
    lightboxClose: document.getElementById('duLightboxClose'),
    lightboxPrev: document.getElementById('duLightboxPrev'),
    lightboxNext: document.getElementById('duLightboxNext'),
    lightboxStage: document.getElementById('duLightboxStage'),
    lightboxImg: document.getElementById('duLightboxImg'),
    lightboxCaption: document.getElementById('duLightboxCaption')
  };

  const state = {
    category: 'all',
    subcategory: 'all',
    visibleCount: PAGE_SIZE,
    activeSlug: null,
    savedScrollY: 0,
    cardTriggers: [],
    detailTriggers: [],
    lightboxImages: [],
    lightboxIndex: 0,
    lastFocus: null
  };

  // Custom Desktop Image Cursor
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const qx = gsap.quickTo(els.cursor, 'x', { duration: 0.22, ease: 'power3.out' });
    const qy = gsap.quickTo(els.cursor, 'y', { duration: 0.22, ease: 'power3.out' });
    window.addEventListener('pointermove', (e) => { qx(e.clientX); qy(e.clientY); }, { passive: true });
  }

  const bindCursor = (el) => {
    el.addEventListener('mouseenter', () => els.cursor.classList.add('is-visible'));
    el.addEventListener('mouseleave', () => els.cursor.classList.remove('is-visible'));
  };

  // Hero: build the drifting strip, then bring the heading, introduction and strip in
  function initHero() {
    const tile = (p, copy) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pj-tile';
      if (copy) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
      b.innerHTML = `<img src="${p.coverImage}" alt="" decoding="async"><span>${p.title}</span>`;
      b.addEventListener('click', () => openDetail(p.slug, b.querySelector('img')));
      return b;
    };
    // two identical runs make the loop seamless
    [false, true].forEach((copy) => STATIC_PROJECTS.forEach((p) => els.heroTrack.appendChild(tile(p, copy))));

    if (reducedMotion) return;
    gsap.from('[data-hero]', { y: 34, opacity: 0, duration: 0.85, stagger: 0.12, ease: 'power3.out', delay: 0.05 });
  }

  // Counts & Filter Indicator
  function updateCounts() {
    const counts = {
      all: STATIC_PROJECTS.length,
      residential: STATIC_PROJECTS.filter((p) => p.category === 'residential').length,
      commercial: STATIC_PROJECTS.filter((p) => p.category === 'commercial').length
    };
    Object.entries(counts).forEach(([k, v]) => {
      const badge = els.primaryFilters.querySelector(`[data-count-for="${k}"]`);
      if (badge) badge.textContent = String(v);
    });
  }

  function moveIndicator(btn, instant = false) {
    if (!btn) return;
    const props = { x: btn.offsetLeft, width: btn.offsetWidth };
    if (instant || reducedMotion) gsap.set(els.filterIndicator, props);
    else gsap.to(els.filterIndicator, { ...props, duration: 0.42, ease: 'power3.out' });
  }

  function syncUrl(push = false) {
    if (window.location.protocol === 'file:') return;
    const params = new URLSearchParams();
    if (state.activeSlug) {
      params.set('project', state.activeSlug);
    } else {
      if (state.category !== 'all') params.set('category', state.category);
      if (state.subcategory !== 'all') params.set('subcategory', state.subcategory);
    }
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? '?' + qs : ''}`;
    if (push) window.history.pushState({ slug: state.activeSlug }, '', url);
    else window.history.replaceState({ slug: state.activeSlug }, '', url);
  }

  function renderSubfilters() {
    if (state.category === 'all') {
      els.subfiltersWrap.hidden = true;
      els.subfilters.innerHTML = '';
      return;
    }
    const tax = TAXONOMY[state.category];
    els.subfiltersWrap.hidden = false;
    els.subfilters.innerHTML = '';

    const mkBtn = (label, val) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `du-subfilter-btn${state.subcategory === val ? ' is-active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => switchFilter(state.category, val));
      return b;
    };

    els.subfilters.appendChild(mkBtn(`All ${tax.shortLabel}`, 'all'));
    tax.subcategories.forEach((sub) => els.subfilters.appendChild(mkBtn(sub, sub)));
  }

  function getFiltered() {
    return STATIC_PROJECTS.filter((p) => {
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (state.subcategory !== 'all' && p.subcategory !== state.subcategory) return false;
      return true;
    });
  }

  function switchFilter(cat, sub = 'all', animateOut = true) {
    const keepY = window.scrollY;
    state.category = cat;
    state.subcategory = sub;
    state.visibleCount = PAGE_SIZE;

    let activeBtn = null;
    els.primaryFilters.querySelectorAll('.du-filter-btn').forEach((b) => {
      const match = b.dataset.category === cat;
      b.classList.toggle('is-active', match);
      b.setAttribute('aria-selected', String(match));
      if (match) activeBtn = b;
    });

    moveIndicator(activeBtn);
    renderSubfilters();
    syncUrl(false);

    const current = Array.from(els.masonryGrid.children);
    const finish = () => {
      renderGrid(true);
      window.scrollTo({ top: keepY, behavior: 'auto' });
    };

    if (animateOut && current.length && !reducedMotion) {
      gsap.to(current, { opacity: 0, scale: 0.96, y: 12, duration: 0.25, stagger: 0.02, ease: 'power2.in', onComplete: finish });
    } else {
      finish();
    }
  }

  // Render Asymmetric Editorial Masonry Grid
  function renderGrid(animateIn = false) {
    state.cardTriggers.forEach((t) => t.kill());
    state.cardTriggers = [];
    els.cursor.classList.remove('is-visible');

    const filtered = getFiltered();
    const visible = filtered.slice(0, state.visibleCount);
    els.resultSummary.textContent = `${filtered.length} ${filtered.length === 1 ? 'project' : 'projects'}`;
    els.masonryGrid.innerHTML = '';

    if (!filtered.length) {
      els.emptyState.hidden = false;
      els.loadMoreWrap.hidden = true;
      ScrollTrigger.refresh();
      return;
    }
    els.emptyState.hidden = true;

    const nodes = visible.map((p, i) => {
      const card = document.createElement('article');
      card.className = `du-proj-card ${CARD_CYCLE[i % CARD_CYCLE.length]}`;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');

      const catShort = TAXONOMY[p.category].shortLabel;
      card.innerHTML = `
        <div class="du-proj-media">
          <img class="du-proj-img" src="${p.coverImage}" alt="${p.title}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async">
        </div>
        <div class="pj-info">
          <span class="du-proj-cat-badge">${catShort} · ${p.subcategory}</span>
          <h3 class="du-proj-title">${p.title}</h3>
          <p class="du-proj-desc">${p.shortDescription}</p>
          <span class="du-proj-loc">${p.location}</span>
        </div>
        <span class="du-proj-arrow" aria-hidden="true">↗</span>
      `;

      const media = card.querySelector('.du-proj-media');
      const img = card.querySelector('.du-proj-img');
      bindCursor(media);

      const open = () => openDetail(p.slug, img);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });

      els.masonryGrid.appendChild(card);
      return card;
    });

    const rem = filtered.length - visible.length;
    els.loadMoreWrap.hidden = rem <= 0;
    if (rem > 0) els.loadMoreCount.textContent = `(${rem} more)`;

    if (!reducedMotion) {
      if (animateIn) {
        gsap.from(nodes, { y: 32, opacity: 0, stagger: 0.06, duration: 0.65, ease: 'power3.out' });
      }

      if (!animateIn) {
        nodes.forEach((card) => {
          const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 90%', once: true } });
          tl.from(card, { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0)
            .from(card.querySelector('.du-proj-img'), { scale: 1.18, duration: 1.3, ease: 'power3.out', clearProps: 'transform' }, 0)
            .from(card.querySelector('.pj-info').children, { y: 20, opacity: 0, stagger: 0.07, duration: 0.55, ease: 'power2.out' }, 0.25);
          state.cardTriggers.push(tl);
        });
      }
    }

    ScrollTrigger.refresh();
  }

  // Featured Projects Horizontal Scroll Exhibition
  function initFeatured() {
    const featured = STATIC_PROJECTS.filter((p) => p.featured);
    els.featuredTrack.innerHTML = '';
    els.featuredCounter.textContent = `01 / ${String(featured.length).padStart(2, '0')}`;

    featured.forEach((p) => {
      const slide = document.createElement('article');
      slide.className = 'du-featured-slide';
      slide.tabIndex = 0;
      slide.innerHTML = `
        <div class="du-featured-media">
          <img class="du-featured-img" src="${p.coverImage}" alt="${p.title}" loading="lazy" decoding="async">
        </div>
        <div class="du-featured-slide-meta">
          <h3 class="du-featured-slide-title">${p.title}</h3>
          <span class="du-featured-slide-cat">${TAXONOMY[p.category].shortLabel} · ${p.subcategory}</span>
        </div>
      `;
      const media = slide.querySelector('.du-featured-media');
      const img = slide.querySelector('.du-featured-img');
      bindCursor(media);
      const open = () => openDetail(p.slug, img);
      slide.addEventListener('click', open);
      slide.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      els.featuredTrack.appendChild(slide);
    });

    if (featured.length > 1 && !reducedMotion) {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        const tween = gsap.to(els.featuredTrack, {
          x: () => -(els.featuredTrack.scrollWidth - window.innerWidth + 80),
          ease: 'none',
          scrollTrigger: {
            trigger: els.featuredSection,
            start: 'top top',
            end: () => `+=${Math.max(850, els.featuredTrack.scrollWidth - window.innerWidth + 420)}`,
            pin: true,
            scrub: 1.1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              els.featuredBarFill.style.transform = `scaleX(${self.progress.toFixed(4)})`;
              const idx = Math.min(featured.length, Math.floor(self.progress * featured.length) + 1);
              els.featuredCounter.textContent = `${String(idx).padStart(2, '0')} / ${String(featured.length).padStart(2, '0')}`;
            }
          }
        });
        return () => {
          tween.kill();
          gsap.set([els.featuredTrack, els.featuredBarFill], { clearProps: 'all' });
        };
      });
    }
  }

  // Project Detail View + FLIP Thumbnail Expansion
  function openDetail(slug, sourceImg = null, push = true) {
    const p = STATIC_PROJECTS.find((item) => item.slug === slug);
    if (!p) return;

    if (!state.activeSlug) state.savedScrollY = window.scrollY;
    state.detailTriggers.forEach((t) => t.kill());
    state.detailTriggers = [];
    els.cursor.classList.remove('is-visible');

    state.activeSlug = p.slug;
    if (push) syncUrl(true);
    document.title = `${p.title} — Design Unbound LLP`;

    const srcRect = (!reducedMotion && sourceImg) ? sourceImg.getBoundingClientRect() : null;

    const catLabel = TAXONOMY[p.category].label;
    els.detailBreadcrumb.textContent = `${catLabel} / ${p.subcategory}`;
    els.detailCats.textContent = `${catLabel} · ${p.subcategory}`;
    els.detailTitle.textContent = p.title;
    els.detailLocation.textContent = p.location;
    els.detailHeroImg.src = p.coverImage;
    els.detailHeroImg.alt = p.title;
    els.detailDescription.textContent = p.description;
    els.detailApproach.textContent = p.designApproach;

    els.detailMaterials.innerHTML = p.materials.map((m) => `<li>${m}</li>`).join('');
    els.detailExtra.innerHTML = p.additionalInfo.map((r) => `<dt>${r.label}</dt><dd>${r.value}</dd>`).join('');

    state.lightboxImages = p.gallery;
    els.detailGallery.innerHTML = '';
    p.gallery.forEach((item, idx) => {
      const fig = document.createElement('figure');
      fig.className = 'du-gal-item';
      fig.tabIndex = 0;
      fig.setAttribute('role', 'button');
      fig.innerHTML = `<img src="${item.url}" alt="${item.caption}" loading="lazy" decoding="async">`;
      const launch = () => openLightbox(idx, fig);
      fig.addEventListener('click', launch);
      fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(); } });
      els.detailGallery.appendChild(fig);
    });

    const curIdx = STATIC_PROJECTS.findIndex((item) => item.slug === p.slug);
    const prev = curIdx > 0 ? STATIC_PROJECTS[curIdx - 1] : null;
    const next = curIdx < STATIC_PROJECTS.length - 1 ? STATIC_PROJECTS[curIdx + 1] : null;

    els.prevProjectBtn.hidden = !prev;
    if (prev) {
      els.prevProjectTitle.textContent = prev.title;
      els.prevProjectBtn.onclick = () => openDetail(prev.slug);
    }
    els.nextProjectBtn.hidden = !next;
    if (next) {
      els.nextProjectTitle.textContent = next.title;
      els.nextProjectBtn.onclick = () => openDetail(next.slug);
    }

    els.portfolioView.hidden = true;
    els.detailView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (srcRect && !reducedMotion) {
      const targetRect = els.detailHeroImg.getBoundingClientRect();
      const clone = document.createElement('img');
      clone.src = p.coverImage;
      clone.style.cssText = `position:fixed;left:${srcRect.left}px;top:${srcRect.top}px;width:${srcRect.width}px;height:${srcRect.height}px;object-fit:cover;z-index:85;`;
      els.flipLayer.innerHTML = '';
      els.flipLayer.appendChild(clone);
      gsap.set(els.detailHeroImg, { opacity: 0 });
      gsap.to(clone, {
        left: targetRect.left, top: targetRect.top, width: targetRect.width, height: targetRect.height,
        duration: 0.7, ease: 'power3.inOut',
        onComplete: () => { gsap.set(els.detailHeroImg, { opacity: 1 }); els.flipLayer.innerHTML = ''; }
      });
    }

    if (!reducedMotion) {
      gsap.from([els.detailCats, els.detailTitle, els.detailLocation], {
        y: 26, opacity: 0, stagger: 0.08, duration: 0.7, delay: srcRect ? 0.24 : 0.05, ease: 'power3.out'
      });
      els.detailGallery.querySelectorAll('.du-gal-item').forEach((fig) => {
        const tw = gsap.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0% round 20px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 0.85, ease: 'power3.inOut',
          scrollTrigger: { trigger: fig, start: 'top 86%', once: true }
        });
        state.detailTriggers.push(tw);
      });
    }
    ScrollTrigger.refresh();
  }

  function closeDetail(push = true) {
    if (!state.activeSlug) return;
    state.detailTriggers.forEach((t) => t.kill());
    state.detailTriggers = [];
    state.activeSlug = null;
    document.title = DEFAULT_TITLE;
    els.detailView.hidden = true;
    els.portfolioView.hidden = false;
    if (push) syncUrl(true);
    ScrollTrigger.refresh();
    moveIndicator(els.primaryFilters.querySelector('.du-filter-btn.is-active'), true);
    requestAnimationFrame(() => window.scrollTo({ top: state.savedScrollY, behavior: 'auto' }));
  }

  // Accessible Lightbox (Keyboard + Touch Swipe)
  function renderLightbox() {
    const list = state.lightboxImages;
    const cur = list[state.lightboxIndex];
    els.lightboxImg.src = cur.url;
    els.lightboxImg.alt = cur.caption;
    els.lightboxCaption.textContent = cur.caption;
    els.lightboxCounter.textContent = `${String(state.lightboxIndex + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    if (!reducedMotion) {
      gsap.fromTo(els.lightboxImg, { opacity: 0.35, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.32, ease: 'power2.out' });
    }
  }

  function openLightbox(idx, trigger) {
    state.lastFocus = trigger || document.activeElement;
    state.lightboxIndex = idx;
    els.lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    renderLightbox();
    els.lightboxClose.focus();
  }

  function closeLightbox() {
    els.lightbox.hidden = true;
    document.body.style.overflow = '';
    if (state.lastFocus && typeof state.lastFocus.focus === 'function') state.lastFocus.focus();
  }

  function stepLightbox(dir) {
    const n = state.lightboxImages.length;
    if (!n) return;
    state.lightboxIndex = (state.lightboxIndex + dir + n) % n;
    renderLightbox();
  }

  // --- Events ---------------------------------------------------------------------------------
  els.primaryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.du-filter-btn');
    if (btn) switchFilter(btn.dataset.category);
  });
  els.resetFiltersBtn.addEventListener('click', () => switchFilter('all'));
  els.loadMoreBtn.addEventListener('click', () => {
    const keepY = window.scrollY;
    state.visibleCount += PAGE_SIZE;
    renderGrid(true);
    window.scrollTo({ top: keepY, behavior: 'auto' });
  });
  els.backBtn.addEventListener('click', () => closeDetail());

  els.lightboxClose.addEventListener('click', closeLightbox);
  els.lightboxBackdrop.addEventListener('click', closeLightbox);
  els.lightboxPrev.addEventListener('click', () => stepLightbox(-1));
  els.lightboxNext.addEventListener('click', () => stepLightbox(1));

  let touchX = null;
  els.lightboxStage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  els.lightboxStage.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 48) stepLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (!els.lightbox.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    } else if (e.key === 'Escape' && state.activeSlug) {
      closeDetail();
    }
  });

  // --- Start-up: read the URL (?category=, ?subcategory=, ?project=) ----------------------------
  function applyUrlState(first) {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('project');
    const cat = TAXONOMY[params.get('category')] ? params.get('category') : 'all';
    const sub = params.get('subcategory') || 'all';

    if (slug && STATIC_PROJECTS.some((p) => p.slug === slug)) {
      if (first) switchFilter('all', 'all', false);
      openDetail(slug, null, false);
      return;
    }
    if (state.activeSlug) closeDetail(false);
    switchFilter(cat, cat !== 'all' && TAXONOMY[cat].subcategories.includes(sub) ? sub : 'all', false);
  }

  window.addEventListener('popstate', () => applyUrlState(false));
  window.addEventListener('resize', () => moveIndicator(els.primaryFilters.querySelector('.du-filter-btn.is-active'), true));

  updateCounts();
  initFeatured();
  initHero();
  applyUrlState(true);
  moveIndicator(els.primaryFilters.querySelector('.du-filter-btn.is-active'), true);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      moveIndicator(els.primaryFilters.querySelector('.du-filter-btn.is-active'), true);
      ScrollTrigger.refresh();
    });
  }
})();
