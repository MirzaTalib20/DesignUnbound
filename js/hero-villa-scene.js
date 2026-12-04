/* ==========================================================================
   villa-scene.js — everything Three.js (the 3D villa)

   Loaded BEFORE main.js (see index.html). Classic script, shared globals.

   Contents
     1. State + palette
     2. Textures and the createArchElement() block helper
     3. Stage builders (drafting, plinth, brick, jaali/airflow, stone)
     4. initThreeScene()  — renderer, lights, scene setup
     5. Camera keyframes + updateSceneChoreography() (driven by scroll p)
     6. Orbit / X-ray / Explode / Sun controls (called from inline onclick)
     7. Story range, villa fade-out handoff, scroll/resize, animate loop

   main.js (navigation, GSAP sections, window.onload) calls into this file:
   initThreeScene, cacheVillaLayers, measureStoryRange, onWindowScroll,
   animate, toggleOrbitMode, isOrbitMode.
   ========================================================================== */

let scene, camera, renderer;
let buildingRoot;
let dirLight, ambientLight, interiorPointLight;

/* Parts of the front entrance door, in build order: [0] leaf, [1..2] jambs, [3..8] panels, [9] transom */
const entranceDoorParts = [];
let targetScroll = 0;
let smoothScroll = 0;

let isOrbitMode = false;
let isXrayMode = false;
let isExplodeMode = false;
let explodeFactor = 0;

let isDragging = false;
let prevMouse = { x: 0, y: 0 };
let spherical = { theta: 0.65, phi: 1.08, radius: 24 };
let orbitTarget = new THREE.Vector3(1.0, 3.4, 0.5);

const animatedBlocks = [];
const draftingLines = [];
let draftLogo = null;
const allMeshes = [];
const allEdges = [];
const airflowRibbons = [];
let airflowParticles = null;

/* Light architectural palette — must stay in step with tailwind.config.js
   and the :root tokens in styles.css. */
const PALETTE = {
  ivory: 0xF6EFE4,      /* 60 — warm ivory */
  stone: 0xEDE3D5,      /* warm ivory, deepened for massing */
  white: 0xFFFFFF,
  sky: 0x8FAFD8,        /* 30 — architectural sky blue */
  terracotta: 0xD64532, /* 10 — terracotta red */
  clay: 0xC9877A,
  grey: 0x8B8683,
  plumEdge: 0x3C0F1F,
  edgeLine: 0xBBAB9E,   /* soft warm-grey outline on the model: light and faint, not black */
  draftLine: 0x6F6663,
  /* Villa materials */
  concrete: 0xF8F7FB,
  charcoal: 0xF6F4FA,
  sage: 0xF6F4FA,
  solar: 0x2F3B57,
  white: 0xFFFFFF,
  roof: 0xB89463,
  glass: 0x3B364E,
  paving: 0xF4F2F8,
  glassLight: 0x4A4560,
  timberDark: 0x3E3A52,
  holeGrey: 0x3B364E,
  lawn: 0x5F8A47,
  wicker: 0xB68B58,
  trunk: 0x6B4A35,
  leaf: 0x568043,
  leafDark: 0x3F6A38,
  pot: 0xD8D0C4,
  skin: 0xC79A7B,
  navy: 0x2B3550,
  timber: 0x4A4560
};

function createBrickCanvasTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#C8683A';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#B8896C';
  ctx.lineWidth = 3;
  const rows = 8, rowH = 256 / rows, cols = 4, colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    const offset = (r % 2) * (colW / 2);
    for (let col = 0; col <= cols; col++) {
      const x = (col * colW + offset) % 256;
      ctx.fillStyle = (r + col) % 3 === 0 ? 'rgba(142,42,28,0.18)' : 'rgba(226,146,132,0.14)';
      ctx.fillRect(x, y + 2, colW - 2, rowH - 4);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rowH); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

function createRubbleStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8B8683';
  ctx.fillRect(0, 0, 256, 256);
  const shades = ['#7E7976', '#9C9794', '#726D6A', '#A8A3A0', '#656060'];
  ctx.strokeStyle = '#4A4442';
  ctx.lineWidth = 3;
  let y = 0;
  while (y < 256) {
    const h = 24 + ((y * 17) % 18);
    let x = 0;
    while (x < 256) {
      const w = 36 + ((x * 23 + y * 7) % 38);
      ctx.fillStyle = shades[(x + y) % shades.length];
      ctx.fillRect(x + 2, y + 2, w - 3, h - 3);
      ctx.strokeRect(x, y, w, h);
      x += w;
    }
    y += h;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

let sharedBrickTex, sharedStoneTex;

/* Photographic materials: brick, stone, timber and plaster each have a colour photo, a roughness map and a height
   map (used as the bump map, so mortar joints and stone edges catch the light). Photos are CC0 from Poly Haven
   (see assets/textures/CREDITS.txt). Each texture starts as a small drawn placeholder and is swapped for the photo
   when it arrives, so a slow or failed load never leaves a blank wall. UVs are world-scaled (worldUV), so bricks are
   the same size on every wall; tile = how many metres one photo tile covers. */
const PBR = {};
const UV_UNIT = 1.3;

function flatTex(css) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = css;
  g.fillRect(0, 0, 4, 4);
  return new THREE.CanvasTexture(c);
}

function makePBR(name, placeholder, tile, bumpScale) {
  const set = { map: placeholder, rough: flatTex('#fff'), bump: flatTex('#808080'), bumpScale: bumpScale };
  const rep = UV_UNIT / tile;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new THREE.ImageLoader();
  [['map', 'diff'], ['rough', 'rough'], ['bump', 'disp']].forEach(([key, file]) => {
    const t = set[key];
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = aniso;
    loader.load('assets/textures/' + name + '_' + file + '.jpg', (img) => { t.image = img; t.needsUpdate = true; }, undefined, () => {});
  });
  PBR[name] = set;
  return set;
}

function pbrProps(name) {
  const s = PBR[name];
  return { map: s.map, roughnessMap: s.rough, bumpMap: s.bump, bumpScale: s.bumpScale, roughness: 1.0 };
}

/* UVs from world position (box-projected by each vertex's dominant normal axis), so the photo keeps one scale on every wall */
function worldUV(geom) {
  const pos = geom.attributes.position, nor = geom.attributes.normal;
  if (!pos || !nor) return;
  let uv = geom.attributes.uv;
  if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2); geom.setAttribute('uv', uv); }
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = pos.getX(i); v = pos.getZ(i); }
    else if (ax >= az) { u = pos.getZ(i); v = pos.getY(i); }
    else { u = pos.getX(i); v = pos.getY(i); }
    uv.setXY(i, u / UV_UNIT, v / UV_UNIT);
  }
  uv.needsUpdate = true;
}

function centerGeometry(g) {
  g.computeBoundingBox();
  const c = new THREE.Vector3();
  g.boundingBox.getCenter(c);
  g.translate(-c.x, -c.y, -c.z);
  return g;
}

/* Extrudes a 2D outline along x. Each point is [z, y] (z runs front-to-back
   as +z -> -z in the scene, y is height); `thickness` is the x depth. Centred
   on its bounding box, so x/y/z place it like any other block. */
function makePolyGeometry(pts, thickness, holes) {
  const shape = new THREE.Shape();
  pts.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
  shape.closePath();
  (holes || []).forEach((hp) => {
    const path = new THREE.Path();
    hp.forEach((p, i) => (i === 0 ? path.moveTo(p[0], p[1]) : path.lineTo(p[0], p[1])));
    path.closePath();
    shape.holes.push(path);
  });
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.rotateY(-Math.PI / 2);
  return centerGeometry(g);
}

/* Sloped wing wall: tall at the back (-z), falling to the front (+z). */
function makeWedgeGeometry(w, h, d, flip, holes) {
  const g = makePolyGeometry([[0, 0], [d, 0], [0, h]], w, holes);
  if (flip) g.rotateY(Math.PI);
  return g;
}

function archHole(uc, w, H, vb) {
  const r = w / 2;
  const pts = [[uc - r, vb], [uc + r, vb]];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * i / 12;
    pts.push([uc + r * Math.cos(a), vb + H - r + r * Math.sin(a)]);
  }
  return pts;
}

/* Round-headed window panel (w wide, h tall, t thick) facing +z. */
function makeArchGeometry(w, h, t, inset) {
  const r = w / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, h - r);
  shape.absarc(0, h - r, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  if (inset) {                                   /* a ring: concentric arch cut out of the middle */
    const ri = r - inset;
    const hole = new THREE.Path();
    hole.moveTo(-ri, inset);
    hole.lineTo(ri, inset);
    hole.lineTo(ri, h - r);
    hole.absarc(0, h - r, ri, 0, Math.PI, false);
    hole.lineTo(-ri, inset);
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 24 });
  return centerGeometry(g);
}

/* Soft edges: a box whose edges and corners are rounded by a few centimetres, so every wall, slab and roof edge
   catches a thin line of light. Built as a rounded-profile extrusion of the box's cross-section; the sharp box is
   still used for the drawn outline. Returns null for parts too thin to bevel. */
function makeBeveledBox(w, h, d) {
  const r = Math.min(0.035, 0.3 * Math.min(w, h, d));
  if (r < 0.006) return null;
  const sw = w - 2 * r, sh = h - 2 * r, depth = d - 2 * r;
  const shape = new THREE.Shape();
  shape.moveTo(-sw / 2, -sh / 2);
  shape.lineTo(sw / 2, -sh / 2);
  shape.lineTo(sw / 2, sh / 2);
  shape.lineTo(-sw / 2, sh / 2);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: 0, bevelSegments: 3, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/* Ambient occlusion (cheap, no post-processing). Full-height walls get two things:
   1. a shader term that darkens the wall's own surface in a soft band just above its base (where it meets the floor)
      and, for tall walls, just below its top (where it meets the roof or eave); it dims the ambient light fully and the
      direct light by half, which is what a real crease does;
   2. a soft dark ring on the floor around the wall's footprint (vertex alpha fades from the wall outwards).
   Both move with the wall while it builds. The floor rings hide in Explode and X-ray, where the floor is elsewhere. */
const aoDecals = [];
const aoDecalMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.16, 0.07, 0.06, vA); }'
});

function makeAORing(w, d, m, a) {
  const rings = [[0, a], [m * 0.45, a * 0.4], [m, 0]];
  const pos = [], alpha = [], idx = [];
  rings.forEach(([e, al]) => {
    const x = w / 2 + e, z = d / 2 + e;
    [[-x, -z], [x, -z], [x, z], [-x, z]].forEach(([px, pz]) => { pos.push(px, 0, pz); alpha.push(al); });
  });
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const a0 = r * 4 + c, a1 = r * 4 + (c + 1) % 4, b0 = (r + 1) * 4 + c, b1 = (r + 1) * 4 + (c + 1) % 4;
      idx.push(a0, a1, b1, a0, b1, b0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(alpha, 1));
  g.setIndex(idx);
  return g;
}

function addWallAO(mat, group, w, h, d) {
  const u = new THREE.Vector4(-h / 2, h / 2, 0.55, h >= 2.0 ? 1 : 0);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAO = { value: u };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAOy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAOy = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAOy;\nuniform vec4 uAO;')
      .replace('#include <aomap_fragment>', [
        '#include <aomap_fragment>',
        'float aoBase = 1.0 - uAO.z * (1.0 - smoothstep(0.0, 0.55, vAOy - uAO.x));',
        'float aoTop = 1.0 - 0.8 * uAO.z * uAO.w * (1.0 - smoothstep(0.0, 0.45, uAO.y - vAOy));',
        'float aoWall = aoBase * aoTop;',
        'reflectedLight.indirectDiffuse *= aoWall;',
        'reflectedLight.directDiffuse *= mix(1.0, aoWall, 0.5);'
      ].join('\n'));
  };
  const ring = new THREE.Mesh(makeAORing(w, d, 0.3, 0.34), aoDecalMat);
  ring.position.y = -h / 2 + 0.012;
  ring.renderOrder = 1;
  group.add(ring);
  aoDecals.push(ring);
}

/* Real roof tiles and brick jaali: instead of one patterned slab, the geometry is built piece by piece (and merged
   into one mesh, so it still builds, fades and casts shadows as a single part).
   - makeJaaliGeometry: individual bricks in a checker with real open gaps between them, a slim frame round the edge.
   - makeTiledRoofGeometry: a thin deck with courses of individual tiles, each course tilted and overlapping the one
     below, odd courses offset half a tile, every tile a slightly different colour. */
function mergeBoxes(items) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  let base = 0, colored = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  items.forEach((it) => {
    const g = new THREE.BoxGeometry(it.w, it.h, it.d);
    q.setFromEuler(e.set(it.rx || 0, it.ry || 0, 0));
    m.compose(p.set(it.x, it.y, it.z), q, one);
    g.applyMatrix4(m);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      uv.push(U.getX(i), U.getY(i));
      if (it.c) { col.push(it.c.r, it.c.g, it.c.b); colored = true; }
    }
    const ia = g.index.array;
    for (let i = 0; i < ia.length; i++) idx.push(ia[i] + base);
    base += P.count;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colored) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}

function makeJaaliGeometry(w, h, d) {
  const rail = Math.min(0.05, h * 0.08);
  const cols = Math.max(2, Math.round(w / 0.4));
  const rows = Math.max(2, Math.round((h - 2 * rail) / 0.22));
  const gw = w - 2 * rail, gh = h - 2 * rail;
  const cw = gw / cols, ch = gh / rows, gap = 0.012;
  const items = [
    { w: w, h: rail, d: d, x: 0, y: h / 2 - rail / 2, z: 0 },
    { w: w, h: rail, d: d, x: 0, y: -h / 2 + rail / 2, z: 0 },
    { w: rail, h: gh, d: d, x: -w / 2 + rail / 2, y: 0, z: 0 },
    { w: rail, h: gh, d: d, x: w / 2 - rail / 2, y: 0, z: 0 }
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2) continue;
      items.push({ w: cw - gap, h: ch - gap, d: d * 0.92, x: -gw / 2 + (c + 0.5) * cw, y: -gh / 2 + (r + 0.5) * ch, z: 0 });
    }
  }
  return mergeBoxes(items);
}

/* Corrugated kraft cardboard, as on the physical block model: ribs run down the slope, light crests over darker troughs */
function makeTiledRoofGeometry(w, h, d, rotation) {
  const rx = (rotation && rotation.x) || 0, rz = (rotation && rotation.z) || 0;
  let turn = 0, across = w, slope = d;
  if (Math.abs(rz) > Math.abs(rx)) { turn = rz < 0 ? Math.PI / 2 : -Math.PI / 2; across = d; slope = w; }
  else if (rx < 0) { turn = Math.PI; }
  const pitch = 0.11, cols = Math.max(2, Math.round(across / pitch)), cw = across / cols, th = Math.min(0.07, h * 0.55);
  const hash = (a) => { const v = Math.sin(a * 127.1) * 43758.5453; return v - Math.floor(v); };
  const items = [{ w: across, h: h * 0.5, d: slope, x: 0, y: -h * 0.25, z: 0, c: new THREE.Color(0x8F6E45) }];
  for (let k = 0; k < cols; k++) {
    const c = new THREE.Color(0xC09C69).multiplyScalar(0.93 + 0.12 * hash(k + 1));
    items.push({ w: cw * 0.62, h: th, d: slope, x: -across / 2 + (k + 0.5) * cw, y: h * 0.25 + th / 2, z: 0, c: c });
  }
  const g = mergeBoxes(items);
  if (turn) g.rotateY(turn);
  return g;
}
function makeTiledRoofGeometryOld(w, h, d, rotation) {
  /* which end of the roof is the eave (its low edge)? rotation.x > 0 tips +z down, rotation.z < 0 tips +x down */
  const rx = (rotation && rotation.x) || 0, rz = (rotation && rotation.z) || 0;
  let turn = 0, across = w, slope = d;
  if (Math.abs(rz) > Math.abs(rx)) { turn = rz < 0 ? Math.PI / 2 : -Math.PI / 2; across = d; slope = w; }
  else if (rx < 0) { turn = Math.PI; }

  const tw = 0.30, pitch = 0.34;
  const cols = Math.max(1, Math.round(across / tw)), rows = Math.max(1, Math.round(slope / pitch));
  const cw = across / cols, rp = slope / rows;
  const th = h * 0.45, L = rp * 1.55, tilt = -0.12, gap = 0.016;
  const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const baseCol = new THREE.Color(0xA5694A);
  const items = [{ w: across, h: h * 0.6, d: slope, x: 0, y: -h * 0.2, z: 0, c: new THREE.Color(0x5E3A29) }];
  const y0 = h * 0.1 + th / 2 + 0.01;
  for (let r = 0; r < rows; r++) {
    const zc = -slope / 2 + r * rp + L / 2;
    const odd = r % 2 === 1;
    const n = odd ? cols - 1 : cols;
    const off = odd ? cw / 2 : 0;
    const place = (xc, tileW, k) => {
      const t = hash(r + 1, k + 1);
      const c = baseCol.clone().multiplyScalar(0.84 + 0.3 * t);
      items.push({ w: tileW - gap, h: th, d: L, x: xc, y: y0, z: zc, rx: tilt, c: c });
    };
    for (let k = 0; k < n; k++) place(-across / 2 + off + (k + 0.5) * cw, cw, k);
    if (odd && cols > 1) {
      place(-across / 2 + cw / 4, cw / 2, 90);
      place(across / 2 - cw / 4, cw / 2, 91);
    }
  }
  const g = mergeBoxes(items);
  if (turn) g.rotateY(turn);
  return g;
}

/* Real terrain. The ground is a gently sloping surface instead of a flat disc: level under the house plinth, then
   falling away at a few percent with a slow roll, out to a round lawn whose edge is held by a ring of rough-cut stone
   blocks. groundY(x, z) is the height of that ground at a world position, so trees and anything else can sit on it.
   The plinth (the 21.8 x 17 m slab under the house) is lowered into the ground at its base, so it stands
   about half a metre proud of the lawn around it. */
const TERRAIN = { cx: -0.1, cz: -0.5, R: 20 };

function groundY(x, z) {
  const dx = Math.max(Math.abs(x + 0.1) - 10.9, 0), dz = Math.max(Math.abs(z + 1.1) - 8.5, 0);
  const d = Math.hypot(dx, dz);                    /* metres outside the plinth */
  const fall = 0.3 + 0.05 * d;                     /* falls away gently from the plinth */
  const roll = 0.16 * Math.sin(x * 0.21 + 0.6) * Math.cos(z * 0.17 - 0.4) * smoothstep(0, 5, d);
  return -fall + roll;
}

/* Polar grid over a circle of radius R around the group origin; heights from groundY (the group sits at y = 0) */
function makeTerrainGeometry(R, gx, gz) {
  const rings = 44, segs = 96;
  const pos = [gx * 0, 0, 0], idx = [];
  pos[1] = groundY(gx, gz);
  for (let i = 1; i <= rings; i++) {
    const r = R * i / rings;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const lx = r * Math.cos(a), lz = r * Math.sin(a);
      pos.push(lx, groundY(gx + lx, gz + lz), lz);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j);
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + (j + 1) % segs;
      const c = 1 + i * segs + j, d = 1 + i * segs + (j + 1) % segs;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* The boundary: a low rubble-stone compound wall right round the lawn. Two courses of rough blocks of different lengths
   and heights (the joints of the upper course fall wherever they fall, as in rubble masonry) under a row of coping
   stones that overhang a little. Everything follows the ground, and the wall stops 1.55 m either side of the gate to
   meet the gate piers. */
function makeKerbGeometry(R, gx, gz) {
  const circ = 2 * Math.PI * R, start = 1.55, end = circ - 1.55;
  let st = 4711;
  const rnd = () => { st = (st * 9301 + 49297) % 233280; return st / 233280; };
  const items = [];
  const course = (minL, maxL, bottom, hgt, depth) => {
    let sPos = start;
    while (sPos < end - 0.01) {
      let len = minL + (maxL - minL) * rnd();
      if (end - (sPos + len) < minL * 0.7) len = end - sPos;
      const sm = sPos + len / 2, a = GATE_ANGLE + sm / R;
      const x = R * Math.cos(a), z = R * Math.sin(a);
      const g = groundY(gx + x, gz + z);
      const hh = hgt * (0.94 + 0.12 * rnd());
      items.push({ w: len - 0.03, h: hh, d: depth * (0.94 + 0.1 * rnd()), x: x, y: g + bottom + hh / 2, z: z, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) });
      sPos += len;
    }
  };
  course(1.3, 1.9, -0.45, 0.9, 0.5);       /* lower course */
  course(1.0, 1.7, 0.44, 0.5, 0.46);       /* upper course */
  course(1.5, 2.2, 0.92, 0.1, 0.64);       /* coping */
  return mergeBoxes(items);
}

/* Paths. A curved gravel path runs from a gate in the stone edge of the lawn to the entrance steps (two stone steps up to the
   plinth and a short paved forecourt), with a few flagstones stepping off it through the grass. The path is a ribbon
   laid just above the terrain (it follows groundY), with the gravel photograph on it. */
const GATE_ANGLE = 1.658;                       /* where the gate sits round the lawn edge (radians, about 95 degrees: the front) */
const PATH_POINTS = [[-1.83, 19.3], [-5.0, 15.2], [0.2, 11.9], [4.2, 8.45]];     /* gate to the foot of the entrance steps (x, z) */
const STONE_POINTS = [[-1.9, 13.2], [-4.2, 12.4], [-6.6, 12.0], [-8.9, 12.6], [-11.0, 14.0]];

function makePathGeometry() {
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const n = 90, pos = [], idx = [];
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPoint(t), tg = curve.getTangent(t);
    const half = (1.7 + 0.7 * t) / 2;                       /* a little wider towards the steps */
    const px = -tg.z, pz = tg.x;                           /* sideways in the ground plane */
    for (const [sx, arr] of [[-1, L], [1, R]]) {
      const x = p.x + px * half * sx, z = p.z + pz * half * sx;
      arr.push([x, groundY(x, z) + 0.03, z]);
    }
  }
  for (let i = 0; i <= n; i++) { pos.push(...L[i], ...R[i]); }
  /* wind the triangles so they face up */
  const a = new THREE.Vector3(...L[0]), b = new THREE.Vector3(...R[0]), c = new THREE.Vector3(...R[1]);
  const up = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).y > 0;
  for (let i = 0; i < n; i++) {
    const l0 = i * 2, r0 = i * 2 + 1, l1 = i * 2 + 2, r1 = i * 2 + 3;
    if (up) idx.push(l0, r0, r1, l0, r1, l1); else idx.push(l0, r1, r0, l0, l1, r1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeStonesGeometry() {
  const curve = new THREE.CatmullRomCurve3(STONE_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  let st = 2203;
  const rnd = () => { st = (st * 9301 + 49297) % 233280; return st / 233280; };
  const items = [], count = 7;
  for (let i = 0; i < count; i++) {
    const p = curve.getPoint((i + 0.5) / count);
    const x = p.x + (rnd() - 0.5) * 0.25, z = p.z + (rnd() - 0.5) * 0.25;
    items.push({ w: 0.75 + 0.3 * rnd(), h: 0.1, d: 0.6 + 0.25 * rnd(), x: x, y: groundY(x, z) + 0.035, z: z, ry: rnd() * Math.PI });
  }
  return mergeBoxes(items);
}

/* one open gate leaf: three rails and eight slats, centred on its group, running along local x */
function makeGateLeafGeometry(w, h) {
  const t = 0.05, items = [];
  [-0.4, 0, 0.4].forEach((yy) => items.push({ w: w, h: 0.08, d: t, x: 0, y: yy, z: 0 }));
  for (let i = 0; i < 8; i++) items.push({ w: 0.085, h: h, d: t * 0.8, x: -w / 2 + 0.06 + i * ((w - 0.12) / 7), y: 0, z: t * 0.7 });
  return mergeBoxes(items);
}

/* the gate: brick piers either side of the opening in the wall with stone caps, and a simple slatted timber gate whose
   two leaves are swung open inward */
function buildGate() {
  const cx = TERRAIN.cx, cz = TERRAIN.cz, Rk = 19.85;
  const gx = cx + Rk * Math.cos(GATE_ANGLE), gz = cz + Rk * Math.sin(GATE_ANGLE);
  const tx = -Math.sin(GATE_ANGLE), tz = Math.cos(GATE_ANGLE);          /* along the wall */
  const inx = -Math.cos(GATE_ANGLE), inz = -Math.sin(GATE_ANGLE);       /* inward, towards the house */
  const ry = Math.atan2(-Math.cos(GATE_ANGLE), -Math.sin(GATE_ANGLE));
  const startP = 0.82;
  [-1, 1].forEach((sgn) => {
    const px = gx + tx * 1.25 * sgn, pz = gz + tz * 1.25 * sgn;
    const gy = groundY(px, pz);
    createArchElement({ w: 0.55, h: 1.75, d: 0.55, color: PALETTE.white, textureType: 'brick', x: px, y: gy + 0.775, z: pz, rotation: { y: ry }, startOffset: { x: 0, y: -1.2, z: 0 }, startP: startP, endP: startP + 0.08, explodeVec: { x: 0, y: -0.8, z: 0 } });
    createArchElement({ w: 0.76, h: 0.1, d: 0.76, color: PALETTE.white, textureType: 'stone', x: px, y: gy + 1.7, z: pz, rotation: { y: ry }, startOffset: { x: 0, y: 1.2, z: 0 }, startP: startP + 0.02, endP: startP + 0.1, explodeVec: { x: 0, y: 0.8, z: 0 } });
    /* the leaf, hinged on the inner face of the pier and swung open to point inward */
    const hx = gx + tx * 0.975 * sgn + inx * 0.5, hz = gz + tz * 0.975 * sgn + inz * 0.5;
    createArchElement({ shape: 'gate', w: 0.95, h: 1.05, d: 0.05, color: 0xD9A877, textureType: 'timber', x: hx, y: groundY(hx, hz) + 0.65, z: hz, rotation: { y: ry - Math.PI / 2 }, startOffset: { x: 0, y: -1.0, z: 0 }, startP: startP + 0.03, endP: startP + 0.11, explodeVec: { x: 0, y: -0.8, z: 0 } });
  });
}

/* Planting spilling over the wall: clouds of photographic leaves on the coping and hanging down its inner face, with
   scattered blooms (soft pink points) in spring and summer. Seasonal, like the other foliage. */
const seasonBlooms = [];
function buildWallPlanting() { return; /* removed: no trees, plants or flowers */
  const cx = TERRAIN.cx, cz = TERRAIN.cz, R = 19.85;
  const circ = 2 * Math.PI * R;
  let st = 977;
  const rnd = () => { st = (st * 9301 + 49297) % 233280; return st / 233280; };
  const grp = new THREE.Group();
  const bloomPos = [];
  for (let sPos = 4.0; sPos < circ - 4.0; sPos += 3.4 + 2.6 * rnd()) {
    if (rnd() < 0.2) continue;
    const a = GATE_ANGLE + sPos / R;
    const x = (R - 0.05) * Math.cos(a), z = (R - 0.05) * Math.sin(a);
    const g = groundY(cx + x, cz + z);
    const top = g + 1.05;
    const inx = -Math.cos(a), inz = -Math.sin(a);
    const big = 0.45 + 0.25 * rnd();
    const dark = rnd() < 0.4 ? 'dark' : 'light';
    const crown = makeLeafCloud(big, 26, 14, dark, 0.55, Math.round(sPos * 7) + 3);
    crown.position.set(x, top + 0.12, z);
    grp.add(crown);
    seasonFoliage.push({ mesh: crown });
    const hang = makeLeafCloud(big * 0.7, 18, 10, dark === 'dark' ? 'light' : 'dark', 0.5, Math.round(sPos * 5) + 9);
    hang.position.set(x + inx * 0.35, top - 0.4, z + inz * 0.35);
    hang.scale.set(1, 1.3, 1);
    grp.add(hang);
    seasonFoliage.push({ mesh: hang });
    for (let k = 0; k < 7; k++) {
      bloomPos.push(x + (rnd() - 0.5) * big * 2, top + 0.1 + rnd() * big * 0.9, z + (rnd() - 0.5) * big * 2);
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bloomPos, 3));
  const blooms = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xD9468A, size: 0.16, sizeAttenuation: true }));
  seasonBlooms.push(blooms);
  grp.add(blooms);
  addScenery(grp, cx, 0, cz, 0.84, 0.93, { x: 0, y: -1.0, z: 0 });
}

/* two stone steps from the lawn up to the plinth, and a flagged forecourt up to the entrance steps */
function buildPathSteps() {
  const lift = { x: 0, y: -1.0, z: 0 };
  createArchElement({ w: 2.6, h: 0.48, d: 0.5, color: PALETTE.white, textureType: 'flag', x: 4.2, y: -0.36, z: 8.15, startOffset: lift, startP: 0.2, endP: 0.28, scaleY: true });
  createArchElement({ w: 2.6, h: 0.67, d: 0.5, color: PALETTE.white, textureType: 'flag', x: 4.2, y: -0.265, z: 7.65, startOffset: lift, startP: 0.22, endP: 0.3, scaleY: true });
  createArchElement({ w: 2.6, h: 0.04, d: 1.75, color: PALETTE.white, textureType: 'flag', x: 4.2, y: 0.27, z: 6.55, startOffset: lift, startP: 0.24, endP: 0.32 });
}

/* shape: null (box) | 'wedge' | 'poly' (pts + w thickness) | 'arch'.
   rotation: radians {x,y,z} applied to the block (rotation.x > 0 tips +z down). */
function createArchElement({
  w, h, d, color = PALETTE.stone,
  x = 0, y = 0, z = 0,
  startOffset = { x: 0, y: -4, z: 0 },
  startP = 0.2, endP = 0.35,
  scaleY = false, textureType = null,
  opacity = 1.0, explodeVec = null,
  shape = null, flip = false, rotation = null, pts = null, holes = null, inset = 0
}) {
  if (textureType === 'jaali') return new THREE.Group();   /* not on the model */
  if (textureType === 'stone' || textureType === 'flag') textureType = 'brick';   /* white foam board, not masonry */
  const group = new THREE.Group();
  let geom, edgeSrc = null;
  if (shape === 'wedge') geom = makeWedgeGeometry(w, h, d, flip, holes);
  else if (shape === 'poly') geom = makePolyGeometry(pts, w, holes);
  else if (shape === 'arch') geom = makeArchGeometry(w, h, d, inset);
  else if (shape === 'disc') { geom = new THREE.CylinderGeometry(w / 2, w / 2, d, 40); geom.rotateX(Math.PI / 2); }
  else if (shape === 'terrain') geom = makeTerrainGeometry(w / 2, x, z);
  else if (shape === 'path') geom = makePathGeometry();
  else if (shape === 'stones') geom = makeStonesGeometry();
  else if (shape === 'gate') { edgeSrc = new THREE.BoxGeometry(w, h, d); geom = makeGateLeafGeometry(w, h); }
  else if (shape === 'kerb') geom = makeKerbGeometry(w / 2 - 0.15, x, z);
  else if (textureType === 'jaali') { edgeSrc = new THREE.BoxGeometry(w, h, d); geom = makeJaaliGeometry(w, h, d); }
  else if (textureType === 'tile') { edgeSrc = new THREE.BoxGeometry(w, h, d); geom = makeTiledRoofGeometry(w, h, d, rotation); }
  else { geom = makeBeveledBox(w, h, d); if (geom) edgeSrc = new THREE.BoxGeometry(w, h, d); else geom = new THREE.BoxGeometry(w, h, d); }
  if (textureType === 'tile') color = 0xFFFFFF;      /* the tiles carry their own colour (vertex colours) */
  const matConfig = { color, roughness: 0.85, metalness: 0.04, transparent: opacity < 1.0, opacity };
  /* walls are white render: the plaster photo, as in the DU_Original hero's "White render" facade option.
     texType stays 'brick' (below) so the wall AO decal and any facade swap still find them. */
  if (PBR[textureType]) {
    const isWall = textureType === 'brick';
    Object.assign(matConfig, pbrProps(isWall ? 'plaster' : textureType));
    if (isWall) { matConfig.color = color = PALETTE.white; matConfig.bumpScale = 0.12; matConfig.roughness = 0.92; }   /* smooth white foam board */
    worldUV(geom);
  }
  if (textureType === 'tile') { matConfig.vertexColors = true; matConfig.roughness = 0.82; }
  if (textureType === 'jaali') { Object.assign(matConfig, pbrProps('brick')); worldUV(geom); }
  if (rotation) group.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);

  const mat = new THREE.MeshStandardMaterial(matConfig);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = opacity === 1.0;
  mesh.receiveShadow = true;
  mesh.userData.origColor = color;
  mesh.userData.origOpacity = opacity;
  mesh.userData.texType = textureType;      /* lets the facade swap find the brick walls */
  group.add(mesh);
  allMeshes.push(mesh);
  /* a dark panel just behind the jaali bricks, so the open gaps read as shade rather than sky */
  let extra = null;
  if (textureType === 'jaali') {
    extra = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, h - 0.02, d * 0.12), new THREE.MeshStandardMaterial({ color: 0x2B1A17, roughness: 1, transparent: true }));
    extra.position.z = -d * 0.25;
    group.add(extra);
  }
  if (!shape && !rotation && (textureType === 'brick' || textureType === 'stone') && h >= 1.2) addWallAO(mat, group, w, h, d);

  const edgesGeom = new THREE.EdgesGeometry(edgeSrc || geom, shape ? 25 : 1);
  const edgesMat = new THREE.LineBasicMaterial({ color: PALETTE.edgeLine, transparent: true, opacity: opacity < 1 ? 0.18 : 0.3 });
  const line = new THREE.LineSegments(edgesGeom, edgesMat);
  group.add(line);
  allEdges.push(line);

  const basePos = new THREE.Vector3(x, y, z);
  group.position.copy(basePos);

  const exp = explodeVec ? new THREE.Vector3(explodeVec.x, explodeVec.y, explodeVec.z) : new THREE.Vector3(x * 0.45, Math.max(0.5, (y - 1.5) * 0.75), z * 0.45);

  animatedBlocks.push({ group, mesh, line, basePos, startOffset: new THREE.Vector3(startOffset.x, startOffset.y, startOffset.z), startP, endP, scaleY, explodeVec: exp, origOpacity: opacity, extra });
  buildingRoot.add(group);
  return group;
}

function buildStage1DraftingGeometry() {
  const draftingGroup = new THREE.Group();
  draftingGroup.position.y = 0.02;
  buildingRoot.add(draftingGroup);

  const circlesSpec = [
    { x: -1.6, z: -0.4, r: 3.6, startP: 0.00, endP: 0.08 },
    { x: 1.8,  z: 1.5,  r: 4.2, startP: 0.01, endP: 0.10 },
    { x: 0.2,  z: -2.2, r: 2.9, startP: 0.02, endP: 0.11 },
    { x: -4.1, z: 2.5,  r: 2.3, startP: 0.03, endP: 0.12 },
    { x: 4.2,  z: -1.8, r: 2.6, startP: 0.04, endP: 0.13 },
    { x: -3.2, z: -2.8, r: 1.2, startP: 0.05, endP: 0.14 },
    { x: 0.0,  z: 0.4,  r: 1.8, startP: 0.04, endP: 0.13 },
    { x: 2.2,  z: 0.2,  r: 1.1, startP: 0.06, endP: 0.15 }
  ];

  circlesSpec.forEach((c) => {
    const pts = [];
    const segments = 96;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(c.x + Math.cos(a) * c.r, 0, c.z + Math.sin(a) * c.r));
    }
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: PALETTE.draftLine, transparent: true, opacity: 0.75 });
    const loop = new THREE.Line(geom, mat);
    draftingGroup.add(loop);

    draftingLines.push({ line: loop, totalVertices: segments + 1, startP: c.startP, endP: c.endP });
  });

  /* the Design Unbound mark lies on the site plan in place of the old centre dots: it turns, then fades as the villa rises */
  const logoTex = new THREE.TextureLoader().load('assets/logo/du-mark.png');
  if (THREE.SRGBColorSpace) logoTex.colorSpace = THREE.SRGBColorSpace;
  const logoMat = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const logoPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), logoMat);
  logoPlane.rotation.x = -Math.PI / 2;
  logoPlane.position.set(0, 0.03, 0);
  logoPlane.renderOrder = 2;
  draftingGroup.add(logoPlane);
  draftLogo = logoPlane;

  const straightLines = [
    [new THREE.Vector3(-8.5, 0, -5.0), new THREE.Vector3(8.5, 0, -5.0)],
    [new THREE.Vector3(-8.5, 0, 5.0),  new THREE.Vector3(8.5, 0, 5.0)],
    [new THREE.Vector3(-6.8, 0, -6.8), new THREE.Vector3(-6.8, 0, 6.8)],
    [new THREE.Vector3(6.8, 0, -6.8),  new THREE.Vector3(6.8, 0, 6.8)]
  ];

  straightLines.forEach((pair, idx) => {
    const subPts = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      subPts.push(new THREE.Vector3().lerpVectors(pair[0], pair[1], i / steps));
    }
    const geom = new THREE.BufferGeometry().setFromPoints(subPts);
    const mat = new THREE.LineBasicMaterial({ color: PALETTE.draftLine, transparent: true, opacity: 0.55 });
    const l = new THREE.Line(geom, mat);
    draftingGroup.add(l);
    draftingLines.push({ line: l, totalVertices: steps + 1, startP: 0.04 + idx * 0.012, endP: 0.14 + idx * 0.01 });
  });
}

/* ---------------------------------------------------------------
   The villa — a courtyard house in brick, with a verandah front.
   Coordinates: x runs left to right, +z is the front (verandah side),
   y is up; the ground slab top is y = 0.25.

     front wing   rooms behind a covered verandah, shed roof, arched windows
     left block   flat-roofed brick room with its own arched window
     upper floor  two jaali-fronted bodies above the rooms (gable + mono-pitch)
     tall block   at the right: framed gable end, arched window, tiled
                  mono-pitch roof rising to the back with solar panels
     wing walls   sloped brick walls beside the verandah; the right one runs
                  along the front and falls away to the right
   --------------------------------------------------------------- */

/* Stage 2 — ground, podium, verandah deck, entrance steps */
function buildStage2PlinthAndCore() {
  createArchElement({ w: 21.8, h: 1.15, d: 17, color: 0xF4F2F8, x: -0.1, y: -0.325, z: -1.1, startOffset: { x: 0, y: -0.5, z: 0 }, startP: 0.14, endP: 0.24, scaleY: true, explodeVec: { x: 0, y: -1.6, z: 0 } });

  /* Concrete plinth under the whole house, and the verandah deck in front */
  createArchElement({ w: 13.4, h: 0.55, d: 5.6, color: PALETTE.concrete, x: -1.3, y: 0.525, z: -1.2, startOffset: { x: 0, y: -1.5, z: 0 }, startP: 0.16, endP: 0.26, scaleY: true });
  createArchElement({ w: 9.7,  h: 0.55, d: 2.6, color: PALETTE.concrete, x: 0.55, y: 0.525, z: 2.9,  startOffset: { x: 0, y: -1.5, z: 0 }, startP: 0.18, endP: 0.28, scaleY: true });

  /* Left porch deck, against the left block */
  createArchElement({ w: 2.6, h: 0.55, d: 5.0, color: PALETTE.concrete, x: -9.3, y: 0.525, z: -0.9, startOffset: { x: 0, y: -1.5, z: 0 }, startP: 0.20, endP: 0.30, scaleY: true });

  /* Entrance steps (right bay) */
  createArchElement({ w: 2.6, h: 0.40, d: 0.5, color: PALETTE.concrete, x: 4.2, y: 0.45,  z: 4.45, startOffset: { x: 0, y: -1.2, z: 0 }, startP: 0.22, endP: 0.31, scaleY: true });
  createArchElement({ w: 2.6, h: 0.25, d: 0.5, color: PALETTE.concrete, x: 4.2, y: 0.375, z: 4.95, startOffset: { x: 0, y: -1.2, z: 0 }, startP: 0.24, endP: 0.33, scaleY: true });
  createArchElement({ w: 2.6, h: 0.10, d: 0.5, color: PALETTE.concrete, x: 4.2, y: 0.30,  z: 5.45, startOffset: { x: 0, y: -1.2, z: 0 }, startP: 0.26, endP: 0.35, scaleY: true });
}

/* Stage 3 — brick: wing walls, front rooms, left block, upper floor, tall block */
function buildStage3BrickAndFrame() {
  const down = { x: 0, y: 4.8, z: 0 };
  const brick = (spec) => createArchElement(Object.assign({ color: PALETTE.white, textureType: 'brick', startOffset: down, endP: spec.startP + 0.11 }, spec));

  /* Sloped wing walls. Left and middle fall toward the front; the right one
     runs along the front wall (turned 90 degrees) and falls away to the right. */
  brick({ shape: 'wedge', w: 0.5, h: 3.6, d: 4.0, x: -4.55, y: 2.05, z: 3.6, holes: [archHole(0.95, 1.0, 1.9, 0.05)], startP: 0.36 });
  brick({ shape: 'wedge', w: 0.5, h: 3.1, d: 2.6, x: 2.6,   y: 2.35, z: 2.9, holes: [archHole(0.7, 0.8, 1.35, 0.05)], startP: 0.37 });
  brick({ shape: 'wedge', w: 0.5, h: 3.2, d: 5.6, x: 5.65, y: 1.85, z: 4.4, holes: [archHole(1.0, 1.1, 1.7, 0.05)], startP: 0.38 });

  /* Front-wing rooms, with a hollow living room (x -3.1..0.3, z -2.0..1.3) behind the big arch */
  brick({ w: 1.2, h: 3.0, d: 5.0, x: -3.7, y: 2.3, z: -0.9, startP: 0.39 });
  /* This block used to be solid. The entrance door (x 0.5..1.5) now opens into the living room: the block starts
     at x = 1.5, with a back wall, a lintel slab over the opening and a small filler beside the door. */
  brick({ w: 3.9, h: 3.0, d: 5.0, x: 3.45, y: 2.3, z: -0.9, startP: 0.39 });
  brick({ w: 1.2, h: 3.0, d: 1.4, x: 0.9,  y: 2.3, z: -2.7, startP: 0.39 });
  brick({ w: 1.2, h: 0.4, d: 3.6, x: 0.9,  y: 3.6, z: -0.2, startP: 0.40 });
  brick({ w: 0.2, h: 3.0, d: 0.3, x: 0.4,  y: 2.3, z: 1.45, startP: 0.40 });
  brick({ w: 3.4, h: 3.0, d: 1.4, x: -1.4, y: 2.3, z: -2.7, startP: 0.39 });
  brick({ w: 3.4, h: 0.2, d: 3.6, x: -1.4, y: 3.7, z: -0.2, startP: 0.40 });
  brick({ shape: 'poly', w: 0.3, pts: [[0, 0], [3.4, 0], [3.4, 2.8], [0, 2.8]], holes: [archHole(1.7, 3.0, 1.9, 0.5)], x: -1.4, y: 2.2, z: 1.45, rotation: { y: Math.PI / 2 }, startP: 0.40 });
  /* Left block, hollow: bedroom cavity x -7.7..-4.6, z -3.0..1.25, behind the arched window */
  brick({ w: 0.3, h: 3.6, d: 5.6, x: -7.85, y: 2.6, z: -1.2, startP: 0.40 });
  brick({ w: 0.3, h: 3.6, d: 5.6, x: -4.45, y: 2.6, z: -1.2, startP: 0.40 });
  brick({ w: 3.1, h: 3.6, d: 1.0, x: -6.15, y: 2.6, z: -3.5, startP: 0.40 });
  brick({ w: 3.1, h: 0.2, d: 4.6, x: -6.15, y: 4.3, z: -0.7, startP: 0.41 });
  brick({ shape: 'poly', w: 0.3, pts: [[0, 0], [3.1, 0], [3.1, 3.4], [0, 3.4]], holes: [archHole(1.55, 1.9, 2.6, 0.5)], x: -6.15, y: 2.5, z: 1.45, rotation: { y: Math.PI / 2 }, startP: 0.41 });
  brick({ w: 7.8, h: 1.5, d: 3.4, x: -3.3,  y: 4.55, z: -1.7, startP: 0.42 }); /* upper floor, gable body */
  brick({ w: 4.0, h: 1.3, d: 3.4, x: 2.6,   y: 4.45, z: -1.7, startP: 0.44 }); /* upper floor, second body */

  /* Darker brick base course at the foot of the walls */
  const base = PALETTE.white;
  brick({ color: base, w: 9.7, h: 0.35, d: 0.12, x: 0.55,  y: 0.975, z: 1.66, startP: 0.43 });   /* front wing, verandah side */
  brick({ color: base, w: 3.7, h: 0.35, d: 0.12, x: -6.15, y: 0.975, z: 1.66, startP: 0.44 });   /* left block */
  brick({ color: base, w: 9.7, h: 0.35, d: 0.12, x: 0.55,  y: 0.725, z: -3.46, startP: 0.45 });  /* front wing, courtyard side */

  /* Low brick rim along the front edge of the verandah deck (left of the steps) */
  brick({ w: 6.8, h: 0.35, d: 0.25, x: -0.95, y: 0.975, z: 4.1, startP: 0.43 });

  /* Left porch: low brick parapet along its outer edge and front */
  brick({ w: 0.3, h: 0.7, d: 5.0, x: -10.45, y: 1.15, z: -0.9, startP: 0.41 });
  brick({ w: 2.6, h: 0.7, d: 0.3, x: -9.3,   y: 1.15, z: 1.45, startP: 0.42 });

  /* Gable end of the upper-left body (brick triangle under the roof) */
  brick({ shape: 'poly', w: 0.3, pts: [[0.3, 0], [-3.7, 0], [-1.7, 0.75]], x: -7.05, y: 5.675, z: -1.7, startP: 0.44 });

  /* Tall block: one extruded outline (front low, back high), so the gable end
     is a true sloped shape. Points are [z, y]. */
  brick({ shape: 'poly', w: 3.4, pts: [[1.0, 0], [-4.6, 0], [-4.6, 6.05], [-3.54, 6.4], [1.0, 3.9]], holes: [[[-3.4, 0.55], [-0.4, 0.55], [-0.4, 4.4], [-3.4, 5.6]]], x: 6.3, y: 3.45, z: -1.8, startP: 0.46 });
}

/* Stage 4 — jaali bands, tile roofs, airflow */
function buildStage4JaaliAndAirflow() {
  /* Jaali fronts: brick laid as a checker with open gaps */
  const band = { x: 0, y: 3.5, z: 0 };
  createArchElement({ w: 6.4, h: 0.9, d: 0.12, color: PALETTE.white, textureType: 'jaali', x: -2.9, y: 4.7, z: 0.06, startOffset: band, startP: 0.52, endP: 0.63 });
  createArchElement({ w: 3.4, h: 0.6, d: 0.12, color: PALETTE.white, textureType: 'jaali', x: 2.6,  y: 4.6, z: 0.06, startOffset: band, startP: 0.54, endP: 0.65 });

  /* Terracotta tile roofs (tilted slabs; rotation.x > 0 tips the +z edge down) */
  const roof = (spec) => createArchElement(Object.assign({ color: PALETTE.roof, textureType: 'tile', startOffset: { x: 0, y: 5, z: 0 }, endP: spec.startP + 0.11 }, spec));

  createArchElement({ w: 4.0, h: 0.2, d: 5.9, color: PALETTE.concrete, x: -6.15, y: 4.5, z: -1.2, startOffset: { x: 0, y: 4, z: 0 }, startP: 0.56, endP: 0.66 }); /* left block cap */
  createArchElement({ w: 10.6, h: 0.3, d: 0.3, color: PALETTE.charcoal, x: 0.6, y: 3.15, z: 4.5, startOffset: { x: 0, y: 4, z: 0 }, startP: 0.57, endP: 0.67 });   /* verandah fascia beam */

  /* Left porch: thin shed roof falling away from the left block, on slim columns */
  roof({ w: 3.0, h: 0.16, d: 5.4, x: -9.2, y: 3.45, z: -0.9, rotation: { z: 0.12 }, startP: 0.58 });
  createArchElement({ w: 0.25, h: 0.3, d: 5.4, color: PALETTE.charcoal, x: -10.75, y: 3.1, z: -0.9, startOffset: { x: 0, y: 4, z: 0 }, startP: 0.59, endP: 0.69 });
  [-3.2, -1.0, 1.4].forEach((cz, i) => {
    createArchElement({ w: 0.22, h: 2.55, d: 0.22, color: PALETTE.charcoal, x: -10.3, y: 2.075, z: cz, startOffset: { x: 0, y: 3, z: 0 }, startP: 0.57 + i * 0.01, endP: 0.67 + i * 0.01 });
  });

  /* Slim columns carrying the verandah fascia */
  [-3.1, -0.3, 1.9, 5.2].forEach((cx, i) => {
    createArchElement({ w: 0.2, h: 2.5, d: 0.2, color: PALETTE.charcoal, x: cx, y: 2.05, z: 4.3, startOffset: { x: 0, y: 3, z: 0 }, startP: 0.58 + i * 0.01, endP: 0.68 + i * 0.01 });
  });

  createArchElement({ w: 10, h: 0.45, d: 0.55, color: PALETTE.charcoal, x: -0.4, y: 4.15, z: 0.12, startOffset: { x: 0, y: 4, z: 0 }, startP: 0.575, endP: 0.675 }); /* beam capping the front rooms */

  roof({ w: 10.6, h: 0.18, d: 4.54, x: 0.6, y: 3.72, z: 2.25, rotation: { x: 0.133 }, startP: 0.58 });        /* verandah shed roof */
  roof({ w: 8.4, h: 0.18, d: 2.14, x: -3.3, y: 5.78, z: -0.7, rotation: { x: 0.36 }, startP: 0.62 });         /* gable, front slope */
  roof({ w: 8.4, h: 0.18, d: 2.14, x: -3.3, y: 5.78, z: -2.7, rotation: { x: -0.36 }, startP: 0.64 });        /* gable, back slope */
  roof({ w: 4.4, h: 0.18, d: 1.95, x: 2.6, y: 5.45, z: -0.8, rotation: { x: 0.30 }, startP: 0.66 });            /* second body, front slope  / */
  roof({ w: 4.4, h: 0.18, d: 1.95, x: 2.6, y: 5.45, z: -2.6, rotation: { x: -0.30 }, startP: 0.67 });           /* second body, back slope    */
  roof({ w: 4.0, h: 0.22, d: 5.88, x: 6.3, y: 5.28, z: -1.27, rotation: { x: 0.504 }, startP: 0.68, explodeVec: { x: 0.8, y: 4.2, z: 0 } }); /* tall mono-pitch */
  roof({ w: 4.0, h: 0.2, d: 1.2, x: 6.3, y: 6.38, z: -4.33, rotation: { x: -0.32 }, startP: 0.69 });              /* tall block, short back slope  : with the long front slope it makes the ridge */

  const streamConfigs = [
    { y: 5.35, xShift: -2.2, zStart: 7.4, zEnd: 0.2, phase: 0.0 },
    { y: 4.55, xShift: -1.6, zStart: 7.8, zEnd: 0.5, phase: 1.4 },
    { y: 4.95, xShift: 1.2,  zStart: 7.5, zEnd: 0.0, phase: 2.6 }
  ];

  streamConfigs.forEach((cfg) => {
    const ribbonGroup = new THREE.Group();
    const curvePts = [
      new THREE.Vector3(cfg.xShift - 2.6, cfg.y + 0.3, cfg.zStart),
      new THREE.Vector3(cfg.xShift - 0.6, cfg.y - 0.35, 4.8),
      new THREE.Vector3(cfg.xShift + 1.4, cfg.y + 0.35, 3.3),
      new THREE.Vector3(cfg.xShift + 3.6, cfg.y + 0.15, cfg.zEnd)
    ];
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeom = new THREE.TubeGeometry(curve, 36, 0.14, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: PALETTE.sky, transparent: true, opacity: 0.0 });
    const tubeMesh = new THREE.Mesh(tubeGeom, tubeMat);
    ribbonGroup.add(tubeMesh);

    buildingRoot.add(ribbonGroup);
    airflowRibbons.push({ group: ribbonGroup, curve, tubeMat, phase: cfg.phase });
  });

  const particleCount = 80;
  const pGeom = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const pData = [];

  for (let i = 0; i < particleCount; i++) {
    pData.push({ streamIdx: i % streamConfigs.length, t: i / particleCount, speed: 0.005 });
  }
  pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xE8F0FA, size: 0.14, transparent: true, opacity: 0.0 });
  airflowParticles = { points: new THREE.Points(pGeom, pMat), data: pData, mat: pMat };
  buildingRoot.add(airflowParticles.points);
}

/* Panelled timber door with jambs and a glass transom. cx = centre, w = width,
   z = wall plane (faces +z); the door runs from the deck (y = 0.8) up 2.3. */
function buildDoor(cx, w, z, startP, collect) {
  const rise = { x: 0, y: 1.2, z: 2.0 };
  const mk = (spec) => {
    const g = createArchElement(Object.assign({ startOffset: rise, endP: spec.startP + 0.09 }, spec));
    if (collect) collect.push(g);
    return g;
  };
  mk({ w, h: 2.3, d: 0.08, color: PALETTE.timber, x: cx, y: 1.95, z, startP });
  [-1, 1].forEach((sd) => {
    mk({ w: 0.07, h: 2.6, d: 0.12, color: PALETTE.charcoal, x: cx + sd * (w / 2 + 0.03), y: 2.1, z: z + 0.01, startP: startP + 0.001 });
  });
  const pw = (w - 0.3) / 2;
  [1.4, 2.0, 2.6].forEach((py, ri) => {
    [-1, 1].forEach((sd) => {
      mk({ w: pw, h: 0.5, d: 0.04, color: PALETTE.timberDark, x: cx + sd * (pw / 2 + 0.05), y: py, z: z + 0.05, startP: startP + 0.002 + ri * 0.0005 });
    });
  });
  mk({ w, h: 0.28, d: 0.06, color: PALETTE.glassLight, opacity: 0.85, x: cx, y: 3.24, z, startP: startP + 0.003 });
}

/* Railing with top and bottom rails and thin balusters.
   axis 'x': runs a0 -> a1 along x at z = fixed;  axis 'z': along z at x = fixed. */
function buildRailing(axis, a0, a1, fixed, baseY, height, startP) {
  const rise = { x: 0, y: 1.0, z: 0 };
  const mk = (spec) => createArchElement(Object.assign({ color: PALETTE.charcoal, startOffset: rise, endP: spec.startP + 0.08 }, spec));
  const len = a1 - a0;
  const mid = (a0 + a1) / 2;
  const at = (along, y, thick, ht, p) => (axis === 'x'
    ? mk({ w: along, h: ht, d: thick, x: mid, y, z: fixed, startP: p })
    : mk({ w: thick, h: ht, d: along, x: fixed, y, z: mid, startP: p }));
  at(len, baseY + height - 0.03, 0.06, 0.06, startP);
  at(len, baseY + 0.08, 0.05, 0.05, startP + 0.001);
  const n = Math.max(2, Math.round(len / 0.2));
  for (let i = 0; i <= n; i++) {
    const pos = a0 + (len * i) / n;
    const spec = { w: 0.03, h: height - 0.1, d: 0.03, y: baseY + height / 2, startP: startP + 0.002 + i * 0.0003 };
    if (axis === 'x') mk(Object.assign(spec, { x: pos, z: fixed }));
    else mk(Object.assign(spec, { x: fixed, z: pos }));
  }
}

/* A framed arched window on a wall: lighter brick arch ring, charcoal frame,
   glass, vertical mullions and a transom. cx = centre, bottom = sill height,
   z = wall plane (faces +z). */
function buildArchWindow(cx, bottom, w, h, z, startP, face, open) {
  const rise = { x: 0, y: 1.2, z: 2.0 };
  const mk = (spec) => createArchElement(Object.assign({ startOffset: rise, endP: spec.startP + 0.09 }, spec));
  const alongX = face === 'x';                        /* wall faces +x instead of +z */
  const back = face === '-z';                         /* wall faces -z */
  const rot = alongX ? { y: Math.PI / 2 } : back ? { y: Math.PI } : null;
  const place = (a, off) => (alongX ? { x: z + off, z: cx + a } : back ? { x: cx + a, z: z - off } : { x: cx + a, z: z + off });
  const r = w / 2;
  const arch = (aw, ah, thick, off, colour, extra, p) => mk(Object.assign(
    { shape: 'arch', w: aw, h: ah, d: thick, color: colour, y: bottom + ah / 2, rotation: rot, startP: p },
    place(0, off), extra));

  arch(w + 0.5, h + 0.25, 0.06, -0.01, PALETTE.white, { textureType: 'brick', inset: open ? 0.25 : 0 }, startP);
  arch(w + 0.12, h + 0.06, 0.06, 0.02, PALETTE.charcoal, { inset: open ? 0.06 : 0 }, startP + 0.001);
  arch(w - 0.1, h - 0.05, 0.05, 0.05, PALETTE.glassLight, { opacity: open ? 0.28 : 0.85 }, startP + 0.002);

  const bars = Math.max(1, Math.round(w / 0.8) - 1);
  for (let k = 1; k <= bars; k++) {
    const ox = -r + (w * k) / (bars + 1);
    const topY = bottom + h - r + Math.sqrt(Math.max(0, r * r - ox * ox));
    const barH = topY - bottom - 0.08;
    mk(Object.assign({ w: 0.05, h: barH, d: 0.05, color: PALETTE.charcoal, y: bottom + 0.02 + barH / 2, startP: startP + 0.003 }, place(ox, 0.09)));
  }
  mk(Object.assign(
    alongX ? { w: 0.05, h: 0.05, d: w - 0.12 } : { w: w - 0.12, h: 0.05, d: 0.05 },
    { color: PALETTE.charcoal, y: bottom + h * 0.42, startP: startP + 0.003 }, place(0, 0.09)));
}

/* Stage 5 — arched windows, doors, framed gable end, railing, planting, solar */
function buildStage5StoneCladdingAndWings() {
  const rise = { x: 0, y: 1.2, z: 2.0 };
  const detail = (spec) => createArchElement(Object.assign({ startOffset: rise, endP: spec.startP + 0.09 }, spec));

  /* Front wall (z = 1.6): arched windows and timber doors */
  buildArchWindow(-1.4, 1.3, 3.0, 1.9, 1.63, 0.78, null, true);   /* opens into the living room */
  buildArchWindow(3.6, 1.3, 1.5, 1.7, 1.63, 0.79);
  buildArchWindow(-6.15, 1.3, 1.9, 2.6, 1.63, 0.80, null, true); /* left block: opens into the bedroom */
  buildDoor(1.0, 1.0, 1.64, 0.81, entranceDoorParts);   /* the entrance: swings open for the camera fly-through */
  buildDoor(4.9, 0.9, 1.64, 0.82);

  /* Round window in the brick gable end of the upper-left body */

  /* Left porch: door and window into the left block, railing on the outer edge */
  detail({ w: 0.08, h: 2.3, d: 1.0, color: PALETTE.timber, x: -8.04, y: 1.95, z: -0.5, startP: 0.78 });
  detail({ w: 0.08, h: 1.2, d: 1.0, color: PALETTE.glass,  x: -8.04, y: 2.3,  z: -2.5, startP: 0.79 });

  /* Tall block gable end: charcoal frame, brick infill, tall arched window */
  detail({ shape: 'poly', w: 0.4, color: PALETTE.charcoal, pts: [[1.35, 0], [-4.95, 0], [-4.95, 6.45], [-3.9, 7.0], [1.35, 4.11]], holes: [archHole(-2.7, 1.6, 4.65, 0.6)], x: 8.2, y: 3.75, z: -1.8, startP: 0.83 });
  detail({ shape: 'poly', w: 0.15, color: PALETTE.white, textureType: 'brick', pts: [[1.0, 0], [-4.6, 0], [-4.6, 6.05], [-3.54, 6.4], [1.0, 3.9]], holes: [archHole(-2.7, 1.6, 4.65, 0.6)], x: 8.42, y: 3.65, z: -1.8, startP: 0.85 });
  const face = { y: Math.PI / 2 };
  detail({ shape: 'arch', w: 2.1, h: 5.1, d: 0.05, inset: 0.2, color: PALETTE.white, textureType: 'stone', x: 8.52, y: 3.35, z: -2.7, rotation: face, startP: 0.866 });  /* stone surround */
  detail({ shape: 'arch', w: 1.8, h: 4.8, d: 0.06, inset: 0.1, color: PALETTE.charcoal, x: 8.54, y: 3.2, z: -2.7, rotation: face, startP: 0.87 });                      /* frame */
  detail({ shape: 'arch', w: 1.4, h: 2.0, d: 0.05, color: PALETTE.glassLight, opacity: 0.28, x: 8.58, y: 4.2, z: -2.7, rotation: face, startP: 0.875 });                  /* upper glazing */
  detail({ w: 0.05, h: 1.8, d: 0.05, color: PALETTE.charcoal, x: 8.62, y: 4.2, z: -2.7, startP: 0.88 });
  detail({ w: 0.14, h: 0.4, d: 1.8, color: PALETTE.charcoal, x: 8.56, y: 3.0, z: -2.7, startP: 0.88 });                                                                  /* grey transom band */
  detail({ w: 0.06, h: 1.95, d: 1.3, color: PALETTE.glassLight, opacity: 0.28, x: 8.58, y: 1.825, z: -2.7, startP: 0.885 });                                              /* lower glazing */
  detail({ w: 0.05, h: 1.95, d: 0.05, color: PALETTE.charcoal, x: 8.62, y: 1.825, z: -2.7, startP: 0.89 });

  /* Small square openings in the gable brickwork, in front of the window; they stop below the roof line */
  [[0.27, [0.7, 1.47, 2.24, 3.0, 3.75]],
   [-0.5, [0.7, 1.47, 2.24, 3.0, 3.75]],
   [-1.3, [0.7, 1.47, 2.24, 3.0, 3.75, 4.5]]].forEach(([hz, rows], ci) => {
    rows.forEach((hy, ri) => {
      detail({ w: 0.05, h: 0.22, d: 0.22, color: PALETTE.holeGrey, x: 8.53, y: 0.25 + hy, z: hz, startP: 0.85 + (ci + ri) * 0.002 });
    });
  });

  /* Three arched windows high on the tall block's back wall */
  [[5.3, 2.4], [6.3, 1.4], [7.3, 1.4]].forEach(([ax, ah], i) => buildArchWindow(ax, 3.1, 0.8, ah, -4.6, 0.86 + i * 0.005, '-z'));   /* one tall arch and two small ones, as on the model */

  /* Verandah: railing, planters, greenery */
  detail({ w: 5.6, h: 0.5, d: 0.5, color: PALETTE.white, x: -1.2, y: 0.5, z: 4.9, startP: 0.85 });
  detail({ w: 3.6, h: 0.45, d: 0.5, color: PALETTE.white, x: 8.0, y: 0.475, z: 3.0, startP: 0.86 });

  /* Solar panel with a charcoal frame, and a small raised roof on louvre fins at the peak */
  const lift = { x: 0, y: 3, z: 0 };
  detail({ w: 1.84, h: 0.06, d: 1.74, color: PALETTE.charcoal, x: 7.0, y: 5.97, z: -2.53, rotation: { x: 0.504 }, startOffset: lift, startP: 0.88, endP: 0.97 });
  detail({ w: 1.7,  h: 0.08, d: 1.6,  color: PALETTE.solar,    x: 7.0, y: 6.0,  z: -2.53, rotation: { x: 0.504 }, startOffset: lift, startP: 0.89, endP: 0.98 });
  detail({ w: 1.8, h: 0.16, d: 2.2, color: PALETTE.roof, textureType: 'tile', x: 5.5, y: 6.69, z: -2.93, rotation: { x: 0.504 }, startOffset: lift, startP: 0.90, endP: 0.99 });
  for (let i = 0; i < 9; i++) {
    detail({ w: 0.05, h: 0.32, d: 0.06, color: PALETTE.charcoal, x: 4.7 + i * 0.2, y: 5.95, z: -2.0, startOffset: lift, startP: 0.90 + i * 0.001, endP: 0.98 });
  }

  /* Rear wing, outer end: brick-arched doorway with a grille, small porch roof on two posts */
  buildArchWindow(-6.9, 0.25, 1.1, 1.7, 8.31, 0.86, 'x', true);
  detail({ w: 1.4, h: 0.14, d: 2.8, color: PALETTE.roof, textureType: 'tile', x: 8.95, y: 2.45, z: -6.9, rotation: { z: -0.18 }, startP: 0.87 });
  [-5.7, -8.1].forEach((pz, i) => {
    detail({ w: 0.15, h: 2.2, d: 0.15, color: PALETTE.charcoal, x: 9.4, y: 1.35, z: pz, startP: 0.87 + i * 0.002 });
  });
}

/* ---------------------------------------------------------------
   Courtyard behind the house: paved floor, stone back wall, brick
   side walls, and a louvre pergola on slim posts.
   --------------------------------------------------------------- */
function buildCourtyardAndPergola() {
  const down = { x: 0, y: 4.8, z: 0 };
  const brick = (spec) => createArchElement(Object.assign({ color: PALETTE.white, textureType: 'brick', startOffset: down, endP: spec.startP + 0.11 }, spec));

  createArchElement({ w: 9.7, h: 0.3, d: 5.6, color: PALETTE.paving, x: 0.55, y: 0.4, z: -6.2, startOffset: { x: 0, y: -1.5, z: 0 }, startP: 0.30, endP: 0.40, scaleY: true });

  createArchElement({ w: 9.7, h: 3.0, d: 0.35, color: PALETTE.white, textureType: 'stone', x: 0.55, y: 2.05, z: -9.0, startOffset: down, startP: 0.44, endP: 0.55 });
  /* Rear wings flanking the courtyard: brick rooms under flat charcoal roofs
     with low brick parapets. */
  const wing = (cx, cz, w, d, h, p, body) => {
    if (body) body(); else brick({ w, h, d, x: cx, y: 0.25 + h / 2, z: cz, startP: p });
    const roofY = 0.25 + h + 0.125;
    createArchElement({ w: w + 0.4, h: 0.25, d: d + 0.4, color: PALETTE.charcoal, x: cx, y: roofY, z: cz, startOffset: { x: 0, y: 4, z: 0 }, startP: p + 0.14, endP: p + 0.25 });
    const py = roofY + 0.125 + 0.15;
    const rw = w + 0.4, rd = d + 0.4;
    brick({ w: 0.25, h: 0.3, d: rd, x: cx - rw / 2 + 0.125, y: py, z: cz, startP: p + 0.16 });
    brick({ w: 0.25, h: 0.3, d: rd, x: cx + rw / 2 - 0.125, y: py, z: cz, startP: p + 0.17 });
    brick({ w: rw, h: 0.3, d: 0.25, x: cx, y: py, z: cz - rd / 2 + 0.125, startP: p + 0.18 });
    brick({ w: rw, h: 0.3, d: 0.25, x: cx, y: py, z: cz + rd / 2 - 0.125, startP: p + 0.19 });
  };
  wing(-6.3, -6.6, 3.4, 5.2, 3.0, 0.44, () => {   /* left wing, hollow: a study (cavity x -7.7..-4.9, z -8.9..-4.3) */
    brick({ w: 0.3, h: 3.0, d: 5.2, x: -7.85, y: 1.75, z: -6.6, startP: 0.44 });
    brick({ w: 2.8, h: 3.0, d: 0.3, x: -6.3, y: 1.75, z: -9.05, startP: 0.44 });
    brick({ w: 2.8, h: 3.0, d: 0.3, x: -6.3, y: 1.75, z: -4.15, startP: 0.44 });
    /* courtyard-side wall with a doorway (z -6.5..-5.5) and a window (z -8.5..-7.5) cut through it */
    brick({ shape: 'poly', w: 0.3, pts: [[-9.2, 0], [-4.0, 0], [-4.0, 3.0], [-9.2, 3.0]],
            holes: [[[-6.5, 0.3], [-5.5, 0.3], [-5.5, 2.4], [-6.5, 2.4]], [[-8.5, 1.0], [-7.5, 1.0], [-7.5, 2.2], [-8.5, 2.2]]],
            x: -4.75, y: 1.75, z: -6.6, startP: 0.44 });
  });
  wing(6.85, -6.9, 2.9, 4.6, 2.4, 0.46, () => {   /* right wing, hollow: a dining room (cavity x 5.7..8.0, z -8.9..-4.9) */
    brick({ w: 0.3, h: 2.4, d: 4.6, x: 5.55, y: 1.45, z: -6.9, startP: 0.46 });
    brick({ w: 2.3, h: 2.4, d: 0.3, x: 6.85, y: 1.45, z: -9.05, startP: 0.46 });
    brick({ w: 2.3, h: 2.4, d: 0.3, x: 6.85, y: 1.45, z: -4.75, startP: 0.46 });
    /* outer end wall with the arched doorway cut through it */
    brick({ shape: 'poly', w: 0.3, pts: [[-9.2, 0], [-4.6, 0], [-4.6, 2.4], [-9.2, 2.4]], holes: [archHole(-6.9, 1.1, 1.7, 0.05)],
            x: 8.15, y: 1.45, z: -6.9, startP: 0.46 });
  });

  /* Left wing: verandah on its courtyard side, door, window, stone outer wall */
  const dn = { x: 0, y: 3, z: 0 };
  createArchElement({ w: 1.4, h: 0.16, d: 5.0, color: PALETTE.roof, textureType: 'tile', x: -3.95, y: 2.88, z: -6.6, rotation: { z: -0.1 }, startOffset: dn, startP: 0.62, endP: 0.72 });
  [-8.3, -6.6, -4.9].forEach((cz, i) => {
    createArchElement({ w: 0.2, h: 2.1, d: 0.2, color: PALETTE.charcoal, x: -3.3, y: 1.6, z: cz, startOffset: dn, startP: 0.61 + i * 0.01, endP: 0.71 + i * 0.01 });
  });
  /* doorway left open into the study */
  createArchElement({ w: 0.06, h: 1.1, d: 1.1, color: PALETTE.glassLight, opacity: 0.28, x: -4.56, y: 1.9, z: -8.0, startOffset: dn, startP: 0.71, endP: 0.79 });
  createArchElement({ w: 0.1, h: 3.0, d: 5.0, color: PALETTE.white, textureType: 'stone', x: -8.05, y: 1.75, z: -6.6, startOffset: dn, startP: 0.72, endP: 0.80 });

  createArchElement({ w: 2.9, h: 2.4, d: 0.08, color: PALETTE.white, textureType: 'stone', x: 6.85, y: 1.45, z: -9.24, startOffset: dn, startP: 0.74, endP: 0.82 });
  createArchElement({ w: 3.4, h: 3.0, d: 0.08, color: PALETTE.white, textureType: 'stone', x: -6.3, y: 1.75, z: -9.24, startOffset: dn, startP: 0.75, endP: 0.83 });

  /* Verandah along the back of the front wing: low shed roof on slim columns */
  createArchElement({ w: 9.7, h: 0.16, d: 1.35, color: PALETTE.roof, textureType: 'tile', x: 0.55, y: 3.2, z: -4.05, rotation: { x: -0.15 }, startOffset: dn, startP: 0.62, endP: 0.72 });
  createArchElement({ w: 9.7, h: 0.25, d: 0.2, color: PALETTE.charcoal, x: 0.55, y: 2.95, z: -4.7, startOffset: dn, startP: 0.63, endP: 0.73 });
  [-4.0, -1.0, 1.5, 4.8].forEach((vx, i) => {
    createArchElement({ w: 0.2, h: 2.4, d: 0.2, color: PALETTE.charcoal, x: vx, y: 1.75, z: -4.6, startOffset: dn, startP: 0.62 + i * 0.01, endP: 0.72 + i * 0.01 });
  });

  /* Back verandah along the stone wall: low shed roof on slim columns, fascia beam */
  createArchElement({ w: 8.65, h: 0.16, d: 1.35, color: PALETTE.roof, textureType: 'tile', x: 1.075, y: 3.0, z: -8.35, rotation: { x: 0.15 }, startOffset: dn, startP: 0.64, endP: 0.74 });
  createArchElement({ w: 8.65, h: 0.25, d: 0.2, color: PALETTE.charcoal, x: 1.075, y: 2.78, z: -7.65, startOffset: dn, startP: 0.65, endP: 0.75 });
  [-3.0, -0.5, 2.0, 4.8].forEach((vx, i) => {
    createArchElement({ w: 0.2, h: 2.2, d: 0.2, color: PALETTE.charcoal, x: vx, y: 1.65, z: -7.7, startOffset: dn, startP: 0.64 + i * 0.01, endP: 0.74 + i * 0.01 });
  });

  /* Right verandah along the right wing (the wing's door opens onto it) */
  createArchElement({ w: 1.4, h: 0.16, d: 4.4, color: PALETTE.roof, textureType: 'tile', x: 4.7, y: 2.4, z: -6.9, rotation: { z: 0.1 }, startOffset: dn, startP: 0.66, endP: 0.76 });
  createArchElement({ w: 0.2, h: 0.25, d: 4.4, color: PALETTE.charcoal, x: 4.0, y: 2.2, z: -6.9, startOffset: dn, startP: 0.67, endP: 0.77 });
  [-5.3, -6.9, -8.5].forEach((vz, i) => {
    createArchElement({ w: 0.2, h: 1.7, d: 0.2, color: PALETTE.charcoal, x: 4.05, y: 1.4, z: vz, startOffset: dn, startP: 0.66 + i * 0.01, endP: 0.76 + i * 0.01 });
  });

  /* Left wing verandah: fascia beam on its low edge */
  createArchElement({ w: 0.2, h: 0.25, d: 5.0, color: PALETTE.charcoal, x: -3.25, y: 2.68, z: -6.6, startOffset: dn, startP: 0.63, endP: 0.73 });

  /* Front wing, courtyard side: two timber doors and a window under the verandah */
  createArchElement({ w: 1.0, h: 2.2, d: 0.08, color: PALETTE.timber, x: -2.8, y: 1.65, z: -3.44, startOffset: dn, startP: 0.72, endP: 0.8 });
  createArchElement({ w: 1.0, h: 2.2, d: 0.08, color: PALETTE.timber, x: 3.0,  y: 1.65, z: -3.44, startOffset: dn, startP: 0.73, endP: 0.81 });
  createArchElement({ w: 1.4, h: 1.1, d: 0.06, color: PALETTE.glassLight, opacity: 0.85, x: 0.2, y: 1.9, z: -3.44, startOffset: dn, startP: 0.74, endP: 0.82 });

  /* Right wing door onto the courtyard */
  createArchElement({ w: 0.08, h: 2.0, d: 0.9, color: PALETTE.timber, x: 5.36, y: 1.55, z: -7.0, startOffset: dn, startP: 0.71, endP: 0.79 });

  createArchElement({ w: 6.2, h: 0.04, d: 3.2, color: PALETTE.white, textureType: 'brick', x: 0.55, y: 0.57, z: -5.9, startOffset: { x: 0, y: -1, z: 0 }, startP: 0.42, endP: 0.52 }); /* brick floor under the pergola */

  /* Pergola: four posts, two beams, eleven louvres */
  const up = { x: 0, y: 3, z: 0 };
  [[-2.2, -7.2], [3.3, -7.2], [-2.2, -4.6], [3.3, -4.6]].forEach(([px, pz], i) => {
    createArchElement({ w: 0.2, h: 2.7, d: 0.2, color: PALETTE.charcoal, x: px, y: 1.9, z: pz, startOffset: up, startP: 0.60 + i * 0.01, endP: 0.70 + i * 0.01 });
  });
  [-7.2, -4.6].forEach((bz, i) => {
    createArchElement({ w: 5.9, h: 0.2, d: 0.2, color: PALETTE.charcoal, x: 0.55, y: 3.35, z: bz, startOffset: up, startP: 0.64 + i * 0.01, endP: 0.74 + i * 0.01 });
  });
  for (let i = 0; i < 11; i++) {
    createArchElement({ w: 0.1, h: 0.16, d: 2.8, color: PALETTE.solar, x: -2.0 + i * 0.5, y: 3.52, z: -5.9, startOffset: up, startP: 0.66 + i * 0.006, endP: 0.76 + i * 0.006 });
  }
}

/* ---------------------------------------------------------------
   Lawn, trees, potted plants, furniture and scale figures.
   These are simple lit shapes (no outlines), animated in by the same
   scroll windows as the building. They never join the X-Ray or Explode
   treatment, so the villa stays the subject.
   --------------------------------------------------------------- */
function sceneryMat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, flatShading: true });
}

function addScenery(group, x, y, z, startP, endP, startOffset) {
  const basePos = new THREE.Vector3(x, y, z);
  group.position.copy(basePos);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const off = startOffset || { x: 0, y: -1.2, z: 0 };
  animatedBlocks.push({
    group, mesh: null, line: null, basePos,
    startOffset: new THREE.Vector3(off.x, off.y, off.z),
    startP, endP, scaleY: false,
    explodeVec: new THREE.Vector3(0, 0, 0), origOpacity: 1
  });
  buildingRoot.add(group);
}

/* Photographic foliage. Crowns, pot plants and vines are clouds of individual leaf cards cut out of photographed leaves
   (green leaves for summer and spring, maple leaves for autumn and winter; CC0 from ambientCG, see
   assets/textures/CREDITS.txt), instead of green spheres. Each card picks one leaf from a photo atlas; the atlas's
   opacity map cuts the outline. The leaf cards cast shadows through that cut-out, so a tree throws a dappled, soft
   shadow. Card normals point outward from the centre of the crown, so it shades like one soft mass. */
const LEAF = {
  green:  { cols: 3, rows: 2, cw: 0.42, ch: 0.63 },
  autumn: { cols: 4, rows: 4, cw: 0.90, ch: 0.45 }
};
let leafMats = null;

function initLeafMaterials() {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new THREE.ImageLoader();
  const make = (name, tints) => {
    const map = flatTex('#6A9A45');
    const alpha = flatTex('#000');          /* black until loaded: cards stay invisible rather than showing as squares */
    [[map, 'color'], [alpha, 'opacity']].forEach(([t, f]) => {
      t.anisotropy = aniso;
      loader.load('assets/textures/leaf_' + name + '_' + f + '.jpg', (img) => { t.image = img; t.needsUpdate = true; }, undefined, () => {});
    });
    const mat = (c) => new THREE.MeshStandardMaterial({ map: map, alphaMap: alpha, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, color: c });
    const out = { light: mat(tints[0]), dark: mat(tints[1]) };
    if (tints[2] !== undefined) out.plant = mat(tints[2]);
    return out;
  };
  leafMats = { green: make('green', [0xFFFFFF, 0xB5C4A6, 0xF2F8EA]), autumn: make('autumn', [0xFFFFFF, 0xC8A890]) };
}

/* A cloud of leaf cards inside a sphere of radius R. variant: 'light' | 'dark' (seasonal tints) | 'plant' (always green). */
function makeLeafCloud(R, nGreen, nAutumn, variant, leafScale, seed) {
  const grp = new THREE.Group();
  let st = (seed || 1) * 9301 + 49297;
  const rnd = () => { st = (st * 9301 + 49297) % 233280; return st / 233280; };
  const up = new THREE.Vector3(0, 1, 0);
  [['green', nGreen], ['autumn', nAutumn]].forEach(([kind, n]) => {
    if (n <= 0) return;
    const spec = LEAF[kind];
    const pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
      if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
      dir.normalize();
      const c = dir.clone().multiplyScalar(R * (0.5 + 0.5 * Math.cbrt(rnd())));
      c.y *= 0.88;
      /* the card faces mostly outward, with a random tilt, and a random spin about its own normal */
      const fn = dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.1)).normalize();
      const u = new THREE.Vector3().crossVectors(fn, Math.abs(fn.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize();
      const v = new THREE.Vector3().crossVectors(fn, u).normalize();
      const a = rnd() * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
      const u2 = u.clone().multiplyScalar(ca).addScaledVector(v, sa);
      const v2 = v.clone().multiplyScalar(ca).addScaledVector(u, -sa);
      const sc = leafScale * (0.8 + 0.4 * rnd());
      const hw = spec.cw * sc / 2, hh = spec.ch * sc / 2;
      const cell = Math.floor(rnd() * spec.cols * spec.rows);
      const cx = cell % spec.cols, cy = Math.floor(cell / spec.cols);
      const u0 = cx / spec.cols, u1 = (cx + 1) / spec.cols, v0 = 1 - (cy + 1) / spec.rows, v1 = 1 - cy / spec.rows;
      const lightN = dir.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize();
      const b = pos.length / 3;
      [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]].forEach(([sx, sy, tu, tv]) => {
        pos.push(c.x + u2.x * hw * sx + v2.x * hh * sy, c.y + u2.y * hw * sx + v2.y * hh * sy, c.z + u2.z * hw * sx + v2.z * hh * sy);
        nor.push(lightN.x, lightN.y, lightN.z);
        uv.push(tu, tv);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, leafMats[kind][variant] || leafMats[kind].light);
    mesh.userData.kind = kind;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = kind === 'green';
    grp.add(mesh);
  });
  return grp;
}

/* Foliage that changes with the season (tree crowns and vines): { mesh: leaf-cloud group } */
const seasonFoliage = [];
let seasonLawn = null;

function createTree(x, y, z, s, startP) { return; /* removed: no trees, plants or flowers */
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.7 * s, 8), sceneryMat(PALETTE.trunk));
  trunk.position.y = 1.35 * s;
  g.add(trunk);
  [[0, 3.6, 0, 1.6, PALETTE.leaf], [0.9, 3.0, 0.3, 1.15, PALETTE.leafDark], [-0.8, 3.3, -0.5, 1.1, PALETTE.leaf]].forEach(([fx, fy, fz, r, col]) => {
    const dark = col === PALETTE.leafDark;
    const crown = makeLeafCloud(r * s, Math.round(140 * r * r), Math.round(80 * r * r), dark ? 'dark' : 'light', s, Math.round(fx * 10 + fy * 7 + fz * 3 + x * 5 + z * 11 + 1));
    crown.position.set(fx * s, fy * s, fz * s);
    g.add(crown);
    seasonFoliage.push({ mesh: crown });
  });
  addScenery(g, x, y, z, startP, startP + 0.09, { x: 0, y: -2.5, z: 0 });
}

function createPlant(x, y, z, s, startP) { return; /* removed: no trees, plants or flowers */
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.16 * s, 0.34 * s, 12), sceneryMat(PALETTE.pot));
  pot.position.y = 0.17 * s;
  g.add(pot);
  const leaves = makeLeafCloud(0.36 * s, 44, 0, 'plant', 0.5, Math.round(x * 13 + z * 7 + 3));
  leaves.position.y = 0.62 * s;
  g.add(leaves);
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: -0.8, z: 0 });
}

function createPerson(x, y, z, shirt, rotY, startP) {
  const g = new THREE.Group();
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), sceneryMat(PALETTE.navy));
  legs.position.y = 0.425;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.65, 10), sceneryMat(shirt));
  torso.position.y = 1.175;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), sceneryMat(PALETTE.skin));
  head.position.y = 1.62;
  g.add(legs, torso, head);
  g.rotation.y = rotY;
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: 1.5, z: 0 });
}

function createChair(x, y, z, rotY, startP) {
  const g = new THREE.Group();
  const wicker = sceneryMat(PALETTE.wicker);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), wicker);
  seat.position.y = 0.45;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.07), wicker);
  back.position.set(0, 0.74, -0.24);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.45), sceneryMat(PALETTE.charcoal));
  cushion.position.y = 0.53;
  g.add(seat, back, cushion);
  [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), wicker);
    leg.position.set(lx, 0.21, lz);
    g.add(leg);
  });
  g.rotation.y = rotY;
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: 1.0, z: 0 });
}

function createTable(x, y, z, startP) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 20), sceneryMat(PALETTE.timber));
  top.position.y = 0.45;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), sceneryMat(PALETTE.timber));
  leg.position.y = 0.225;
  g.add(top, leg);
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: 1.0, z: 0 });
}

function createFlowerBed(cx, y, cz, w, d, n, startP) { return; /* removed: no trees, plants or flowers */
  const g = new THREE.Group();
  const colours = [0xD94F4F, 0xE8C547, 0x7C8CD9, 0xF08FB0, 0xFFFFFF];
  const frac = (v) => v - Math.floor(v);
  for (let i = 0; i < n; i++) {
    const u = frac(Math.sin((i + 1) * 12.9898) * 43758.5453);
    const v = frac(Math.sin((i + 1) * 78.233) * 43758.5453);
    const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + 0.05 * u, 0), sceneryMat(colours[i % colours.length]));
    bloom.position.set((u - 0.5) * w, 0.05 * v, (v - 0.5) * d);
    g.add(bloom);
  }
  addScenery(g, cx, y, cz, startP, startP + 0.05, { x: 0, y: -0.6, z: 0 });
}

/* Climbing plant spilling over a wall edge: a row of leafy clumps. */
function createVines(x0, x1, y, z, n, startP) { return; /* removed: no trees, plants or flowers */
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const hang = 0.5 * Math.abs(Math.sin(i * 1.7)) + 0.1;
    const clump = makeLeafCloud(0.22 + 0.1 * Math.abs(Math.sin(i * 2.3)), 14, 8, i % 2 ? 'light' : 'dark', 0.42, i + 5);
    clump.position.set(x0 + (x1 - x0) * t, -hang, 0.05 * Math.sin(i));
    g.add(clump);
    seasonFoliage.push({ mesh: clump });
  }
  addScenery(g, 0, y, z, startP, startP + 0.06, { x: 0, y: 1.0, z: 0 });
}

function buildLawnTreesAndPeople() {
  /* Lawn: a round island under the whole house; its top sits at y = 0 */
  const lawn = createArchElement({ shape: 'terrain', w: 40, h: 0.06, d: 0.06, color: PALETTE.white, textureType: 'grass', x: TERRAIN.cx, y: 0, z: TERRAIN.cz, startOffset: { x: 0, y: -0.4, z: 0 }, startP: 0.06, endP: 0.16, explodeVec: { x: 0, y: -1.2, z: 0 } });

  /* model: no gate, path or kerb */
  buildWallPlanting();
  /* Fully matte: a low sun otherwise throws a broad pale highlight across the grass */
  lawn.children[0].material.roughness = 1;
  lawn.children[0].material.metalness = 0;
  seasonLawn = lawn.children[0];

  /* Trees around the plot, kept clear of the camera's sight line to the front */
  [[-13.5, 6.0, 1.0], [-15.0, -3.5, 1.2], [-9.5, -14.0, 1.1], [2.0, -15.0, 1.3], [12.5, -11.0, 1.0], [15.0, 2.5, 1.15], [-14.0, 12.0, 0.9]].forEach(([tx, tz, ts], i) => {
    createTree(tx, groundY(tx, tz) - 0.05, tz, ts, 0.84 + (i % 4) * 0.02);
  });
  createTree(2.6, 0.55, -7.8, 0.7, 0.86);  /* small tree in the courtyard */

  /* Potted plants on the verandah, steps and courtyard */
  [[-3.8, 0.8, 2.2, 1.5], [-3.9, 0.8, 3.9, 1.4], [1.9, 0.8, 2.3, 1.6], [4.9, 0.8, 2.1, 1.5],
   [-3.5, 0.55, -4.0, 1.6], [4.6, 0.55, -5.4, 1.5], [-2.0, 0.55, -8.4, 1.4]].forEach(([px, py, pz, ps], i) => {
    createPlant(px, py, pz, ps, 0.86 + (i % 3) * 0.015);
  });


  /* Flower beds along the verandah and front-right planters, vines over the left block */
  createFlowerBed(-1.2, 1.1, 4.9, 5.2, 0.35, 24, 0.87);
  createFlowerBed(8.0, 1.05, 3.0, 3.2, 0.35, 15, 0.88);
  createVines(-7.9, -4.5, 4.4, 1.75, 14, 0.89);

}

/* ---------------------------------------------------------------
   Interiors: the front-wing living room (behind the big arch) and the
   double-height living room in the tall block (floating stair, TV unit,
   sofa, pendants). Everything here is "scenery": it stays solid when the
   walls go ghostly in X-Ray, so X-Ray and Explode reveal it.
   --------------------------------------------------------------- */
function createBlock(x, y, z, w, h, d, color, startP, rotY) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sceneryMat(color));
  g.add(m);
  if (rotY) g.rotation.y = rotY;
  addScenery(g, x, y, z, startP, startP + 0.05, { x: 0, y: 0.6, z: 0 });
}

function createSofa(x, y, z, rotY, w, startP) {
  const g = new THREE.Group();
  const fabric = sceneryMat(0xB7B2AA);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, 0.8), fabric);
  seat.position.y = 0.3;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, 0.18), fabric);
  back.position.set(0, 0.65, -0.31);
  g.add(seat, back);
  [-1, 1].forEach((sd) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.8), fabric);
    arm.position.set(sd * (w / 2 - 0.09), 0.45, 0);
    g.add(arm);
  });
  g.rotation.y = rotY;
  addScenery(g, x, y, z, startP, startP + 0.05, { x: 0, y: 0.8, z: 0 });
}

function createPendant(x, ceilingY, z, drop, startP) {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, drop, 6), sceneryMat(PALETTE.charcoal));
  cord.position.y = -drop / 2;
  const shade = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xFFE6BE, emissive: 0xFFD9A0, emissiveIntensity: 0.9, roughness: 0.6 })
  );
  shade.position.y = -drop;
  g.add(cord, shade);
  addScenery(g, x, ceilingY, z, startP, startP + 0.05, { x: 0, y: 0.6, z: 0 });
}

function createStair(x, y, z, steps, startP) {
  const g = new THREE.Group();
  const timber = sceneryMat(PALETTE.timber);
  for (let i = 0; i < steps; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.34), timber);
    tread.position.set(0, i * 0.32, -i * 0.3);       /* rises toward -z, one side fixed to the wall */
    g.add(tread);
  }
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: 0.6, z: 0 });
}

/* Stone-clad accent wall panel (uses the shared rubble-stone texture) */
function createStonePanel(x, y, z, w, h, d, startP) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(w, h, d);
  worldUV(geo);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(Object.assign({ color: 0xFFFFFF }, pbrProps('stone'))));
  g.add(m);
  addScenery(g, x, y, z, startP, startP + 0.05, { x: 0, y: 0.6, z: 0 });
}

function createFloorLamp(x, y, z, startP) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), sceneryMat(0x8A5A33));
  pole.position.y = 0.75;
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.3, 14),
    new THREE.MeshStandardMaterial({ color: 0xFFF1D6, emissive: 0xFFD9A0, emissiveIntensity: 0.7, roughness: 0.7 })
  );
  shade.position.y = 1.62;
  g.add(pole, shade);
  addScenery(g, x, y, z, startP, startP + 0.05, { x: 0, y: 0.8, z: 0 });
}

/* Interior jaali wall: brick checker with real openings and a warm glow behind, as in the living-room reference */
function createJaaliWall(x, y, z, w, h, startP) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  const cols = 16, rows = 4, cw = 512 / cols, ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if ((r + col) % 2 === 0) {
        ctx.fillStyle = '#D2582F';
        ctx.fillRect(col * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(w / 5.0, h / 1.2);                          /* about 0.3 m cells */
  const g = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xE9954C, side: THREE.DoubleSide }));
  glow.position.z = -0.03;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }));
  g.add(glow, screen);
  addScenery(g, x, y, z, startP, startP + 0.06, { x: 0, y: 0.6, z: 0 });
}

function createDining(x, y, z, startP) {
  const g = new THREE.Group();
  const timber = sceneryMat(PALETTE.timber);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.9), timber);
  top.position.y = 0.75;
  g.add(top);
  [[-0.65, -0.4], [0.65, -0.4], [-0.65, 0.4], [0.65, 0.4]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.73, 0.06), timber);
    leg.position.set(lx, 0.365, lz);
    g.add(leg);
  });
  addScenery(g, x, y, z, startP, startP + 0.05, { x: 0, y: 0.8, z: 0 });
}

const interiorLights = [];   /* { light, base }: switched on by build progress so they never glow on an empty lawn */

function buildInteriors() {
  /* Warm interior light, so the rooms read through the glass */
  const living = new THREE.PointLight(0xFFE3C4, 0, 6);
  living.position.set(-1.4, 3.0, -0.4);
  scene.add(living);
  interiorLights.push({ light: living, base: 0.9 });
  const tall = new THREE.PointLight(0xFFE3C4, 0, 9);
  tall.position.set(6.7, 3.4, -1.9);
  scene.add(tall);
  interiorLights.push({ light: tall, base: 1.0 });

  /* Front-wing living room (floor y = 0.8) */
  createBlock(-1.4, 0.81, -0.3, 2.4, 0.02, 1.6, 0xC9B79C, 0.84);              /* rug */
  createSofa(-1.4, 0.8, -1.45, 0, 2.0, 0.85);
  createTable(-1.4, 0.8, -0.2, 0.86);
  createChair(-2.5, 0.8, 0.2, Math.PI / 2, 0.87);
  createChair(-0.3, 0.8, 0.2, -Math.PI / 2, 0.87);
  createPlant(-2.8, 0.8, -1.7, 1.6, 0.88);
  createPendant(-1.4, 3.6, -0.3, 0.9, 0.88);

  /* Tall-block living room (floor y = 0.8, window wall to the east) */
  createBlock(6.7, 0.82, -1.9, 2.5, 0.04, 3.0, 0x4A4A4C, 0.88);                /* dark floor */
  createBlock(5.45, 2.6, -1.9, 0.06, 3.6, 3.0, 0xF3EFE6, 0.88);                /* white plaster wall */
  createStair(5.9, 0.9, -0.6, 9, 0.9);                                         /* floating timber stair */
  createBlock(7.0, 1.05, -3.15, 1.6, 0.5, 0.4, 0x1E1E20, 0.9);                 /* TV unit */
  createBlock(7.0, 1.8, -3.32, 1.3, 0.75, 0.05, 0x0E0E10, 0.9);                /* TV */
  createSofa(6.9, 0.8, -0.85, Math.PI, 1.7, 0.9);
  createTable(6.9, 0.8, -2.0, 0.9);
  createPlant(7.6, 0.8, -0.7, 1.8, 0.91);
  createPlant(7.5, 0.8, -3.0, 1.6, 0.91);
  createPendant(6.6, 4.3, -2.0, 1.1, 0.92);
  createPendant(7.3, 4.3, -2.4, 1.3, 0.92);

  /* Bedroom in the left block (floor y = 0.8; stone wall at the back, brick elsewhere) */
  createBlock(-6.15, 0.81, -1.3, 2.6, 0.02, 2.2, 0xD2CCC2, 0.84);                 /* rug */
  createStonePanel(-6.15, 2.5, -2.97, 3.1, 3.4, 0.06, 0.84);                      /* stone back wall */
  createBlock(-6.2, 0.98, -1.85, 1.8, 0.3, 2.1, 0x8A5A33, 0.85);                  /* bed base (timber) */
  createBlock(-6.2, 1.24, -1.85, 1.7, 0.22, 2.0, 0xF1EEE8, 0.85);                 /* mattress */
  createBlock(-6.2, 1.38, -1.35, 1.72, 0.07, 1.05, 0xA9ADB3, 0.86);               /* grey throw */
  createBlock(-6.55, 1.42, -2.7, 0.6, 0.14, 0.38, 0xFFFFFF, 0.86);                /* pillows */
  createBlock(-5.85, 1.42, -2.7, 0.6, 0.14, 0.38, 0xFFFFFF, 0.86);
  createBlock(-7.4, 1.2, -2.7, 0.5, 0.35, 0.42, 0xA8703C, 0.86);                  /* bedside tables */
  createBlock(-5.0, 1.2, -2.7, 0.5, 0.35, 0.42, 0xA8703C, 0.86);
  createFloorLamp(-7.45, 0.8, -2.15, 0.87);
  createBlock(-5.0, 1.8, -0.9, 0.6, 2.0, 0.9, 0x4A3224, 0.87);                    /* wardrobe */
  createBlock(-7.35, 2.35, 1.1, 0.35, 2.8, 0.08, 0xC9BCA6, 0.88);                 /* curtains */
  createBlock(-4.95, 2.35, 1.1, 0.35, 2.8, 0.08, 0xC9BCA6, 0.88);
  createChair(-7.3, 0.8, 0.3, -Math.PI / 5, 0.89);

  /* Tall living room: checker jaali wall along its south side, glowing from behind */
  createJaaliWall(6.725, 2.6, -0.5, 2.5, 3.6, 0.9);

  /* Study in the left wing (floor y = 0.55, opens to the courtyard) */
  createBlock(-6.3, 0.53, -6.6, 2.8, 0.06, 4.6, 0x7A6A58, 0.86);                 /* floor */
  createBlock(-6.2, 0.57, -6.4, 2.2, 0.02, 1.8, 0xB9A58A, 0.86);                 /* rug */
  createBlock(-7.2, 0.93, -8.2, 1.4, 0.75, 0.6, 0x8A5A33, 0.87);                 /* desk */
  createChair(-7.2, 0.55, -7.5, 0, 0.87);
  createBlock(-7.55, 1.75, -6.0, 0.4, 2.4, 1.6, 0x5A3D28, 0.87);                 /* bookshelf */
  createFloorLamp(-5.3, 0.55, -8.4, 0.88);
  createPlant(-5.3, 0.55, -4.7, 1.4, 0.88);
  createPendant(-6.2, 3.25, -6.4, 0.9, 0.88);

  /* Dining room in the right wing (floor y = 0.25, arched doorway at the east end) */
  createBlock(6.85, 0.27, -6.9, 2.3, 0.04, 3.9, 0x6A5C4C, 0.88);                 /* floor */
  createDining(6.9, 0.25, -6.9, 0.89);
  createChair(6.9, 0.25, -6.1, Math.PI, 0.89);
  createChair(6.9, 0.25, -7.7, 0, 0.89);
  createBlock(6.9, 0.7, -5.15, 1.6, 0.9, 0.4, 0x4A3224, 0.9);                    /* sideboard */
  createPlant(7.7, 0.25, -8.5, 1.4, 0.9);
  createPendant(6.9, 2.65, -6.9, 0.95, 0.9);
}

function initThreeScene() {
  const container = document.getElementById('webgl-container');
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 200);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  ambientLight = new THREE.HemisphereLight(0xFFFCF6, 0xE4D9CA, 0.88);
  scene.add(ambientLight);

  dirLight = new THREE.DirectionalLight(0xFFF6E9, 0.95);
  dirLight.position.set(16, 26, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 65;
  const d = 14;
  dirLight.shadow.camera.left = -d; dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d; dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  interiorPointLight = new THREE.PointLight(0xF0B49A, 0.0, 14);
  interiorPointLight.position.set(1.2, 4.6, 2.0);
  scene.add(interiorPointLight);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ color: PALETTE.plumEdge, opacity: 0.11 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.0;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  sharedBrickTex = makePBR('brick', createBrickCanvasTexture(), 1.3, 2.0).map;
  sharedStoneTex = makePBR('stone', createRubbleStoneTexture(), 2.2, 3.0).map;
  makePBR('timber', flatTex('#9A6B42'), 1.5, 1.5);
  makePBR('plaster', flatTex('#EFE9DD'), 2.0, 1.0);
  makePBR('grass', flatTex('#6B9A45'), 1.8, 1.2);
  makePBR('gravel', flatTex('#9A9890'), 1.4, 1.5);
  makePBR('flag', flatTex('#8A5A3E'), 1.6, 2.0);
  initLeafMaterials();

  buildingRoot = new THREE.Group();
  scene.add(buildingRoot);

  buildStage1DraftingGeometry();
  buildStage2PlinthAndCore();
  buildStage3BrickAndFrame();
  buildStage4JaaliAndAirflow();
  buildStage5StoneCladdingAndWings();
  buildCourtyardAndPergola();
  buildLawnTreesAndPeople();
  buildInteriors();

  setupOrbitListeners(container);

  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  onWindowScroll();
}

/* The whole-villa hold, then one vantage point per passive-design chapter (strategy-1 ... strategy-5). */
const HERO_CAMERA = { pos: new THREE.Vector3(15.0, 5.5, 26.0), look: new THREE.Vector3(1.2, 2.2, 0.5), fov: 36 };
const STRATEGY_CAMERAS = [
  { pos: new THREE.Vector3(7.5, 3.4, 15.5),   look: new THREE.Vector3(0.0, 2.3, 2.5),  fov: 40 },  /* verandah and shed roof */
  { pos: new THREE.Vector3(8.0, 6.4, 13.0),   look: new THREE.Vector3(-0.5, 4.6, 0.2), fov: 38 },  /* jaali bands */
  { pos: new THREE.Vector3(-8.4, 18.7, -12.1), look: new THREE.Vector3(1.0, 1.5, -5.5), fov: 36 }, /* courtyard from above */
  { pos: new THREE.Vector3(21.0, 5.0, 0.5),   look: new THREE.Vector3(6.5, 3.4, -2.2), fov: 38 },  /* brick, stone and the gable face */
  { pos: new THREE.Vector3(13.0, 11.5, 13.5), look: new THREE.Vector3(5.5, 5.5, -2.5), fov: 38 }   /* tall block, roof vent, solar */
];

const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

/* Fills _camPos / _camLook and returns the field of view for the current scroll position (px). */
/* ---------------------------------------------------------------
   Orbit camera. The camera never gets nearer or farther and the lens never changes (no zoom in or out): it
   sits on a sphere of fixed radius around the villa and scrolling only turns it round (with a gentle rise
   and fall). Building up, it comes down from a high side view to the whole-villa view; after that it makes
   one slow turn of the villa, one stop per passive-design chapter. th = angle round the villa (0 is the
   front, negative turns towards its left side and round the back), ph = height angle above the ground.
   --------------------------------------------------------------- */
const ORBIT_C = new THREE.Vector3(1.2, 2.2, 0.5);
const ORBIT_R = 32;
const ORBIT_FOV = 36;
const ORBIT_START = { th: 1.25, ph: 0.62 };   /* starts at the right side and turns round to the front-left as you scroll */
const ORBIT_STOPS = [                          /* same order as layout.stops */
  { th: -0.72, ph: 0.50 },                     /* whole villa: front-left, raised, as in the block-model photo */
  { th: -0.72, ph: 0.50 },                     /* hold on that view */
  { th:  0.15, ph: 0.10 },                     /* verandah and shed roof (front) */
  { th: -0.40, ph: 0.13 },                     /* jaali bands (front left) */
  { th: -2.70, ph: 0.55 },                     /* courtyard, from behind and above */
  { th: -4.70, ph: 0.16 },                     /* brick, stone and the gable face (right side) */
  { th: -5.90, ph: 0.42 }                      /* tall block, roof vent and solar (front right, high) */
];
function orbitPose(th, ph) {
  const c = Math.cos(ph);
  _camPos.set(ORBIT_C.x + ORBIT_R * c * Math.sin(th), ORBIT_C.y + ORBIT_R * Math.sin(ph), ORBIT_C.z + ORBIT_R * c * Math.cos(th));
  _camLook.copy(ORBIT_C);
  return ORBIT_FOV;
}
function cameraPoseForScroll(scrollNow, buildP) {
  const stops = layout.stops;
  if (!stops.length || scrollNow <= layout.heroScroll) {
    const e = smoothstep(0, 1, buildP);
    return orbitPose(ORBIT_START.th + (ORBIT_STOPS[0].th - ORBIT_START.th) * e, ORBIT_START.ph + (ORBIT_STOPS[0].ph - ORBIT_START.ph) * e);
  }
  let i = stops.length - 1, j = i;
  for (let k = 0; k < stops.length - 1; k++) {
    if (scrollNow >= stops[k].s && scrollNow <= stops[k + 1].s) { i = k; j = k + 1; break; }
  }
  const t = i === j ? 0 : smoothstep(0, 1, (scrollNow - stops[i].s) / Math.max(1, stops[j].s - stops[i].s));
  const a = ORBIT_STOPS[i] || ORBIT_STOPS[ORBIT_STOPS.length - 1], b = ORBIT_STOPS[j] || a;
  return orbitPose(a.th + (b.th - a.th) * t, a.ph + (b.ph - a.ph) * t);
}

function smoothstep(min, max, value) {
  const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return x * x * (3 - 2 * x);
}

function easeOutBack(x) {
  const c1 = 1.45, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/* Hero discipline reaction: as the hero line moves from one discipline to the next, the camera drifts a
   little (closer for Interiors, higher for Master Planning, lower and turned for Landscape). It is eased and
   fades out as the build starts, so it only lives in the hero. setHeroDiscipline(i) is called from main.js. */
const DISCIPLINE_POSES = [
  { zoom: 1.00, yaw:  0.00, lift:  0.0 },   /* Architecture: the settled view */
  { zoom: 0.93, yaw:  0.05, lift: -0.3 },   /* Interiors: a little closer */
  { zoom: 1.04, yaw: -0.03, lift:  1.8 },   /* Master Planning: higher, the whole site */
  { zoom: 1.02, yaw: -0.09, lift: -0.6 }    /* Landscape: lower, turned toward the lawn */
];
const disciplineCur = { zoom: 1, yaw: 0, lift: 0 };
let disciplineIndex = 0;
function setHeroDiscipline(i) { disciplineIndex = i; }

function applyDisciplinePose(buildP) {
  const w = 1 - smoothstep(0.02, 0.14, buildP);
  const tgt = DISCIPLINE_POSES[disciplineIndex];
  const k = reduceMotionSun ? 0 : 0.035;
  disciplineCur.zoom += (1 + (tgt.zoom - 1) * w - disciplineCur.zoom) * k;
  disciplineCur.yaw  += (tgt.yaw * w - disciplineCur.yaw) * k;
  disciplineCur.lift += (tgt.lift * w - disciplineCur.lift) * k;
  _camPos.sub(_camLook).multiplyScalar(disciplineCur.zoom).applyAxisAngle(_UP, disciplineCur.yaw).add(_camLook);
  _camPos.y += disciplineCur.lift;
  applyPointerTilt();
}
const _UP = new THREE.Vector3(0, 1, 0);

function updateSceneChoreography(storyP, timeSec) {
  /* storyP is progress through the whole story (sun, progress bar, card layout). The villa itself is built
     during the first part of it: buildP runs 0..1 over the scroll up to the "whole villa" chapter. */
  const scrollNow = storyP * storyRange;
  const buildP = layout.heroScroll > 1 ? Math.max(0, Math.min(1, scrollNow / layout.heroScroll)) : storyP;
  const p = buildP;

  const draftFadeOut = 1 - smoothstep(0.75, 0.92, p);
  draftingLines.forEach((item) => {
    const drawProg = smoothstep(item.startP, item.endP, p);
    const count = Math.floor(drawProg * item.totalVertices);
    item.line.geometry.setDrawRange(0, count);
    item.line.material.opacity = 0.68 * draftFadeOut;
  });

  if (draftLogo) {
    const lf = 1 - smoothstep(0.05, 0.17, p);
    draftLogo.visible = lf > 0.003;
    draftLogo.material.opacity = lf;
    if (draftLogo.userData.t0 === undefined) draftLogo.userData.t0 = timeSec + 0.5; /* start just after the loader lifts */
    const intro = Math.max(0, Math.min(1, (timeSec - draftLogo.userData.t0) / 1.4)); /* draws in on load: grows from a point with a quick turn */
    const introE = 1 - Math.pow(1 - intro, 3);
    draftLogo.material.opacity = lf * introE;
    draftLogo.scale.setScalar((0.7 + 0.3 * lf) * (0.4 + 0.6 * introE));
    draftLogo.rotation.z = timeSec * 0.9 + p * 12; /* spins on the plan, faster as you scroll */
  }

  explodeFactor += ((isExplodeMode ? 1 : 0) - explodeFactor) * 0.08;
  const aoShow = explodeFactor < 0.02 && !isXrayMode;
  aoDecals.forEach((r) => { r.visible = aoShow; });

  animatedBlocks.forEach((b) => {
    const rawT = (p - b.startP) / (b.endP - b.startP);
    const clampedT = Math.max(0, Math.min(1, rawT));

    if (clampedT <= 0.001) {
      b.group.visible = false;
    } else {
      b.group.visible = true;
      const eased = easeOutBack(clampedT);
      const smoothT = smoothstep(0, 1, clampedT);

      b.group.position.x = b.basePos.x + b.startOffset.x * (1 - eased) + b.explodeVec.x * explodeFactor;
      b.group.position.y = b.basePos.y + b.startOffset.y * (1 - eased) + b.explodeVec.y * explodeFactor;
      b.group.position.z = b.basePos.z + b.startOffset.z * (1 - eased) + b.explodeVec.z * explodeFactor;

      if (b.scaleY) {
        b.group.scale.set(1, Math.max(0.01, smoothT), 1);
      } else {
        const s = 0.85 + 0.15 * smoothT;
        b.group.scale.set(s, s, s);
      }

      if (b.extra) b.extra.material.opacity = smoothT;
      if (b.mesh && !isXrayMode) {
        b.mesh.material.opacity = b.origOpacity * smoothT;
      }
    }
  });

  /* The airflow lines belong to the jaali chapter: they fade in and out around its scroll position
     (stops: whole villa, hold, then strategy-1 ... so the jaali chapter is stops[3]). */
  let airflowIntensity = 0;
  if (layout.stops.length > 4) {
    const jaali = layout.stops[3].s;
    const spacing = Math.max(1, layout.stops[4].s - layout.stops[3].s);
    airflowIntensity = smoothstep(0, 1, 1 - Math.min(1, Math.abs(scrollNow - jaali) / (0.9 * spacing)));
  }

  airflowRibbons.forEach((r) => {
    if (airflowIntensity <= 0.01) {
      r.group.visible = false;
    } else {
      r.group.visible = true;
      r.tubeMat.opacity = 0.56 * airflowIntensity;
    }
  });

  if (airflowParticles) {
    airflowParticles.mat.opacity = 0.88 * airflowIntensity;
    airflowParticles.points.visible = airflowIntensity > 0.01;

    if (airflowIntensity > 0.01) {
      const posAttr = airflowParticles.points.geometry.attributes.position;
      airflowParticles.data.forEach((pt, i) => {
        pt.t = (pt.t + pt.speed) % 1.0;
        const ribbon = airflowRibbons[pt.streamIdx];
        const worldPt = ribbon.curve.getPoint(pt.t);
        posAttr.setXYZ(i, worldPt.x, worldPt.y, worldPt.z);
      });
      posAttr.needsUpdate = true;
    }
  }

  updateSun(storyP, buildP);
  interiorLights.forEach((il) => { il.light.intensity = il.base * interiorBoost * smoothstep(0.66, 0.9, p); });

  interiorPointLight.intensity = smoothstep(0.55, 0.85, p) * 1.4;

  if (!isOrbitMode) {
    const baseFov = cameraPoseForScroll(scrollNow, buildP);
    applyDisciplinePose(buildP);
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
    const narrow = Math.min(3.0, Math.max(1, 2.0 / camera.aspect));
    camera.fov = (2 * Math.atan(Math.tan((baseFov * Math.PI) / 360) * narrow) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  } else {
    camera.position.x = orbitTarget.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
    camera.position.y = orbitTarget.y + spherical.radius * Math.cos(spherical.phi);
    camera.position.z = orbitTarget.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
    camera.lookAt(orbitTarget);
  }

  updateViewShift(storyP);
  updateScrollProgress(storyP);
}

/* Reading-progress line only.
   The active navigation item is deliberately NOT derived from scroll
   position: it changes only when the visitor clicks a nav item
   (see setActiveNav). The width below is an implementation value,
   never shown to the reader. */
function updateScrollProgress(p) {
  const bar = document.getElementById('scroll-progress');
  if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
}

/* ---------------------------------------------------------------
   Viewer controls: orbit, x-ray, explode, sun
   --------------------------------------------------------------- */
function toggleOrbitMode() {
  isOrbitMode = !isOrbitMode;
  const container = document.getElementById('webgl-container');
  const dot = document.getElementById('orbit-dot');
  const label = document.getElementById('orbit-label');
  const banner = document.getElementById('orbit-banner');

  if (isOrbitMode) {
    const offset = camera.position.clone().sub(orbitTarget);
    spherical.radius = Math.max(8, Math.min(38, offset.length()));
    spherical.theta = Math.atan2(offset.x, offset.z);
    spherical.phi = Math.acos(Math.max(-1, Math.min(1, offset.y / spherical.radius)));

    container.classList.add('orbit-active');
    dot.className = 'w-1.5 h-1.5 rounded-full bg-terracotta animate-ping';
    label.textContent = '3D ON';
    banner.classList.remove('hidden');
    banner.classList.add('flex');
  } else {
    container.classList.remove('orbit-active');
    dot.className = 'w-1.5 h-1.5 rounded-full bg-muted';
    label.textContent = '3D ORBIT';
    banner.classList.add('hidden');
    banner.classList.remove('flex');
  }
}

function toggleXrayMode() {
  isXrayMode = !isXrayMode;
  const dot = document.getElementById('xray-dot');
  dot.className = isXrayMode ? 'w-1.5 h-1.5 rounded-full bg-terracotta' : 'w-1.5 h-1.5 rounded-full bg-muted';

  allMeshes.forEach((m) => {
    if (isXrayMode) {
      m.material.transparent = true;
      m.material.opacity = 0.14;
      m.material.color.setHex(PALETTE.stone);
    } else {
      m.material.color.setHex(m.userData.origColor);
      m.material.opacity = m.userData.origOpacity;
      m.material.transparent = m.userData.origOpacity < 1.0;
    }
  });
}

function toggleExplodeMode() {
  isExplodeMode = !isExplodeMode;
  const dot = document.getElementById('explode-dot');
  dot.className = isExplodeMode ? 'w-1.5 h-1.5 rounded-full bg-terracotta' : 'w-1.5 h-1.5 rounded-full bg-muted';
}

/* The "Sun position" slider nudges the sun along its path, earlier or later than the scroll says. */
let sunOffset = 0;
function updateSolarAngle(val) {
  sunOffset = ((Number(val) - 50) / 100) * 0.6;
}

const SUN_DAWN = new THREE.Color(0xFFFFFF);   /* unused tint kept neutral (warm is always 0) */
const SUN_NOON = new THREE.Color(0xFFFFFF);
const SKY_DAWN = new THREE.Color(0xFFD7B8);
const SKY_NOON = new THREE.Color(0xF2F2F2);
const GROUND_DAWN = new THREE.Color(0xD9BFA8);
const GROUND_NOON = new THREE.Color(0xC4C4C4);
let sunOrbEl = null, skyWashEl = null, cloudsEl = null, backdropEl = null, lastSkyA = -1;

function mixRGB(a, b, k) {
  return Math.round(a + (b - a) * k);
}

/* Time of day: the sun follows the page scroll. Dawn and dusk stops were removed. A fixed time would ease in
   and out through timeBlend (0 = follow scroll, 1 = fixed), so nothing jumps. */
const TIME_STOPS = [
  { id: 'auto',  label: 'Follows scroll', t: null },
  { id: 'noon',  label: 'Noon',           t: 0.50 }
];
let timeIndex = 0, timeFixed = 0.5, timeBlend = 0, interiorBoost = 1;
const reduceMotionSun = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Seasons: a button cycles Summer (the original look) -> Autumn -> Winter -> Spring. Tree crowns, vines and the
   lawn change colour, winter crowns thin out, and the sun's height follows the season (high in summer, low in
   winter), so shadows lengthen and the light turns warm sooner. Everything eases, nothing jumps. */
const SEASONS = [
  { id: 'summer', label: 'Summer', leaf: 0xFFFFFF, dark: 0xB5C4A6, lawn: 0xFFFFFF, thin: 1.00, elev: 1.00 },
  { id: 'autumn', label: 'Autumn', leaf: 0xFFFFFF, dark: 0xC8A890, lawn: 0xC9B06A, thin: 0.92, elev: 0.75 },
  { id: 'winter', label: 'Winter', leaf: 0xA39384, dark: 0x857869, lawn: 0xC8CFC4, thin: 0.62, elev: 0.50 },
  { id: 'spring', label: 'Spring', leaf: 0xDFFFB4, dark: 0xB8DD90, lawn: 0xE8FFD0, thin: 0.90, elev: 0.85 }
];
let seasonIndex = 0;
const seasonCur = { elev: 1, thin: 1, leaf: new THREE.Color(SEASONS[0].leaf), dark: new THREE.Color(SEASONS[0].dark), lawn: new THREE.Color(SEASONS[0].lawn) };
const _seasonTgt = new THREE.Color();

function updateSeason(k) {
  const s = SEASONS[seasonIndex];
  seasonCur.elev += (s.elev - seasonCur.elev) * k;
  seasonCur.thin += (s.thin - seasonCur.thin) * k;
  seasonCur.leaf.lerp(_seasonTgt.setHex(s.leaf), k);
  seasonCur.dark.lerp(_seasonTgt.setHex(s.dark), k);
  seasonCur.lawn.lerp(_seasonTgt.setHex(s.lawn), k);
  /* leaves: green photo leaves in summer and spring, maple leaves in autumn and winter; tints ease between seasons */
  const showAutumn = s.id === 'autumn' || s.id === 'winter';
  if (leafMats) {
    ['green', 'autumn'].forEach((k) => { leafMats[k].light.color.copy(seasonCur.leaf); leafMats[k].dark.color.copy(seasonCur.dark); });
  }
  seasonBlooms.forEach((b) => { b.visible = s.id === 'summer' || s.id === 'spring'; });
  seasonFoliage.forEach((f) => {
    f.mesh.scale.setScalar(seasonCur.thin);
    f.mesh.children.forEach((m) => { m.visible = (m.userData.kind === 'autumn') === showAutumn; });
  });
  if (seasonLawn) {
    seasonLawn.userData.origColor = seasonCur.lawn.getHex();
    if (!isXrayMode) seasonLawn.material.color.copy(seasonCur.lawn);
  }
}

/* Day-to-night: the villa is built in daylight and finished at night. `night` runs 0 -> 1 over the last part of the
   build (buildP); the sun crosses the sky over the first 80% and the cool moonlit scene takes over after it. */
const MOON_COLOR = new THREE.Color(0xC4D2EE);
const NIGHT_SKY = new THREE.Color(0x8190B0);
const NIGHT_GROUND = new THREE.Color(0x58627C);
const NIGHT_BG = [98, 114, 142];                   /* hero backdrop at full night: a soft dusky blue, not black */
const DAY_BG = [255, 255, 255];
const DAY_INK = [49, 12, 27];                       /* hero text: burgundy by day, white at night */
const NIGHT_INK = [255, 255, 255];
let heroStageEl = null, lastNight = -1;

function updateSun(p, buildP) {
  updateSeason(0.05);
  const bp = buildP === undefined ? p : buildP;
  const night = smoothstep(0.62, 0.95, bp);
  const goal =TIME_STOPS[timeIndex].t === null ? 0 : 1;
  timeBlend += (goal - timeBlend) * 0.06;
  if (Math.abs(goal - timeBlend) < 0.002) timeBlend = goal;
  const dayT = Math.min(1, bp / 0.8);
  const base = dayT + (timeFixed - dayT) * timeBlend;
  const t = Math.max(0, Math.min(1, base + sunOffset));
  const a = 0.10 + t * (Math.PI - 0.20);           /* just above the horizon at both ends */
  const eDay = Math.sin(a) * seasonCur.elev;       /* 0 at the horizon, 1 at a summer noon; lower in winter */
  const e = eDay + (0.55 - eDay) * night;          /* at night the key light is the moon, held high */
  const warm = 0;                                  /* neutral daylight throughout: matches the plain white hero */
  const R = 40;

  dirLight.position.set(Math.cos(a) * R, e * R + 2, 0.3 * R * e + 4);
  dirLight.color.copy(SUN_NOON).lerp(SUN_DAWN, warm).lerp(MOON_COLOR, night);
  dirLight.intensity = 0.58 - 0.22 * night;
  ambientLight.color.copy(SKY_NOON).lerp(SKY_DAWN, warm).lerp(NIGHT_SKY, night);
  ambientLight.groundColor.copy(GROUND_NOON).lerp(GROUND_DAWN, warm).lerp(NIGHT_GROUND, night);
  ambientLight.intensity = 0.52 - 0.04 * night;
  interiorBoost = 1 + 1.0 * night;                 /* rooms glow brighter as the daylight drops */

  /* Hero backdrop and its text follow the same day-to-night blend */
  if (Math.abs(night - lastNight) > 0.004) {
    lastNight = night;
    const inkK = smoothstep(0.3, 0.6, night);
    if (!heroStageEl) heroStageEl = document.querySelector('.du-hero-stage');
    if (heroStageEl) {
      heroStageEl.style.backgroundColor = 'rgb(' + mixRGB(DAY_BG[0], NIGHT_BG[0], night) + ',' + mixRGB(DAY_BG[1], NIGHT_BG[1], night) + ',' + mixRGB(DAY_BG[2], NIGHT_BG[2], night) + ')';
      heroStageEl.style.setProperty('--hero-bg', heroStageEl.style.backgroundColor);
      heroStageEl.style.setProperty('--hero-ink', 'rgb(' + mixRGB(DAY_INK[0], NIGHT_INK[0], inkK) + ',' + mixRGB(DAY_INK[1], NIGHT_INK[1], inkK) + ',' + mixRGB(DAY_INK[2], NIGHT_INK[2], inkK) + ')');
    }
  }

  /* Sun orb and sky wash sit behind the canvas: the orb crosses the sky from the east (right) to the west (left) */
  if (!sunOrbEl) sunOrbEl = document.getElementById('sun-orb');
  if (!skyWashEl) skyWashEl = document.getElementById('sky-wash');
  if (sunOrbEl) {
    const x = (0.86 - 0.72 * t) * window.innerWidth;
    const y = (0.34 - 0.24 * seasonCur.elev * Math.sin(Math.PI * t)) * window.innerHeight;
    sunOrbEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    sunOrbEl.style.setProperty('--sun-core', 'rgba(' + mixRGB(255, 255, warm) + ',' + mixRGB(248, 214, warm) + ',' + mixRGB(226, 150, warm) + ',0.95)');
    sunOrbEl.style.setProperty('--sun-halo', 'rgba(255,' + mixRGB(226, 150, warm) + ',' + mixRGB(160, 90, warm) + ',' + (0.45 + 0.2 * warm).toFixed(2) + ')');
  }
  if (skyWashEl) skyWashEl.style.setProperty('--wash', (0.30 * warm).toFixed(3));
  /* clouds turn warm at dawn and dusk; the sky is bluer at midday and paler near the horizon light */
  if (!cloudsEl) cloudsEl = document.getElementById('sky-clouds');
  if (!backdropEl) backdropEl = document.querySelector('.paper-backdrop');
  if (cloudsEl) cloudsEl.style.setProperty('--cloud-rgb', mixRGB(255, 255, warm) + ' ' + mixRGB(255, 208, warm) + ' ' + mixRGB(255, 170, warm));
  const skyA = 0.30 + 0.32 * (1 - warm);
  if (backdropEl && Math.abs(skyA - lastSkyA) > 0.008) { lastSkyA = skyA; backdropEl.style.setProperty('--sky-a', skyA.toFixed(3)); }
}

function setupOrbitListeners(domEl) {
  domEl.addEventListener('mousedown', (e) => {
    if (!isOrbitMode) return;
    isDragging = true;
    prevMouse.x = e.clientX; prevMouse.y = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isOrbitMode || !isDragging) return;
    const dx = e.clientX - prevMouse.x;
    const dy = e.clientY - prevMouse.y;
    prevMouse.x = e.clientX; prevMouse.y = e.clientY;
    spherical.theta -= dx * 0.007;
    spherical.phi = Math.max(0.2, Math.min(Math.PI / 2 - 0.04, spherical.phi - dy * 0.007));
  });

  window.addEventListener('mouseup', () => { isDragging = false; });

  domEl.addEventListener('wheel', (e) => {
    if (!isOrbitMode) return;
    e.preventDefault();
    spherical.radius = Math.max(8, Math.min(36, spherical.radius + e.deltaY * 0.015));
  }, { passive: false });

  domEl.addEventListener('touchstart', (e) => {
    if (!isOrbitMode || e.touches.length !== 1) return;
    isDragging = true;
    prevMouse.x = e.touches[0].clientX; prevMouse.y = e.touches[0].clientY;
  }, { passive: true });

  domEl.addEventListener('touchmove', (e) => {
    if (!isOrbitMode || !isDragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - prevMouse.x;
    const dy = e.touches[0].clientY - prevMouse.y;
    prevMouse.x = e.touches[0].clientX; prevMouse.y = e.touches[0].clientY;
    spherical.theta -= dx * 0.007;
    spherical.phi = Math.max(0.2, Math.min(Math.PI / 2 - 0.04, spherical.phi - dy * 0.007));
  }, { passive: true });

  domEl.addEventListener('touchend', () => { isDragging = false; });
}

/* The villa experience runs from the top of the page to the bottom of the
   last chapter. Anything below that (the About section) is ordinary page
   content, so the build reaches its final state before it comes into view
   and simply stays there. */
let storyRange = 1;

function measureStoryRange() {
  measureStageBands();
  const lastStage = document.getElementById('story-tail') || document.getElementById('strategy-5');
  if (!lastStage) {
    storyRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return;
  }
  const storyBottom = lastStage.getBoundingClientRect().bottom + window.scrollY;
  storyRange = Math.max(1, storyBottom - window.innerHeight);
  /* The last chapter's camera stop must be reachable before the story ends. */
  if (layout.stops.length) storyRange = Math.max(storyRange, layout.stops[layout.stops.length - 1].s);
}

/* ---------------------------------------------------------------
   Villa handoff

   The villa layers are position:fixed, so they keep painting over the
   full viewport no matter how far the page has scrolled. Once the last
   chapter is done and About rises, those layers are faded out and then
   taken out of the paint and render loop entirely, so About sits on the
   plain page background rather than on top of a live 3D scene.

   This is driven straight from scroll position rather than from a timed
   animation, so it reverses exactly, needs no pinning, and still works
   if the GSAP CDN fails or reduced motion is requested.
   --------------------------------------------------------------- */
const STAGE_IDS = ['stage-1', 'stage-2', 'strategy-1', 'strategy-2', 'strategy-3', 'strategy-4', 'strategy-5'];
const STAGE_CARD_SIDE = [1, -1, 1, -1, 1, -1, 1];          /* +1 card on the left, -1 card on the right */
let stageBands = [];
let layout = { heroScroll: 1, stops: [] };   /* scroll positions (px) for the build end and each camera stop */
let viewShiftX = 0, viewShiftY = 0;

/* How much scrolling it takes to build the villa, in screens (1.4 is about three to four flicks of a mouse wheel or trackpad).
   Make it smaller for a faster build, larger for a slower one. */
const BUILD_SCREENS = 1.4;

function measureStageBands() {
  stageBands = STAGE_IDS.map((id, i) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, side: STAGE_CARD_SIDE[i] };
  }).filter(Boolean);

  /* Scroll position (px) at which each chapter's card sits in the middle of the viewport. The villa is fully
     built when the "whole villa" chapter reaches the middle; each strategy then has its own camera stop. */
  const vh = window.innerHeight;
  const centreScroll = (id) => {
    const el = document.getElementById(id);
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    return (r.top + r.bottom) / 2 + window.scrollY - vh / 2;
  };
  const hero = centreScroll('stage-2');
  const strat = ['strategy-1', 'strategy-2', 'strategy-3', 'strategy-4', 'strategy-5'].map(centreScroll);
  if (hero === undefined || strat.some((v) => v === undefined)) {
    layout = { heroScroll: 1, stops: [] };
    return;
  }
  const holdEnd = hero + 0.3 * (strat[0] - hero);       /* stay on the hero view for a moment before moving on */
  /* The villa assembles in the first few scrolls (about 3 wheel notches, 38% of a screen), not over the whole
     lead-in to the "whole villa" chapter, so the building is complete almost at once. The camera then holds the
     whole-villa view through that chapter until the first strategy begins. */
  const buildScroll = Math.max(1, Math.min(hero, BUILD_SCREENS * vh));
  layout = {
    heroScroll: buildScroll,
    stops: [{ s: buildScroll, cam: HERO_CAMERA }, { s: holdEnd, cam: HERO_CAMERA }]
      .concat(strat.map((sc, i) => ({ s: sc, cam: STRATEGY_CAMERAS[i] })))
  };
}

/* Which side the current card is on, blended smoothly across the boundary between two chapters. */
function currentCardSide() {
  if (!stageBands.length) return 0;
  const y = window.scrollY + window.innerHeight * 0.5;
  const f = window.innerHeight * 0.3;
  if (y <= stageBands[0].top) return stageBands[0].side;
  for (let i = 0; i < stageBands.length; i++) {
    const b = stageBands[i];
    if (y < b.top || y > b.bottom) continue;
    const prev = i > 0 ? stageBands[i - 1].side : b.side;
    const next = i < stageBands.length - 1 ? stageBands[i + 1].side : b.side;
    let side = prev + (b.side - prev) * smoothstep(0, f, y - b.top);
    side = next + (side - next) * smoothstep(0, f, b.bottom - y);
    return side;
  }
  return stageBands[stageBands.length - 1].side;
}

function updateViewShift(p) {
  const w = window.innerWidth, h = window.innerHeight;
  let tx = 0, ty = 0;                                /* tx: villa moves right (+); ty: villa moves up (+), as fractions */
  if (!isOrbitMode) {
    if (w >= 1024) tx = 0.22 * currentCardSide();
    else ty = w < 768 ? -0.1 : 0.02; /* heading sits above the villa on mobile and tablet */
  }
  viewShiftX += (tx - viewShiftX) * 0.1;
  viewShiftY += (ty - viewShiftY) * 0.1;
  if (Math.abs(viewShiftX) < 0.0005 && Math.abs(viewShiftY) < 0.0005) {
    camera.clearViewOffset();
  } else {
    camera.setViewOffset(w, h, -viewShiftX * w, viewShiftY * h, w, h);
  }
  camera.updateProjectionMatrix();
}

let villaLayers = [];
let villaRendering = true;

function cacheVillaLayers() {
  villaLayers = [
    document.getElementById('webgl-container'),
    document.querySelector('.vignette-overlay'),
    /* The sunlight slider only drives the villa, so it leaves with it. */
    document.getElementById('sun-widget'),
    document.getElementById('sky-wash'),
    document.getElementById('sky-clouds'),
    document.getElementById('sun-orb')
  ].filter(Boolean);
}

function updateVillaHandoff() {
  const about = document.getElementById('about');
  const canvas = document.getElementById('webgl-container');
  if (!about || !villaLayers.length) return;

  const viewportH = window.innerHeight;
  const aboutTop = about.getBoundingClientRect().top;

  /* 0 while About is still below the fold, 1 once it has risen through
     the lower half of the viewport. */
  const travelled = (viewportH - aboutTop) / (viewportH * 0.8);
  const raw = Math.max(0, Math.min(1, travelled));
  const handoff = raw * raw * (3 - 2 * raw);          /* ease in and out instead of a straight fade */
  const opacity = 1 - handoff;

  villaLayers.forEach((el) => { el.style.opacity = String(opacity); });

  /* Closing move: as About slides up over it, the villa drifts up and eases away,
     so it feels like the sheet is lifting the house out of frame, not a plain cross-fade.
     Transform only, and reversed exactly on scroll up. */
  if (canvas && !isOrbitMode) {
    canvas.style.transform = handoff > 0.001
      ? 'translate3d(0,' + (-handoff * 7).toFixed(2) + 'vh,0)'
      : '';
  }

  const hidden = opacity <= 0.01;
  if (canvas) canvas.style.visibility = hidden ? 'hidden' : '';
  villaRendering = !hidden;
}

function onWindowScroll() {
  targetScroll = Math.max(0, Math.min(1, window.scrollY / storyRange));
  updateVillaHandoff();
}

function onWindowResize() {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  measureStoryRange();
  onWindowScroll();
}

function animate(timestamp) {
  requestAnimationFrame(animate);
  const timeSec = (timestamp || 0) * 0.001;
  smoothScroll += (targetScroll - smoothScroll) * 0.075;
  /* Choreography keeps running so the scene is already in the right
     state the moment it is shown again on the way back up. */
  updateSceneChoreography(smoothScroll, timeSec);
  if (villaRendering) renderer.render(scene, camera);
}

/* ==========================================================================
   Hero-only overrides (Design Unbound homepage)
   The functions below replace the originals above (a later function declaration wins), so the villa is driven
   by scroll through #duHero alone, always shown from the whole-villa orbit camera, and rendered only while the
   hero is on screen. There are no chapter stops, no sun slider and no HUD.
   ========================================================================== */
function measureStoryRange() {
  const hero = document.getElementById('duHero');
  layout = { heroScroll: 1, stops: [] };
  stageBands = [];
  storyRange = Math.max(1, (hero ? hero.offsetHeight : 0) - window.innerHeight);
}

function onWindowScroll() {
  const hero = document.getElementById('duHero');
  if (!hero) return;
  const r = hero.getBoundingClientRect();
  targetScroll = isOrbitMode ? 1 : Math.max(0, Math.min(1, -r.top / storyRange));   /* exploring: the villa is shown fully built */
  villaRendering = r.bottom > 0 && r.top < window.innerHeight;
}

function updateVillaHandoff() { onWindowScroll(); }
function currentCardSide() { return 1.3; }       /* on wide screens the villa sits to the right of the headline */
function cacheVillaLayers() {}


/* Mouse tilt: the villa turns a little (left/right) and tips a little (up/down) with the pointer.
   The camera swings round the villa on a short, eased arc; it is off for touch and for reduced motion. */
const pointerTilt = { tx: 0, ty: 0, x: 0, y: 0 };
const TILT_YAW = 0.34, TILT_PITCH = 0.16;
(function () {
  if (reduceMotionSun || !window.matchMedia('(pointer: fine)').matches) return;
  window.addEventListener('pointermove', (e) => {
    pointerTilt.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointerTilt.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointerTilt.tx = 0; pointerTilt.ty = 0; });
})();
const _tiltAxis = new THREE.Vector3();
function applyPointerTilt() {
  pointerTilt.x += (pointerTilt.tx - pointerTilt.x) * 0.06;
  pointerTilt.y += (pointerTilt.ty - pointerTilt.y) * 0.06;
  if (Math.abs(pointerTilt.x) < 0.0005 && Math.abs(pointerTilt.y) < 0.0005) return;
  _camPos.sub(_camLook);
  _camPos.applyAxisAngle(_UP, -pointerTilt.x * TILT_YAW);
  _tiltAxis.crossVectors(_UP, _camPos).normalize();
  _camPos.applyAxisAngle(_tiltAxis, pointerTilt.y * TILT_PITCH);
  _camPos.add(_camLook);
}


/* "Explore in 3D": the villa finishes building, the headline steps aside and the visitor can drag to rotate and scroll to zoom. */
function toggleOrbitMode() {
  isOrbitMode = !isOrbitMode;
  const container = document.getElementById('webgl-container');
  const hero = document.getElementById('duHero');
  if (isOrbitMode) {
    targetScroll = 1;
    const offset = camera.position.clone().sub(orbitTarget);
    spherical.radius = Math.max(14, Math.min(34, offset.length()));
    spherical.theta = Math.atan2(offset.x, offset.z);
    spherical.phi = Math.max(0.5, Math.min(1.3, Math.acos(Math.max(-1, Math.min(1, offset.y / offset.length())))));
  } else {
    onWindowScroll();
  }
  container.classList.toggle('orbit-active', isOrbitMode);
  if (hero) hero.classList.toggle('is-orbit', isOrbitMode);
  document.documentElement.classList.toggle('is-orbit', isOrbitMode);
  return isOrbitMode;
}
