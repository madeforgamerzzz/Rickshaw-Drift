// সব 3D জিনিস কোড দিয়ে বানানো, কোনো মডেল ফাইল নেই।
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    g.applyMatrix4(m);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, s, x, y, z, c, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r1, r2, h, s), c, x, y, z, rx, ry, rz); }
  ball(r, x, y, z, c) { return this.add(new THREE.IcosahedronGeometry(r, 0), c, x, y, z); }
  torus(r, t, x, y, z, c, ry = Math.PI / 2) { return this.add(new THREE.TorusGeometry(r, t, 5, 14), c, x, y, z, 0, ry, 0); }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = []; return g; }
  mesh() { return new THREE.Mesh(this.geo(), MAT); }
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export const FONT = '"Baloo Da 2", "Noto Sans Bengali", sans-serif';
const signCache = new Map();
export function sign(text, bg, fg, w, h) {
  const key = text + bg;
  if (!signCache.has(key)) signCache.set(key, new THREE.MeshBasicMaterial({ map: canvasTex(384, 96, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 384, 96);
    g.strokeStyle = '#fff8'; g.lineWidth = 5; g.strokeRect(6, 6, 372, 84);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 52; do g.font = `800 ${s}px ${FONT}`; while (g.measureText(text).width > 350 && (s -= 2) > 16);
    g.fillText(text, 192, 52);
  }) }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signCache.get(key));
  m.userData.sharedMat = true;
  return m;
}

const SKIN = ['#c68a62', '#a86f4c', '#8d5a3c', '#d9a37c'];
const CLOTH = ['#e8e2d0', '#2f6fb0', '#b0437a', '#e0761b', '#2a9d6f', '#c9342b', '#5a4a9c', '#f2c230'];
export function person(b, x, y, z, color = pick(CLOTH), sit = false, scale = 1) {
  const s = scale, skin = pick(SKIN);
  if (sit) {
    b.box(.34 * s, .18, .45 * s, x, y + .08, z - .12, '#2d3348');
    b.box(.4 * s, .55 * s, .26 * s, x, y + .42 * s, z + .05, color);
  } else {
    b.box(.13 * s, .7 * s, .15 * s, x - .1 * s, y + .35 * s, z, '#2d3348').box(.13 * s, .7 * s, .15 * s, x + .1 * s, y + .35 * s, z, '#2d3348');
    b.box(.42 * s, .65 * s, .25 * s, x, y + 1.02 * s, z, color);
  }
  const hy = sit ? y + .84 * s : y + 1.52 * s;
  b.ball(.17 * s, x, hy, z + (sit ? .05 : 0), skin).ball(.175 * s, x, hy + .07 * s, z + (sit ? .08 : .03), '#1b1412');
  b.box(.09 * s, .5 * s, .1 * s, x - .27 * s, hy - .45 * s, z, color).box(.09 * s, .5 * s, .1 * s, x + .27 * s, hy - .45 * s, z, color);
  return b;
}

function rickshawArt(spec, label) {
  return new THREE.MeshBasicMaterial({ map: canvasTex(256, 192, g => {
    g.fillStyle = spec.hood; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffd43b'; g.fillRect(8, 8, 240, 176);
    g.fillStyle = '#0d3b4f'; g.fillRect(16, 16, 224, 160);
    const flower = (x, y, r, c) => { g.fillStyle = c; for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * .785) * r, y + Math.sin(i * .785) * r, r * .7, r * .4, i * .785, 0, 7); g.fill(); } g.fillStyle = '#ffd43b'; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fill(); };
    flower(42, 130, 16, '#ff4d8d'); flower(214, 130, 16, '#ff4d8d'); flower(48, 46, 11, '#ff8a3d'); flower(208, 46, 11, '#ff8a3d'); flower(128, 148, 14, '#3ddc84');
    g.textAlign = 'center'; g.fillStyle = '#fff'; let s = 42; do g.font = `800 ${s}px ${FONT}`; while (g.measureText(label).width > 190 && (s -= 2) > 16);
    g.fillText(label, 128, 96);
  }) });
}

// খেলোয়াড় আর বট: দুটোই এই রিকশা
// ড্রাইভারের সাজগোজ। y = মাথার কেন্দ্র
function dress(b, look, y, z, s) {
  const h = look.head, f = look.face, n = look.neck;
  if (h === 'cap') b.cyl(.18 * s, .19 * s, .12, 10, 0, y + .15 * s, z, '#d4213d').box(.22 * s, .03, .2, 0, y + .11 * s, z - .2 * s, '#d4213d');
  if (h === 'gamchaHead') b.cyl(.2 * s, .2 * s, .12, 9, 0, y + .11 * s, z + .02, '#c4123b').box(.09, .25, .05, .16 * s, y - .04, z + .18, '#c4123b');
  if (h === 'helmet') b.add(new THREE.SphereGeometry(.23 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#f2c230', 0, y + .03, z).box(.5 * s, .04, .5 * s, 0, y + .03, z, '#d9a500');
  if (h === 'santa') b.cyl(0, .2 * s, .4, 9, 0, y + .32 * s, z + .05, '#d4213d', .35).cyl(.2 * s, .2 * s, .08, 9, 0, y + .14 * s, z, '#ffffff').ball(.07, 0, y + .5 * s, z + .14, '#ffffff');
  if (h === 'crown') { b.cyl(.19 * s, .17 * s, .13, 8, 0, y + .17 * s, z, '#ffc928'); for (let i = 0; i < 8; i++) b.cyl(0, .045, .14, 4, Math.cos(i * .785) * .17 * s, y + .3 * s, z + Math.sin(i * .785) * .17 * s, '#ffc928'); b.ball(.04, 0, y + .18 * s, z - .2 * s, '#e0203a'); }
  if (f === 'shades') b.box(.3 * s, .075, .06, 0, y + .02, z - .16 * s, '#08080a');
  if (f === 'mustache') b.box(.24 * s, .06, .06, 0, y - .07 * s, z - .16 * s, '#120c0a').box(.06, .1, .05, -.14 * s, y - .1 * s, z - .15 * s, '#120c0a').box(.06, .1, .05, .14 * s, y - .1 * s, z - .15 * s, '#120c0a');
  if (f === 'beard') b.box(.24 * s, .16 * s, .08, 0, y - .14 * s, z - .12 * s, '#221a16');
  if (n === 'gamcha') { b.box(.3 * s, .09, .34 * s, 0, y - .2 * s, z, '#c4123b'); for (const x of [-.14, .14]) b.box(.09, .4, .04, x * s, y - .42 * s, z + .15 * s, '#c4123b'); }
  if (n === 'garland') for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.ball(.05, Math.cos(a) * .22 * s, y - .28 * s - (Math.sin(a) < 0 ? -Math.sin(a) * .16 : 0), z + Math.sin(a) * .17 * s, i % 2 ? '#ff9d00' : '#ffd000'); }
  if (n === 'chain') b.add(new THREE.TorusGeometry(.19 * s, .025, 5, 14), '#ffcf33', 0, y - .27 * s, z, Math.PI / 2 - .3);
}

export function makeRickshaw(spec, label = spec.name, driver = { shirt: '#4a7fb5', lungi: '#3d4b3a', size: 1, look: {} }) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const b = new Builder();
  const wheel = (x, y, z, r) => { b.torus(r, .05, x, y, z, '#17171a').torus(r - .08, .018, x, y, z, '#c9ced6'); for (let i = 0; i < 4; i++) b.box(.015, r * 1.7, .015, x, y, z, '#c9ced6', i * .785, 0, 0); };
  wheel(-.68, .42, .55, .42); wheel(.68, .42, .55, .42); wheel(0, .4, -1.15, .4);
  b.box(1.36, .06, .06, 0, .42, .55, '#555b66').box(.08, .08, 1.5, 0, .55, -.3, spec.color).box(.06, .75, .06, 0, .7, -1.05, spec.color, .25, 0, 0);
  b.box(.62, .05, .05, 0, 1.12, -.95, '#c9ced6').ball(.07, .2, 1.17, -.95, '#ffd43b');
  b.box(.25, .08, .3, 0, 1.0, -.45, '#111').box(.05, .45, .05, 0, .75, -.45, spec.color);
  b.box(1.2, .1, .75, 0, .72, .55, spec.color).box(1.1, .12, .6, 0, .83, .52, '#e23b2e').box(1.2, .75, .1, 0, 1.15, .92, spec.color);
  b.box(1.22, .07, .12, 0, 1.55, .93, '#ffd43b').box(1.22, .07, .12, 0, .75, .93, '#ffd43b');
  for (const x of [-.64, .64]) b.box(.06, .4, .75, x, 1.0, .55, spec.color).box(.22, .08, .9, x * 1.06, .92, .55, spec.color).box(.04, 1.1, .04, x * .95, 1.55, .9, '#c9ced6');
  body.add(b.mesh());
  // হুড: খালি থাকলে তোলা, যাত্রী উঠলে ভাঁজ করা (যেন যাত্রী দেখা যায়)
  [[2.02, .9, .12], [2.2, .68, .45], [2.24, .36, .1], [2.14, .12, -.25]].forEach(([y, z, rx], i) => b.box(1.32, .08, .34, 0, y, z, i % 2 ? '#ffd43b' : spec.hood, rx, 0, 0));
  b.box(1.3, .3, .06, 0, 1.85, 1.0, spec.hood);
  for (let i = -5; i <= 5; i++) b.ball(.035, i * .115, .66, .98, i % 2 ? '#ff4d8d' : '#3ddc84');
  const hood = b.mesh(); body.add(hood);
  for (let i = 0; i < 3; i++) b.box(1.34, .08, .12, 0, 1.45 - i * .1, 1.04 + i * .05, i % 2 ? '#ffd43b' : spec.hood);
  const folded = b.mesh(); folded.visible = false; body.add(folded);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .72), rickshawArt(spec, label));
  art.position.set(0, 1.16, .975); body.add(art);
  // চালক
  person(b, 0, .92, -.45, driver.shirt, true, driver.size); dress(b, driver.look, .92 + .84 * driver.size, -.4, driver.size); body.add(b.mesh());
  const legs = [-.13, .13].map(x => { b.box(.13 * driver.size, .55, .15, 0, -.25, 0, driver.lungi); const m = b.mesh(); m.position.set(x, 1.02, -.62); body.add(m); return m; });
  const riders = new THREE.Group(); body.add(riders);
  root.add(shadow(1.9, 2.6));
  root.userData = { body, legs, riders, hood, folded };
  return root;
}
export function setRiders(rick, colors) {
  const g = rick.userData.riders;
  g.children.forEach(c => c.geometry.dispose()); g.clear();
  rick.userData.hood.visible = !colors.length; rick.userData.folded.visible = !!colors.length;
  if (!colors.length) return;
  const b = new Builder();
  colors.forEach((c, i) => person(b, colors.length === 1 ? 0 : i ? .28 : -.28, .98, .5, c, true, 1.12));
  g.add(b.mesh());
}

const shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false });
const shadowGeo = new THREE.CircleGeometry(.5, 12).rotateX(-Math.PI / 2);
export function shadow(w, l) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.set(w, 1, l); m.position.y = .02; m.userData.sharedGeo = m.userData.sharedMat = true; return m; }

const cache = new Map();
const cached = (key, fn) => { if (!cache.has(key)) { const b = new Builder(); fn(b); cache.set(key, b.geo()); } const m = new THREE.Mesh(cache.get(key), MAT); return m; };
const wheels = (b, w, z, r) => { for (const x of [-w, w]) for (const zz of z) b.cyl(r, r, .2, 9, x, r, zz, '#15151a', 0, 0, Math.PI / 2); };

// রাস্তার বাকি সবাই। hw/hl = অর্ধেক প্রস্থ/দৈর্ঘ্য (ধাক্কা হিসাবের জন্য)
export const KINDS = {
  cng: { hw: .72, hl: 1.25, v: 6, sin: 'car', colors: ['#1d8a45'], build: (b, c) => { b.box(1.4, .8, 2.3, 0, .75, 0, c).box(1.34, .7, 1.7, 0, 1.45, .2, '#2b2f36').box(1.42, .14, 1.9, 0, 1.85, .15, c).box(1.44, .1, 2.32, 0, 1.1, 0, '#ffd43b'); for (const x of [-.68, .68]) b.box(.07, .7, .07, x, 1.45, 1.02, c).box(.07, .7, .07, x, 1.45, -.65, c); wheels(b, .66, [.75], .3); b.cyl(.3, .3, .2, 9, 0, .3, -.95, '#15151a', 0, 0, Math.PI / 2); } },
  auto: { hw: .75, hl: 1.2, v: 5, sin: 'car', colors: ['#c9342b', '#2456c9', '#e0a800'], build: (b, c) => { b.box(1.4, .3, 2.2, 0, .6, 0, '#444b57').box(1.45, .55, 1.3, 0, 1.0, .45, c).box(1.55, .1, 2.3, 0, 2.0, 0, c); for (const x of [-.68, .68]) for (const z of [-.95, 1.0]) b.box(.06, 1.3, .06, x, 1.35, z, '#c9ced6'); person(b, -.3, .95, .45, '#e8e2d0', true); person(b, .3, .95, .45, '#b0437a', true); person(b, 0, .85, -.6, '#4a7fb5', true); wheels(b, .66, [.75, -.8], .3); } },
  rickshaw: { hw: .72, hl: 1.2, v: 3.6, sin: 'car', colors: ['#2456c9', '#7a3fb0', '#d4213d', '#0a8f8a'], build: (b, c) => { for (const x of [-.65, .65]) b.torus(.4, .05, x, .42, .55, '#17171a'); b.torus(.38, .05, 0, .4, -1.05, '#17171a').box(.08, .08, 1.5, 0, .55, -.3, c).box(1.15, .12, .7, 0, .75, .55, c).box(1.15, .8, .1, 0, 1.15, .9, c).box(1.25, .09, .8, 0, 2.05, .6, '#146c4b').box(1.16, .12, .12, 0, 1.3, .96, '#ffd43b'); person(b, 0, .95, -.45, '#e8e2d0', true); person(b, 0, .85, .5, pick(CLOTH), true); } },
  car: { hw: .9, hl: 2.0, v: 6.5, sin: 'car', colors: ['#e8e8ee', '#9aa3ad', '#23272e', '#7b1f2b'], build: (b, c) => { b.box(1.75, .65, 3.9, 0, .7, 0, c).box(1.6, .55, 2.0, 0, 1.28, .2, '#31404f').box(1.62, .1, 1.7, 0, 1.6, .2, c); wheels(b, .82, [-1.25, 1.25], .34); b.box(.3, .16, .05, -.6, .8, 1.97, '#ff3b2f').box(.3, .16, .05, .6, .8, 1.97, '#ff3b2f'); } },
  bus: { hw: 1.15, hl: 4.2, v: 5.5, sin: 'big', colors: ['#c9342b', '#2456c9', '#2a9d6f', '#e0761b'], build: (b, c) => { b.box(2.3, 2.3, 8.3, 0, 1.75, 0, c).box(2.34, .8, 7.6, 0, 2.2, .1, '#31404f').box(2.36, .25, 8.34, 0, 1.3, 0, '#ffd43b').box(2.3, .15, 8.3, 0, 2.98, 0, '#eee8da'); for (let z = -3; z <= 3; z += 1.2) b.box(2.38, .85, .12, 0, 2.2, z, c); wheels(b, 1.05, [-2.8, 2.8], .5); person(b, -1.25, .45, 3.3, '#e8e2d0'); } },
  van: { hw: .8, hl: 1.2, v: 0, sin: 'van', colors: ['#c9342b', '#2a9d6f', '#e0761b'], build: (b, c) => { b.box(1.5, .14, 1.7, 0, .8, .2, '#8a6642'); for (const x of [-.75, .75]) b.box(.08, .3, 1.7, x, 1.0, .2, c).torus(.38, .05, x, .4, .3, '#17171a'); b.torus(.34, .05, 0, .35, -1.0, '#17171a').box(.06, .06, 1.2, 0, .7, -.7, c); const goods = pick([['#c9a15a'], ['#3f9b3a', '#7bc043'], ['#e8742a', '#f2c230'], ['#d93a3a']]); for (let i = 0; i < 34; i++) b.ball(rnd(.13, .2), rnd(-.55, .55), rnd(.98, 1.2), rnd(-.45, .9), pick(goods)); person(b, 1.0, 0, .3, '#e8e2d0'); } },
  truck: { hw: 1.2, hl: 3.4, v: 4.5, sin: 'big', colors: ['#e0761b', '#2456c9', '#c9342b'], build: (b, c) => { b.box(2.3, .3, 6.6, 0, .85, 0, '#333843').box(2.3, 1.9, 1.7, 0, 1.95, -2.4, c).box(2.34, .7, 1.2, 0, 2.3, -2.55, '#31404f').box(2.4, 1.8, 4.6, 0, 1.9, 1.0, '#c89b3c'); for (let z = -1; z < 3.3; z += .75) b.box(2.46, 1.85, .1, 0, 1.9, z, '#7a5a20'); b.box(2.42, .5, .06, 0, 1.6, 3.32, '#146c4b').box(1.2, .2, .08, 0, 1.6, 3.35, '#ffd43b'); wheels(b, 1.05, [-2.3, 1.6, 2.6], .52); } },
  bike: { hw: .35, hl: .9, v: 8, sin: 'car', colors: ['#d4213d', '#111111', '#2456c9'], build: (b, c) => { for (const z of [-.65, .65]) b.torus(.3, .08, 0, .32, z, '#111111'); b.box(.25, .3, 1.0, 0, .65, 0, c).box(.6, .05, .05, 0, 1.05, -.45, '#999999'); person(b, 0, .65, -.05, '#23272e', true); b.ball(.24, 0, 1.52, 0, c); } },
  micro: { hw: .95, hl: 2.3, v: 6.8, sin: 'car', colors: ['#f0f0f2', '#8a9099', '#20242c'], build: (b, c) => { b.box(1.85, 1.0, 4.5, 0, .95, 0, c).box(1.8, .7, 3.6, 0, 1.78, .3, '#31404f').box(1.86, .14, 3.7, 0, 2.17, .3, c); for (let z = -1.5; z <= 2.1; z += 1.2) b.box(1.86, .7, .1, 0, 1.78, z, c); wheels(b, .86, [-1.45, 1.5], .36); b.box(.25, .3, .05, -.7, 1.1, 2.27, '#ff3b2f').box(.25, .3, .05, .7, 1.1, 2.27, '#ff3b2f'); } },
  ambulance: { hw: .95, hl: 2.3, v: 9, sin: 'car', colors: ['#ffffff'], build: (b, c) => { b.box(1.85, 1.7, 4.5, 0, 1.35, 0, c).box(1.88, .25, 4.52, 0, 1.2, 0, '#e0203a').box(1.7, .6, .06, 0, 1.75, -2.26, '#31404f').box(.6, .18, .3, -.3, 2.3, -1.6, '#ff2a2a').box(.6, .18, .3, .3, 2.3, -1.6, '#2a6bff').box(.16, .6, .05, 0, 1.75, 2.27, '#e0203a').box(.6, .16, .05, 0, 1.75, 2.27, '#e0203a'); wheels(b, .86, [-1.45, 1.5], .36); } },
  leguna: { hw: .95, hl: 2.0, v: 5.5, sin: 'car', colors: ['#2456c9', '#1d8a45'], build: (b, c) => { b.box(1.8, .9, 3.8, 0, .9, 0, c).box(1.85, .12, 3.9, 0, 2.25, 0, c); for (const x of [-.86, .86]) for (const z of [-1.8, -.6, .6, 1.8]) b.box(.08, .95, .08, x, 1.8, z, '#c9ced6'); for (const z of [-.3, .5, 1.3]) { person(b, -.5, 1.0, z, pick(CLOTH), true); person(b, .5, 1.0, z, pick(CLOTH), true); } person(b, 0, .45, 2.15, '#e8e2d0'); wheels(b, .85, [-1.2, 1.3], .34); } },
  tomtom: { hw: .8, hl: 2.0, v: 3.2, sin: 'van', colors: ['#7a2f1f'], build: (b, c) => { for (const x of [-.8, .8]) b.torus(.55, .06, x, .57, 1.0, '#3a2a1a'); b.box(1.4, .6, 1.7, 0, 1.05, .9, c).box(1.5, .1, 1.9, 0, 2.15, .9, '#e0a800'); person(b, -.3, 1.05, .9, pick(CLOTH), true); person(b, .3, 1.05, .9, pick(CLOTH), true); person(b, 0, 1.0, -.1, '#e8e2d0', true); b.box(.45, .55, 1.2, 0, 1.0, -1.25, '#6b4a2e').box(.2, .55, .25, 0, 1.45, -1.85, '#6b4a2e', .5).box(.25, .25, .5, 0, 1.7, -2.0, '#6b4a2e'); for (const x of [-.15, .15]) for (const z of [-.85, -1.65]) b.box(.11, .75, .11, x, .38, z, '#3a2718'); } },
  cow: { hw: .55, hl: 1.1, v: 0, sin: 'van', colors: ['#8a4a2c', '#e8ded0', '#2b2422'], build: (b, c) => { b.box(.75, .75, 1.6, 0, 1.0, 0, c).box(.45, .45, .55, 0, 1.35, -1.0, c).box(.3, .18, .15, 0, 1.22, -1.3, '#d9a89a').box(.07, .25, .07, -.2, 1.65, -.95, '#e8e2c8', 0, 0, .5).box(.07, .25, .07, .2, 1.65, -.95, '#e8e2c8', 0, 0, -.5); for (const x of [-.26, .26]) for (const z of [-.6, .6]) b.box(.17, .65, .17, x, .33, z, c); b.box(.8, .12, .5, 0, 1.0, -.5, '#c4123b'); } },
  police: { hw: .42, hl: .9, v: 0, sin: 'car', colors: ['#1b2a4a'], build: (b, c) => { for (const z of [-.65, .65]) b.torus(.3, .08, 0, .32, z, '#111111'); b.box(.3, .35, 1.05, 0, .65, 0, '#e8e8ee'); person(b, 0, .65, -.05, c, true, 1.1); b.cyl(.2, .2, .14, 10, 0, 1.73, .03, '#1b2a4a').box(.14, .14, .14, -.2, 1.0, .65, '#ff2a2a').box(.14, .14, .14, .2, 1.0, .65, '#2a6bff'); } },
  thief: { hw: .45, hl: .7, v: 0, sin: 'ped', colors: ['#17171c'], build: (b, c) => { person(b, 0, 0, 0, c); b.box(.34, .12, .34, 0, 1.55, 0, '#c4123b').box(.4, .35, .22, .38, .95, .05, '#d9902f'); } },
  dog: { hw: .3, hl: .45, v: 0, sin: 'dog', colors: ['#b07a45', '#3a2f28', '#d9c3a0'], build: (b, c) => { b.box(.32, .3, .75, 0, .48, 0, c).box(.28, .28, .3, 0, .72, -.48, c).box(.14, .13, .18, 0, .68, -.68, '#2a201c').box(.07, .14, .06, -.1, .9, -.45, c).box(.07, .14, .06, .1, .9, -.45, c).box(.06, .06, .35, 0, .72, .48, c, .8, 0, 0); for (const x of [-.11, .11]) for (const z of [-.28, .28]) b.box(.08, .36, .08, x, .18, z, c); } },
  ped: { hw: .32, hl: .32, v: 0, sin: 'ped', colors: CLOTH, build: (b, c) => person(b, 0, 0, 0, c) },
  hole: { hw: .65, hl: .65, v: 0, sin: 'hole', flat: true, colors: ['#1a1a1e'], build: (b, c) => { b.cyl(.8, .8, .03, 11, 0, .02, 0, '#2c2c31').cyl(.55, .55, .04, 9, .08, .025, 0, c); for (let i = 0; i < 7; i++) b.cyl(.08, .14, .09, 5, Math.cos(i) * .8, .05, Math.sin(i) * .8, '#77716a'); b.cyl(.03, .04, 1.3, 5, 0, .65, 0, '#6b4a2e', .15, 0, .1).box(.45, .3, .03, .25, 1.2, 0, '#e0202a'); } },
};
export function makeKind(kind, variant) {
  const k = KINDS[kind], i = variant ?? Math.floor(Math.random() * Math.min(k.colors.length, 4));
  const g = new THREE.Group(); g.add(cached(kind + i, b => k.build(b, k.colors[i])));
  if (!k.flat) g.add(shadow(k.hw * 2.4, k.hl * 2.3));
  return g;
}

export function makeProtest(width) {
  const g = new THREE.Group(), b = new Builder(), n = Math.round(width * 3.2);
  for (let i = 0; i < n; i++) { const x = rnd(-width / 2 + .25, width / 2 - .25), z = rnd(-1.3, 1.3); person(b, x, 0, z, pick(CLOTH)); if (i % 3 === 0) b.box(.05, 1, .05, x + .28, 1.7, z, '#6b4a2e').box(.5, .34, .05, x + .28, 2.3, z, pick(['#fff', '#ffd43b', '#c9342b'])); }
  for (const x of [-width / 2 + .3, width / 2 - .3]) b.box(.07, 2.2, .07, x, 1.1, 1.5, '#6b4a2e');
  g.add(b.mesh());
  const banner = sign(pick(['দাবি মানতে হবে!', 'রাস্তা আমাদেরও!', 'জ্যাম কমাও!', 'চায়ের দাম কমাও!']), '#b3122f', '#fff', width - .6, .8);
  banner.position.set(0, 1.75, 1.55); g.add(banner);
  return g;
}

const coinGeo = new THREE.CylinderGeometry(.34, .34, .09, 14).rotateX(Math.PI / 2);
const coinMat = new THREE.MeshLambertMaterial({ color: '#ffd43b', emissive: '#8a6200' });
export function makeCoin() { const m = new THREE.Mesh(coinGeo, coinMat); m.userData.sharedGeo = m.userData.sharedMat = true; return m; }

export function makeMob() {
  const g = new THREE.Group(), b = new Builder();
  for (let i = 0; i < 11; i++) { const x = rnd(-1.8, 1.8), z = rnd(-.8, 1.4); person(b, x, 0, z, pick(CLOTH)); if (i % 3 === 0) b.box(.07, 1.1, .07, x + .3, 1.7, z, '#7a5230', 0, 0, -.35); }
  g.add(b.mesh()); return g;
}

// রাস্তায় কুড়ানোর জিনিস: ব্যাটারি (বুস্ট) আর রেঞ্চ (মেরামত)
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
export function makePickup(kind) {
  const g = new THREE.Group(), b = new Builder();
  if (kind === 'batt') b.cyl(.3, .3, .75, 10, 0, 0, 0, '#19d36b').cyl(.13, .13, .14, 8, 0, .44, 0, '#d9dde2').box(.12, .4, .04, .03, .02, .3, '#ffffff', 0, 0, .5);
  else b.box(.17, .7, .12, 0, -.1, 0, '#ff5a3c').torus(.22, .08, 0, .36, 0, '#ff5a3c', 0).box(.14, .2, .14, 0, .55, 0, '#14161d');
  const m = new THREE.Mesh(b.geo(), glowMat); m.userData.sharedMat = true; g.add(m);
  g.add(new THREE.Mesh(new THREE.TorusGeometry(.55, .04, 5, 20), new THREE.MeshBasicMaterial({ color: kind === 'batt' ? '#7dffb0' : '#ffb09f' })));
  return g;
}

export function makeBeacon(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4, 20, 1, true), mat); tube.position.y = 2;
  const disc = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 24).rotateX(-Math.PI / 2), mat); disc.position.y = .05;
  g.add(tube, disc);
  return g;
}

export function dispose(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    if (!o.userData.sharedGeo && ![...cache.values()].includes(o.geometry)) o.geometry.dispose();
    if (!o.userData.sharedMat && o.material !== MAT) { o.material.map?.dispose(); o.material.dispose(); }
  });
  obj.removeFromParent();
}
