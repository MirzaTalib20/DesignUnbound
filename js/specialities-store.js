/* ==========================================================================
   Specialities data source for speciality.html.

   The page was exported expecting a module at this path that exposes
       SpecialitiesStore.list({ includeUnpublished })  ->  Promise<Speciality[]>
   (its comments mention "API or IndexedDB"). That module was not part of the export, so this file provides it
   from static data: one entry per speciality, in display order.

   Entry fields used by the page:
     slug, title, label, layoutType ('lime' | 'cseb' | 'rammed' | 'debri'), published,
     coverImage, textureImage (lime only), gallery [{ url, caption }],
     shortDescription, detailedDescription, benefits [{ title, note }]  (optional)

   Photographs come from the studio's own folders (workshops and sites), resized into assets/img/specialities/.
   The descriptions are deliberately plain: they say what the technique is and what the photographs show, nothing more.
   Replace them with the studio's own wording whenever it is ready.
   To load from a server instead, swap list() for a fetch() that returns the same shape.
   ========================================================================== */
const IMG = 'assets/img/specialities/';

const SPECIALITIES = [
  {
    slug: 'lime-plaster',
    title: 'Lime Plaster',
    label: 'Natural wall finish',
    layoutType: 'lime',
    published: true,
    coverImage: IMG + 'lime-1.jpg',
    textureImage: IMG + 'lime-4.jpg',
    gallery: [
      { url: IMG + 'lime-1.jpg', caption: 'Lime plaster applied by hand: lime workshop, Murbad' },
      { url: IMG + 'lime-4.jpg', caption: 'Lime paste prepared in bowls: lime workshop, Murbad' },
      { url: IMG + 'lime-5.jpg', caption: 'Mixing materials on site: lime workshop, Murbad' },
      { url: IMG + 'lime-2.jpg', caption: 'Plastering a brick wall: lime workshop, Murbad' },
      { url: IMG + 'lime-3.jpg', caption: 'Working the plaster surface: lime workshop, Murbad' },
      { url: IMG + 'lime-6.jpg', caption: 'Finishing a wall: lime workshop, Murbad' }
    ],
    shortDescription: 'A natural, breathable wall finish made from lime and applied by hand.',
    detailedDescription:
      'Lime plaster is a natural wall finish made from lime, mixed and applied by hand. The photographs show our lime plaster workshop at Murbad. Fuller material notes from the studio will be added here.',
    benefits: []
  },
  {
    slug: 'cseb-wall-construction',
    title: 'CSEB Wall Construction',
    label: 'Earth-based construction',
    layoutType: 'cseb',
    published: true,
    coverImage: IMG + 'cseb-1.jpg',
    gallery: [
      { url: IMG + 'cseb-1.jpg', caption: 'Pressed earth blocks, stacked' },
      { url: IMG + 'cseb-2.jpg', caption: 'Pressing a block on a manual machine' },
      { url: IMG + 'cseb-3.jpg', caption: 'Block making on site' },
      { url: IMG + 'cseb-4.jpg', caption: 'Block-making session' }
    ],
    shortDescription: 'Compressed stabilised earth blocks, pressed on site.',
    detailedDescription:
      'CSEB stands for compressed stabilised earth block. The blocks are pressed from earth on site with a manual block-making machine, as shown in these photographs of our block-making sessions. Fuller material notes from the studio will be added here.'
  },
  {
    slug: 'rammed-earth-construction',
    title: 'Rammed Earth Construction',
    label: 'Earth building',
    layoutType: 'rammed',
    published: true,
    coverImage: IMG + 'rammed-1.jpg',
    gallery: [
      { url: IMG + 'rammed-1.jpg', caption: 'Earth prepared by foot at an earth-building workshop' },
      { url: IMG + 'rammed-2.jpg', caption: 'Working earth by hand' },
      { url: IMG + 'rammed-3.jpg', caption: 'Earth blocks being formed' },
      { url: IMG + 'rammed-4.jpg', caption: 'Shaping earth at a workshop' }
    ],
    shortDescription: 'Walls built from earth, worked and compacted by hand.',
    detailedDescription:
      'Rammed earth builds walls from earth that is worked and compacted rather than fired. These photographs are from earth-building workshop sessions. Fuller material notes from the studio will be added here.'
  },
  {
    slug: 'debri-wall-construction',
    title: 'Debri Wall Construction',
    label: 'Reused materials',
    layoutType: 'debri',
    published: true,
    coverImage: IMG + 'debri-1.jpg',
    gallery: [
      { url: IMG + 'debri-1.jpg', caption: 'A stone wall being laid on site' },
      { url: IMG + 'debri-2.jpg', caption: 'Stone wall beside a hearth' },
      { url: IMG + 'debri-3.jpg', caption: 'Stone and brick courtyard walls' },
      { url: IMG + 'debri-4.jpg', caption: 'Rubble stone wall detail' }
    ],
    shortDescription: 'Walls built from reused rubble and stone.',
    detailedDescription:
      'Debri wall construction builds walls from reused rubble and stone. The photographs show stone walling on one of our sites. Fuller material notes from the studio will be added here.'
  }
];

window.SpecialitiesStore = {
  async list({ includeUnpublished = false } = {}) {
    return SPECIALITIES.filter((s) => includeUnpublished || s.published).map((s) => ({ ...s }));
  }
};
