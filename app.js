import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const $ = s => document.querySelector(s), body = document.body;
const V3 = (x, y, z) => new THREE.Vector3(x, z, -y);            // model metres (x, y, height) -> scene
const lerp = (a, b, k) => a + (b - a) * k, ease = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tall = () => innerHeight > innerWidth, small = () => innerWidth <= 760 || innerHeight <= 520 || innerWidth <= 1024 && tall();

/* ---------- content ---------- */
const FL = { B: -1.92, G: 1.30, T: 4.52, R: 14.18 };
const TXT = {
  X: ['عرض المبنى'],
  L: ['طبقات المبنى'],
  B: ['القبو', 'مساحة الضيافة الرئيسية: مجلس كبير يطل على الحديقة ومعه مطبخ مفتوح، وبجانبه جناح للسكن أو للضيوف.'],
  G: ['الدور الأرضي', 'مدخل في المنتصف وعلى جانبيه جناحان، وسلم داخلي ينزل إلى المجلس.'],
  T: ['الدور المتكرر', 'الأول والثاني والثالث بنفس التوزيع: شقتان متقابلتان في كل دور.'],
  R: ['السطح', 'وحدتان سكنيتان متقابلتان، وأمامهما سطح مفتوح للجلوس والطعام والشواء.'],
};
const LAYERS = [['B', 'B', 0, 'القبو'], ['G', 'G', 0, 'الدور الأرضي'], ['T1', 'T', 0, 'الدور الأول'], ['T2', 'T', 3.22, 'الدور الثاني'], ['T3', 'T', 6.44, 'الدور الثالث'], ['R', 'R', 0, 'السطح']];
const OUT = new Set(['تراس', 'بلكونة']);

/* ---------- renderer ---------- */
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0, 0); renderer.localClippingEnabled = true;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = pow( clamp( AgXToneMapping( color ), 0., 1. ), vec3( 1. / 2.2 ) );
  c = mix( c, c * c * ( 3. - 2. * c ), .42 );
  c = mix( vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), c, 1.14 );
  return pow( clamp( c, 0., 1. ), vec3( 2.2 ) );
}`);
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 400);
const ctl = new OrbitControls(camera, canvas);
Object.assign(ctl, { enableDamping: true, dampingFactor: .075, rotateSpeed: .62, zoomSpeed: .9, panSpeed: .8, autoRotateSpeed: .9, zoomToCursor: true, screenSpacePanning: false });
let dirty = 3; const touch = () => { dirty = 3 };
ctl.addEventListener('change', touch);

/* ---------- materials: colours of the approved renders ---------- */
const manager = new THREE.LoadingManager(), tl = new THREE.TextureLoader(manager), cache = {};
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function tex(n, w, h, rot = 0) {
  const k = [n, w, h, rot].join(); if (cache[k]) return cache[k];
  const t = tl.load(`${n}.webp`, touch); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso;
  t.repeat.set(1 / w, 1 / h); t.offset.y = -1 / h; t.rotation = rot; return cache[k] = t;
}
const P90 = Math.PI / 2;
const MAT = {   // colour, texture, tile size in metres
  wall: [0xf0ece5], cap: [0xfcfbf9], grc: [0xf6f5f1], grcF: [0xe8e2d6], charcoal: [0x3e3f42], concrete: [0xb2b0ab, 'plaster', 4, 4], soil: [0x463224],
  stoneM1: [0xe6e0d3, 'stone', 4.8, 2.4], stoneM2: [0xccc8c0, 'stone', 4.8, 2.4], stoneF: [0xd4c09f, 'stone', 4.8, 2.4], granite: [0x706d69, 'stone', 4.8, 2.4], graniteT: [0x504d49, 'stone', 4.8, 2.4], graniteF: [0x4a4744],
  paintF: [0xe9e0d1], porcelain: [0xe4ded3, 'tile', 3.2, 3.2], bathtile: [0xd0cec9, 'tile', 1.8, 2.4], kitchentile: [0xd9d5cd, 'tile', 2.4, 2.4], paver: [0xbfb9ad, 'tile', 2.4, 2.4], terrace: [0xd2cabc, 'tile', 2.4, 2.4],
  pave: [0x9c968a, 'tile', 1.6, 1.6], oakfloor: [0xdcbd96, 'plank', 3, 2.56], oakfloor90: [0xdcbd96, 'plank', 3, 2.56, P90], deck: [0xa88260, 'plank', 4.8, 2.24], deckx: [0xa07650, 'plank', 4.8, 2.24], epoxy: [0x969899, 'plaster', 6, 6],
  grass: [0x7f9f56, 'grass', 2.2, 2.2], gravel: [0xb6ae9e, 'grass', 1.2, 1.2], asphalt: [0x3a3b3d, 'plaster', 3, 3], kerb: [0xa09d96], ground: [0x6a655a], linewhite: [0xecead4],
};
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 30);       // horizontal cut that opens the building
const warm = [];      // lit panels behind the windows: only while the building is closed
const FADE = new Set(['asphalt', 'ground', 'pave', 'kerb']);
const envOf = (low, high, floor) => {      // soft sky for the reflections in the glass
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 10, a = h > 0 ? new THREE.Color(...low).lerp(new THREE.Color(...high), Math.min(1, h * 1.8)) : new THREE.Color(...floor); c.push(a.r, a.g, a.b) }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
  const r = new THREE.PMREMGenerator(renderer), e = r.fromScene(s, .01).texture; r.dispose(); return e;
};
const envDusk = envOf([1.15, .82, .62], [.16, .3, .62], [.2, .17, .15]), envDay = envOf([.95, 1.05, 1.15], [.3, .5, .95], [.4, .38, .35]);
const GAIN = { X: 2 ** 1.12, XD: 2 ** .5, N: 2 ** 1.7, day: 2 ** .42 };      // X, XD = outside evening / day; BN, GN... = floors in the evening
function material(name, mod, lm, meta) {
  const ext = mod[0] === 'X', dusk = mod === 'X', gain = GAIN[mod] ?? (mod[1] === 'N' ? GAIN.N : GAIN.day), envMap = mod === 'XD' ? envDay : envDusk, o = { side: THREE.DoubleSide, clippingPlanes: ext ? [cut] : null }, kind = name.slice(0, 2), key = name.slice(2).replace(/\.\d+$/, '');
  let m;
  if (key === 'cap' && !ext) Object.assign(o, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  else if (ext) Object.assign(o, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 });      // same small shift for the whole shell, so it wins over the floors inside
  if (kind === 'A_') {
    const [c, t, w, h, r] = MAT[key] || MAT.wall;
    m = new THREE.MeshBasicMaterial({ ...o, map: t ? tex(t, w, h, r) : null, lightMap: lm, lightMapIntensity: Math.PI * meta.lmScale }); m.color.set(c).multiplyScalar(gain);
    if (ext && FADE.has(key)) {
      m.transparent = true; m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <opaque_fragment>', 'diffuseColor.a*=1.-smoothstep(17.,31.,length(vW.xz-vec2(6.2,5.5)));\n#include <opaque_fragment>');
      }; m.customProgramCacheKey = () => 'fade';
    }
  } else if (kind === 'V_') { m = new THREE.MeshBasicMaterial({ ...o, vertexColors: true, map: key === 'wood' ? tex('grain', 1.6, 1.6) : null }); m.color.setScalar(meta.vScale * gain); if (key === 'room') warm.push(m) }
  else if (key === 'sheer') m = new THREE.MeshBasicMaterial({ ...o, color: mod[1] === 'N' ? 0xc8ab88 : 0xfaf6ee, transparent: true, opacity: .42, depthWrite: false });
  else if (key === 'frost') m = new THREE.MeshBasicMaterial({ ...o, color: dusk ? 0xd8a878 : ext ? 0xb9c4c8 : mod[1] === 'N' ? 0xc9a884 : 0xe4eaea, transparent: true, opacity: ext ? .93 : .7, depthWrite: ext });
  else m = new THREE.MeshStandardMaterial({ ...o, color: key === 'spandrel' ? 0x182026 : 0xcfdcdf, emissive: key === 'spandrel' ? (dusk ? 0x1c232d : 0x1b2532) : 0, roughness: .06, metalness: 0, envMap, envMapIntensity: ext ? .55 : .5, transparent: key !== 'spandrel', opacity: ext ? .1 : .16, depthWrite: false });
  return m;
}

/* ---------- loading ---------- */
const draco = new DRACOLoader(); draco.setDecoderPath('./');
const gl = new GLTFLoader(); gl.setDRACOLoader(draco);
const mods = {}, progress = {};
function load(mod) {
  return mods[mod] ??= (async () => {
    const lmp = new Promise((ok, no) => tl.load(`lm_${mod}.webp`, ok, undefined, no));
    const [g, lm, meta] = await Promise.all([gl.loadAsync(`${mod}.glb`, e => { progress[mod] = e.total ? e.loaded / e.total : .5; showLoad() }), lmp, fetch(`${mod}.json`).then(r => r.json())]);
    lm.flipY = false; lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace; lm.anisotropy = 4;
    const ground = [];
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const n = o.material.name; o.material = material(n, mod, lm, meta);
      if (o.material.isMeshStandardMaterial) o.geometry.computeVertexNormals();
      if (o.material.transparent) o.renderOrder = FADE.has(n.slice(2).replace(/\.\d+$/, '')) ? -1 : 2;
      if (o.renderOrder === -1) ground.push(o);
      o.matrixAutoUpdate = false; o.updateMatrix();
    });
    for (const o of ground) {      // the street fades out, but still hides what is below ground
      const d = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, clippingPlanes: [cut], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }));
      d.renderOrder = -5; d.position.copy(o.position); d.quaternion.copy(o.quaternion); d.scale.copy(o.scale); o.parent.add(d);
    }
    progress[mod] = 1; showLoad(); return g.scene;
  })().catch(e => { delete mods[mod]; throw e });
}
/* day and evening: every model exists twice, the second one is fetched only when asked for */
let night = null;        // null = opening look: evening outside, daylight inside. After the first press the choice holds everywhere
const nOut = () => night ?? true, nIn = () => night ?? false;
const fileOf = (m, n) => m === 'X' ? n ? 'X' : 'XD' : n ? m + 'N' : m;
const layers = {};       // key -> { g, mod, z, v: { file: scene } }
let ext = null;
async function layerSet(n) { await Promise.all(['B', 'G', 'T', 'R'].map(m => load(fileOf(m, n)))); for (const [k] of LAYERS) await ensure(k, n) }
async function ensure(k, n = nIn()) {
  const [, mod, z, name] = LAYERS.find(q => q[0] === k), f = fileOf(mod, n), src = await load(f);
  if (!layers[k]) { const g = new THREE.Group(); g.visible = false; scene.add(g); layers[k] = { g, mod, z, name, off: 0, v: {} }; g.position.y = z }
  const L = layers[k]; if (!L.v[f]) { L.v[f] = k === 'T2' || k === 'T3' ? src.clone() : src; L.v[f].visible = f === fileOf(mod, nIn()); L.g.add(L.v[f]) }
  return L;
}
async function outside(n = nOut()) {
  const f = fileOf('X', n), s = await load(f); if (!ext) { ext = new THREE.Group(); ext.v = {}; scene.add(ext) }
  if (!ext.v[f]) { ext.v[f] = s; s.visible = f === fileOf('X', nOut()); ext.add(s) }
}
function paint() {
  for (const L of Object.values(layers)) for (const f in L.v) L.v[f].visible = f === fileOf(L.mod, nIn());
  if (ext) for (const f in ext.v) ext.v[f].visible = f === fileOf('X', nOut());
  const n = state.mode === 'ext' ? nOut() : nIn(), b = $('#t-light'), s = n ? 'عرض النهار' : 'عرض الليل';
  body.classList.toggle('night', n); b.title = s; b.setAttribute('aria-label', s); touch();
}
let going = 0, lightJob = null; const nap = ms => new Promise(r => setTimeout(r, ms));
function light() {
  return lightJob ??= (async () => {
    while (going || anim) await nap(50);
    const n = !(state.mode === 'ext' ? nOut() : nIn()), t = setTimeout(() => wait(true), 200);
    try {
      if (state.mode === 'ext') await outside(n); else if (state.mode === 'layers') await layerSet(n); else for (const k of state.f === 'T' ? ['T1'] : state.f === 'G' ? ['G', 'B'] : [state.f]) await ensure(k, n);
      clearTimeout(t); wait(false); canvas.style.opacity = 0; await nap(260); night = n; paint(); await nap(60); canvas.style.opacity = 1;
    } catch { tip('تعذّر تغيير الإضاءة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.', 6000) } finally { clearTimeout(t); wait(false); canvas.style.opacity = 1; lightJob = null }
  })();
}
const setOff = (L, v) => { L.off = v; L.g.position.y = L.z + v };
// soft shadow under a single floor
const blob = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d'); x.filter = 'blur(11px)'; x.fillStyle = '#4a3a2c'; x.fillRect(28, 28, 72, 104);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(27, 33.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .5, depthWrite: false, toneMapped: false }));
  m.rotation.x = -P90; m.renderOrder = -2; m.visible = false; scene.add(m); return m;
})();

/* ---------- camera moves ---------- */
let anim = null;
function run(ms, fn) {
  anim?.stop(); if (calm) ms = Math.min(ms, 1);
  return new Promise(res => { const t0 = performance.now(); let dead = false; anim = { step(t) { const k = Math.min(1, (t - t0) / ms); fn(k); touch(); if (k >= 1 && !dead) { dead = true; anim = null; res(true) } }, stop() { if (!dead) { dead = true; anim = null; res(false) } } } });
}
const sph = new THREE.Spherical(), tv = new THREE.Vector3();
const cam = () => { sph.setFromVector3(tv.copy(camera.position).sub(ctl.target)); return { t: ctl.target.clone(), az: sph.theta, pol: sph.phi, d: sph.radius } };
function place(c) { ctl.target.copy(c.t); camera.position.copy(c.t).add(tv.setFromSphericalCoords(c.d, c.pol, c.az)); camera.lookAt(c.t) }
function mover(to) {
  const a = cam(); let da = (to.az - a.az) % (2 * Math.PI); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  return k => place({ t: a.t.clone().lerp(to.t, k), az: a.az + da * k, pol: lerp(a.pol, to.pol, k), d: Math.exp(lerp(Math.log(a.d), Math.log(to.d), k)) });
}
const insets = () => small() ? { r: 0, l: 0, t: tall() ? 122 : 64, b: tall() && state.mode === 'floor' ? 120 : 70 } : { r: $('#menu').offsetWidth + 44, l: state.mode === 'floor' ? $('#info').offsetWidth + 44 : 20, t: 14, b: 14 };
const inset = { r: 0, l: 0, t: 0, b: 0 };
function applyInset() { const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, (inset.r - inset.l) / 2, (inset.b - inset.t) / 2, w, h) }
/** distance at which a box fills the free part of the screen, seen from az / pol */
function fit(box, az, pol, pad = 1.05) {
  const I = insets(), w = innerWidth, h = innerHeight, tb = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), kv = tb * (h - I.t - I.b) / h, kh = tb * (w - I.l - I.r) / h;
  const d = new THREE.Vector3().setFromSphericalCoords(1, pol, az), r = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), u = d.clone().cross(r), c = box.getCenter(new THREE.Vector3());
  const P = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) P.push(new THREE.Vector3(x, y, z).sub(c));
  let D = 30, s = new THREE.Vector3();
  for (let i = 0; i < 30; i++) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of P) { const q = p.clone().sub(s), z = D - q.dot(d), x = q.dot(r) / z, y = q.dot(u) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    s.addScaledVector(r, (x0 + x1) / 2 * D).addScaledVector(u, (y0 + y1) / 2 * D); D *= .4 + .6 * pad * Math.max((x1 - x0) / 2 / kh, (y1 - y0) / 2 / kv);
  }
  return { t: c.add(s), az, pol, d: D };
}
const B3 = (x0, x1, y0, y1, z0, z1) => new THREE.Box3().setFromPoints([V3(x0, y0, z0), V3(x1, y1, z1)]);
const rad = THREE.MathUtils.degToRad;
const gap = () => innerWidth < innerHeight ? 4.8 : 3.6;
function home(mode, f) {
  if (mode === 'ext') return fit(B3(-3.9, 16.4, -17.4, 7, 0, 19.5), rad(-28), rad(83), .98);
  if (mode === 'layers') return fit(B3(-1.6, 14, -16, 6.8, -2, FL.R + 2 + 5 * gap()), rad(-34), rad(62), 1.07);
  const b = { B: [-3.9, 16.3, -17.5, 11.9, -2.2, .2], G: [-3.9, 16.3, -17.5, 11.9, -1, 3.1], T: [-1.5, 13.9, -15.9, 6.8, 4.2, 6.3], R: [-1.5, 13.9, -15.9, 6.8, 13.9, 16] }[f];
  const up = tall(), a = up ? 12 : 30; return fit(B3(...b), rad(f === 'R' ? -a : 180 - a), rad(up ? 30 : 38), up ? 1.02 : small() ? 1.02 : .93);
}

/* ---------- scene changes ---------- */
const state = { mode: 'ext', f: null, room: null };
let turn = 0;
const wait = k => { $('#busy').hidden = !k };
function limits() {
  const e = state.mode === 'ext'; ctl.minDistance = e ? 9 : state.mode === 'layers' ? 18 : 3.2; ctl.maxDistance = e ? 95 : state.mode === 'layers' ? 170 : 85; ctl.maxPolarAngle = rad(e ? 88.5 : 82); ctl.minPolarAngle = 0;
}
async function go(to) {
  const me = ++turn, mode = to === 'X' ? 'ext' : to === 'L' ? 'layers' : 'floor', f = mode === 'floor' ? to : null, from = state.mode;
  if (mode === from && f === state.f) return reset();
  if (lightJob) await lightJob;
  going++;
  try {
    const t = setTimeout(() => wait(true), 250);
    try { if (mode === 'ext') await outside(); else if (mode === 'layers') await layerSet(nIn()); else { await ensure(f === 'T' ? 'T1' : f); if (f === 'G') await ensure('B') } } finally { clearTimeout(t); if (me === turn) wait(false) }
  } catch { if (me === turn) tip('تعذّر تحميل هذا الدور. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.', 6000); return } finally { going-- }
  if (from === 'ext') for (const [k, m] of LAYERS) if (progress[fileOf(m, nIn())] === 1) await ensure(k);
  if (me !== turn) return;
  spin(false); state.mode = mode; state.f = f; state.room = null; note(); ui(to); paint(); ctl.enabled = false;
  ctl.minDistance = 0; ctl.maxDistance = 1e4; ctl.maxPolarAngle = Math.PI;
  const mv = mover(home(mode, f)), i0 = { ...inset }, i1 = insets(), I = k => { for (const q in inset) inset[q] = lerp(i0[q], i1[q], k); applyInset() };
  const keep = mode === 'floor' ? new Set(f === 'T' ? ['T1'] : f === 'G' ? ['G', 'B'] : [f]) : null;
  const idx = keep ? LAYERS.findIndex(q => q[0] === (f === 'T' ? 'T1' : f)) : 0;
  blob.visible = false; let done;
  if (mode === 'ext') {                       // floors settle back, then the building closes around them
    const list = LAYERS.map(q => layers[q[0]]), at = list.findIndex(l => l?.g.visible);
    list.forEach((l, i) => { if (l && !l.g.visible && !ext.visible) { setOff(l, i < at ? -60 : 60); l.g.visible = true } });
    const L = Object.values(layers).filter(l => l.g.visible), o = L.map(l => l.off); const c0 = ext.visible ? cut.constant : -3; ext.visible = true; cut.constant = c0;
    done = await run(from === 'layers' ? 2400 : 2000, k => {
      const e = ease(k); mv(e); I(e); L.forEach((l, i) => setOff(l, o[i] * (1 - ease(Math.min(1, k / .5))))); cut.constant = lerp(c0, 24, ease(Math.max(0, (k - .42) / .58)));
    });
    if (done) L.forEach(l => { l.g.visible = false });
  } else if (from === 'ext') {                 // the building opens from the top down
    const L = LAYERS.map((q, i) => ({ k: q[0], i, l: layers[q[0]] })).filter(q => q.l); L.forEach(q => { q.l.g.visible = true; setOff(q.l, 0) }); const c0 = Math.min(cut.constant, 21);
    done = await run(2900, k => {
      cut.constant = lerp(c0, -3, ease(Math.min(1, k / .5))); mv(ease(k)); I(ease(k)); const e = ease(Math.max(0, (k - .38) / .62));
      L.forEach(q => setOff(q.l, (keep ? keep.has(q.k) ? 0 : q.i < idx ? -60 : 60 : q.i * gap()) * e));
    });
    if (done && keep) L.forEach(q => { q.l.g.visible = keep.has(q.k) });
    if (done) ext.visible = false;
  } else {                                      // floor to floor: others slide away above and below
    const all = LAYERS.map(q => q[0]).filter(k => layers[k]), t = {}, s = {};
    for (const k of all) {
      const i = LAYERS.findIndex(q => q[0] === k), l = layers[k]; t[k] = mode === 'layers' ? i * gap() : keep.has(k) ? 0 : i < idx ? -60 : 60;
      if (!l.g.visible) { setOff(l, mode === 'layers' ? (i > 2 ? 60 : i < 1 ? -60 : t[k] + 40) : t[k] || (LAYERS.findIndex(q => layers[q[0]]?.g.visible && !keep.has(q[0])) < i ? 45 : -45)); l.g.visible = mode === 'layers' || keep.has(k) } s[k] = l.off;
    }
    const c0 = cut.constant;      // a quick second press can arrive while the building is still opening
    done = await run(1700, k => { const e = ease(k); mv(e); I(e); if (ext.visible) cut.constant = lerp(c0, -3, Math.min(1, e * 2)); all.forEach(q => setOff(layers[q], lerp(s[q], t[q], e))) });
    if (done) ext.visible = false;
    if (done && keep) all.forEach(k => { layers[k].g.visible = keep.has(k) });
  }
  if (!done) return;
  ctl.enabled = true; limits(); ctl.update();
  if (f === 'T' || f === 'R') { blob.position.copy(V3(6.2, -4.6, f === 'T' ? 4.0 : 13.6)); blob.visible = true }
  if (mode === 'layers') tip('اضغط على أي دور لتدخله');
  touch();
}
async function fly(to, ms = 1300) { ctl.enabled = false; ctl.minDistance = 0; ctl.maxDistance = 1e4; const mv = mover(to); if (await run(ms, k => mv(ease(k)))) { ctl.enabled = true; limits(); ctl.update() } }
function reset() { if (anim) return; spin(false); pick(null); fly(home(state.mode, state.f)) }
function room(r) {
  if (state.mode !== 'floor' || anim && !ctl.enabled && !state.room) return;
  spin(false); pick(r); const c = cam();
  fly({ t: V3(r.p[0], r.p[1], FL[state.f] + .6), az: c.az, pol: rad(34), d: Math.max(9.5, r.s * 2.1) * (innerWidth < innerHeight ? 1.35 : 1) });
  if (small()) sheet(false);
}
function zoom(k) { const c = cam(); fly({ ...c, d: Math.min(ctl.maxDistance < 999 ? ctl.maxDistance : 90, Math.max(ctl.minDistance || 3.2, c.d * k)) }, 380) }
function spin(on) { ctl.autoRotate = on; $('#t-spin').setAttribute('aria-pressed', on); touch() }

/* ---------- interface ---------- */
let DATA = null, tags = [], showNames = true;
const m2 = a => (a < 10 ? a.toFixed(1).replace(/\.0$/, '') : Math.round(a)) + ' م²';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
function ui(to) {
  body.classList.toggle('ext', state.mode === 'ext'); body.classList.toggle('floor', state.mode === 'floor');
  document.querySelectorAll('#menu button').forEach(b => { const on = b.dataset.go === to; b.classList.toggle('on', on); b.toggleAttribute('aria-current', on); if (on && small()) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) });
  $('#where').textContent = TXT[to][0]; $('#info').hidden = state.mode !== 'floor'; sheet(false);
  $('#labels').replaceChildren(); tags = [];
  if (state.mode === 'layers') for (const [k, m, z, n] of LAYERS) { const b = el('button', 'tag lay off', n); b.onclick = () => go(m); $('#labels').append(b); tags.push({ b, at: () => V3(-1.4, 6, FL[m] + z + layers[k].off + .6), k }) }
  if (state.mode !== 'floor') return;
  $('#info h1').textContent = TXT[to][0]; $('#info p').textContent = TXT[to][1]; const box = $('#rooms'); box.replaceChildren(); $('#info .in').scrollTop = 0;
  for (const g of DATA[to]) {
    box.append(el('h4', '', g.g)); let s = 0;
    for (const r of g.r) {
      const b = el('button', 'room'); b.append(el('span', '', r.n), el('b', '', r.a ? m2(r.a) : '')); b.onclick = () => room(r); box.append(b); if (r.a && !OUT.has(r.n)) s += r.a;
      const t = el('button', 'tag off', r.n); t.onclick = () => room(r); $('#labels').append(t); const p = V3(r.p[0], r.p[1], FL[to] + 1.0); tags.push({ b: t, at: () => p, r, row: b, a: r.a });
    }
    if (/الشقة|الوحدة/.test(g.g)) { const q = el('div', 'sum'); q.append(el('span', '', 'المساحة من الداخل'), el('b', '', m2(s))); box.append(q) }
  }
  tags.sort((a, b) => b.a - a.a);
}
/* note on the picked room: opens WhatsApp with the place already written */
const PHONE = '201114261312';
function note() {
  const r = state.room, a = $('#note'); a.hidden = !r; body.classList.toggle('picked', !!r); if (!r) return;
  const q = DATA[state.f].find(x => x.r.includes(r)), twins = q.r.filter(x => x.n === r.n && m2(x.a) === m2(r.a));
  const name = r.n + (twins.length > 1 ? ` رقم ${twins.indexOf(r) + 1}` : '') + (r.a ? ` (${m2(r.a)})` : ''), unit = /شقة|جناح|وحدة/.test(q.g) ? `، ${q.g}` : '';
  a.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(`فيلا اليمني\nملاحظة على ${name}${unit}${r.n === TXT[state.f][0] ? '' : `، ${TXT[state.f][0]}`}:\n`)}`;
}
function pick(r) { state.room = r; note(); for (const t of tags) if (t.r) { t.b.classList.toggle('on', t.r === r); t.row.classList.toggle('on', t.r === r) } touch() }
function sheet(on) { $('#info').classList.toggle('open', on); $('#grab').setAttribute('aria-expanded', on) }
let tt; function tip(s, ms = 4200) { $('#tip').textContent = s; $('#tip').classList.add('show'); clearTimeout(tt); tt = setTimeout(() => $('#tip').classList.remove('show'), ms) }
const pv = new THREE.Vector3();
function label() {      // names stay readable: bigger rooms first, overlapping ones step aside
  const w = innerWidth, h = innerHeight, bar = $('#tools').getBoundingClientRect(), used = [], hide = anim && !state.room && !ctl.enabled && state.mode !== 'layers';
  for (const t of state.room ? [...tags].sort((a, b) => (b.r === state.room) - (a.r === state.room)) : tags) {
    pv.copy(t.at()).project(camera); let x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h; t.w ??= t.b.offsetWidth; t.h ??= t.b.offsetHeight;
    if (t.k) x = Math.min(w - t.w / 2 - 8, Math.max(t.w / 2 + (y - t.h < bar.bottom && bar.top < h / 2 ? bar.right + 8 : 8), x));
    const q = [x - t.w / 2 - 3, y - t.h / 2 - 3, x + t.w / 2 + 3, y + t.h / 2 + 3];
    const off = hide || pv.z > 1 || !(showNames || t.k) || q[0] < 0 || q[2] > w || q[1] < 0 || q[3] > h || used.some(u => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1]);
    if (!off) used.push(q); t.b.classList.toggle('off', off); t.b.tabIndex = off ? -1 : 0; t.b.style.transform = `translate(${x - t.w / 2}px,${y - t.h / 2}px)`;
  }
}
document.querySelectorAll('#menu button').forEach(b => b.onclick = () => go(b.dataset.go));
$('#t-in').onclick = () => zoom(.7); $('#t-out').onclick = () => zoom(1.42); $('#t-reset').onclick = reset; $('#t-spin').onclick = () => spin(!ctl.autoRotate);
$('#t-light').onclick = light;
$('#t-names').onclick = e => { showNames = !showNames; e.currentTarget.setAttribute('aria-pressed', showNames); touch() };
$('#grab').onclick = () => sheet(!$('#info').classList.contains('open'));
canvas.addEventListener('keydown', e => { const c = cam(), s = { ArrowRight: ['az', .2], ArrowLeft: ['az', -.2], ArrowUp: ['pol', -.12], ArrowDown: ['pol', .12] }[e.key]; if (e.key === '+' || e.key === '=') zoom(.7); else if (e.key === '-') zoom(1.42); else if (s && !anim) { c[s[0]] += s[1]; c.pol = Math.min(ctl.maxPolarAngle, Math.max(.05, c.pol)); place(c); touch(); e.preventDefault() } });
// press a floor in the layers view
const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let dn = null;
const under = e => { if (state.mode !== 'layers' || anim) return null; pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(pt, camera); let best = null, bd = 1e9; for (const [k, m, z] of LAYERS) { const l = layers[k], b = k === 'B' ? B3(-3.9, 16.3, -17.5, 11.9, -2.2, 0) : B3(-1.4, 13.8, -15.9, 6.8, FL[m] - .2, FL[m] + 1.8), y = z + l.off; b.min.y += y; b.max.y += y; const p = ray.ray.intersectBox(b, pv); if (p) { const d = p.distanceTo(camera.position); if (d < bd) { bd = d; best = k } } } return best };
canvas.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY, performance.now()]; if (ctl.autoRotate) spin(false) });
canvas.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && performance.now() - dn[2] < 500) { const k = under(e); if (k) go(k[0]) } dn = null });
canvas.addEventListener('pointermove', e => { if (state.mode !== 'layers' || e.pointerType !== 'mouse' || e.buttons) return; const k = under(e); canvas.style.cursor = k ? 'pointer' : ''; tags.forEach(t => t.b.classList.toggle('hot', t.k === k)) });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); tip('توقف العرض مؤقتًا. حدّث الصفحة للمتابعة.', 9000) });

let ratio = Math.min(devicePixelRatio || 1, small() ? 1.75 : 2);
function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; Object.assign(inset, insets()); applyInset(); camera.updateProjectionMatrix(); tags.forEach(t => { t.w = t.h = null }); touch() }
let rs; addEventListener('resize', () => { size(); clearTimeout(rs); rs = setTimeout(() => { if (!state.room && !anim) place(home(state.mode, state.f)), touch() }, 200) });
document.fonts?.ready.then(() => { tags.forEach(t => { t.w = null }); touch() });

let slow = 0, last = 0;
renderer.setAnimationLoop(t => {
  const dt = t - last; last = t; if (body.classList.contains('intro') && !dirty) return;
  anim?.step(t); if (ctl.enabled && !anim) ctl.update(dt / 1000);
  if (state.mode === 'ext' && camera.position.y < 1.1) camera.position.y = 1.1;
  if (!dirty) return; dirty--;
  if (anim || ctl.autoRotate) { slow = dt > 34 && dt < 200 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && ratio > 1) { ratio = Math.max(1, ratio - .25); slow = 0; renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false) } }      // weaker phones: lower the resolution, keep it smooth
  if (ext) ext.visible = cut.constant > -2.9;
  for (const m of warm) m.visible = cut.constant > 21.5;
  renderer.render(scene, camera); label();
});

/* ---------- start ---------- */
function showLoad() { const p = Math.round(100 * Math.min(1, (progress.X || 0))); $('#load b').style.width = p + '%'; if (!ext) $('#loadt').textContent = p < 100 ? `جارٍ تجهيز المبنى… ${p}%` : 'لحظات ويبدأ العرض…' }
let want = false;
function enter() {
  if (!ext) { want = true; $('#start').textContent = 'لحظات ويبدأ العرض…'; return }
  body.classList.remove('intro'); const h = home('ext'); place({ ...h, az: h.az - .55, d: h.d * 1.28 }); fly(h, 2400).then(() => tip(matchMedia('(pointer:coarse)').matches ? 'اسحب بإصبعك للدوران، وقرّب بإصبعين' : 'اسحب للدوران حول المبنى، وقرّب بعجلة الفأرة'));
}
$('#start').onclick = enter; if (window.early) enter();      // pressed before this file arrived
size(); body.classList.add('ext');
async function boot() {
  try {
    [DATA] = await Promise.all([fetch('rooms.json').then(r => r.json()), outside()]);
    paint(); cut.constant = 24; ui('X'); limits(); place(home('ext')); renderer.compile(scene, camera); touch();
    $('#load').style.visibility = 'hidden'; $('#loadt').textContent = 'اختر أي دور من القائمة بعد الدخول'; if (want) enter();
    for (const m of ['T', 'G', 'B', 'R']) await load(m).catch(() => { });       // the rest arrives quietly
  } catch (e) { console.error(e); $('#loadt').textContent = 'تعذّر تحميل المبنى. تأكد من الاتصال بالإنترنت ثم اضغط الزر.'; $('#start').textContent = 'إعادة المحاولة'; $('#start').onclick = () => location.reload() }
}
boot();
if (location.hostname === 'localhost') window.__v = { go, light, GAIN, mods, paint, state, cam, place, ctl, renderer, layers, touch, home, scene, camera };
