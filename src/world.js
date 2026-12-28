// অন্তহীন শহর: সামনে নতুন টুকরো বসে, পেছনেরটা মুছে যায়। প্রতি ৭ নম্বর টুকরোয় মোড় (সিগন্যাল)।
import * as THREE from 'three';
import { Builder, MAT, person, sign, canvasTex, makeKind, rnd, pick, dispose } from './models.js';

export const LEN = 30;
export const isJunction = i => i > 2 && i % 7 === 4;
const SIGN_BG = ['#1f4fa0', '#0f7c74', '#b3122f', '#14161d', '#d96a0b', '#5a2d82'];
const ADS = ['বাসা ভাড়া হবে', 'ব্যাচেলর? সরি ভাই', 'হর্ন দিলে জ্যাম ছোটে না', 'এখানে ময়লা ফেলবেন না', '৭ দিনে গণিত', 'টিউশন দিতে চাই', 'চুল পড়া বন্ধ!'];

// ---------- টেক্সচার (একবার বানিয়ে বারবার ব্যবহার) ----------
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
function facade(color, night, old, v) {
  return once(`f${color}${night}${old}${v}`, () => {
    const map = canvasTex(128, 192, g => {
      g.fillStyle = color; g.fillRect(0, 0, 128, 192);
      for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() < .5 ? '#0000000d' : '#ffffff0d'; g.fillRect(rnd(0, 128), rnd(0, 192), rnd(1, 6), rnd(1, 14)); }
      for (let row = 0; row < 4; row++) {
        const y = row * 48;
        g.fillStyle = '#00000033'; g.fillRect(0, y + 43, 128, 5);
        for (let col = 0; col < 3; col++) {
          const x = 8 + col * 42, lit = night ? Math.random() < .55 : Math.random() < .12;
          g.fillStyle = old ? '#5a3b24' : '#d8d2c4'; g.fillRect(x - 2, y + 8, 32, 32);
          g.fillStyle = lit ? '#ffdc8a' : pick(['#222c3a', '#2c3a4a', '#3b4d5e']); g.fillRect(x, y + 10, 28, 28);
          if (old) { g.fillStyle = '#2f6b4f'; g.fillRect(x, y + 10, 9, 28); g.fillRect(x + 19, y + 10, 9, 28); g.beginPath(); g.arc(x + 14, y + 10, 16, Math.PI, 0); g.fillStyle = '#e8dcc0'; g.fill(); }
          g.strokeStyle = '#00000088'; g.lineWidth = 1; for (let k = 4; k < 28; k += 6) { g.beginPath(); g.moveTo(x + k, y + 10); g.lineTo(x + k, y + 38); g.stroke(); }
          if (Math.random() < .2) { g.fillStyle = pick(['#e0761b', '#b0437a', '#2a9d6f', '#eee', '#c9342b']); g.fillRect(x + rnd(0, 12), y + 34, 14, 12); }
          if (Math.random() < .18) { g.fillStyle = '#c9ccd1'; g.fillRect(x + 4, y + 39, 18, 8); }
        }
      }
    });
    return new THREE.MeshLambertMaterial(night ? { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .45 } : { map });
  });
}
function speckle(base, n, alpha) {
  return canvasTex(256, 256, g => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * .6})`; const s = rnd(1, 3.5); g.fillRect(rnd(0, 256), rnd(0, 256), s, s); }
  });
}
function roadMat(color, wet) {
  return once('r' + color + wet, () => { const t = speckle(color, 2600, .16); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 8); return wet ? new THREE.MeshPhongMaterial({ map: t, shininess: 90, specular: '#8899bb' }) : new THREE.MeshLambertMaterial({ map: t }); });
}
function walkMat(color) {
  return once('w' + color, () => {
    const t = canvasTex(128, 128, g => { g.fillStyle = color; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 128; x += 32) { g.fillStyle = `rgba(0,0,0,${rnd(0, .14)})`; g.fillRect(x + 1, y + 1, 30, 30); g.strokeStyle = '#0004'; g.strokeRect(x, y, 32, 32); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 15); return new THREE.MeshLambertMaterial({ map: t });
  });
}
const plane = (g, w, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.sharedMat = true; g.add(m); };
const block = (g, w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.userData.sharedMat = true; g.add(m); };

function tree(b, x, z, s) {
  b.cyl(.14 * s, .22 * s, 2.8 * s, 6, x, 1.4 * s, z, '#5b4030');
  for (let k = 0; k < 7; k++) b.ball(rnd(.7, 1.15) * s, x + rnd(-.9, .9) * s, rnd(2.8, 4.2) * s, z + rnd(-.9, .9) * s, pick(['#2f7a32', '#3f9b3a', '#276b2e', '#4f8f2f']));
}
function teaStall(b, x, z, s) {
  b.box(1.2, .9, 1.7, x, .65, z, '#7a5230').box(1.7, .08, 2.3, x, 2.45, z, pick(['#1f4fa0', '#d96a0b', '#0f7c74']), 0, 0, s * .12);
  for (const dz of [-1, 1]) b.box(.07, 2.3, .07, x + s * .5, 1.3, z + dz, '#555555');
  for (let k = -3; k <= 3; k++) b.cyl(.07, .07, .14, 7, x - s * .4, 1.18, z + k * .2, '#e9e4d8');
  b.cyl(.2, .24, .3, 8, x, 1.25, z + .5, '#c0c4cc');
  for (let k = 0; k < 5; k++) b.box(.08, rnd(.25, .5), .12, x - s * .55, 1.9, z - .7 + k * .35, pick(['#f2c230', '#d93a3a', '#2a9d6f']));
  person(b, x + s * .9, .19, z, '#e8e2d0'); person(b, x - s * .2, .19, z - 1.7); person(b, x + s * .3, .19, z + 1.8);
}
function parkedBike(b, x, z) { for (const dz of [-.6, .6]) b.torus(.3, .06, x, .5, z + dz, '#111111'); b.box(.22, .28, .9, x, .8, z, pick(['#c4123b', '#111111', '#2456c9'])).box(.5, .05, .05, x, 1.15, z - .45, '#aaaaaa'); }

// রাতের রাস্তার বাতি আর মাটিতে তার আলো
function glow(x, y, z) {
  const [a, c] = once('glow', () => [new THREE.MeshBasicMaterial({ color: '#fff2b8' }), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending })]);
  const g = new THREE.Group();
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .3), a); lamp.position.set(x, y, z);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 16), c); pool.rotation.x = -Math.PI / 2; pool.position.set(x * .8, .03, z);
  lamp.userData.sharedMat = pool.userData.sharedMat = true; g.add(lamp, pool); return g;
}

function buildChunk(map, i, lights) {
  const g = new THREE.Group(), b = new Builder(), H = map.half, junction = isJunction(i);
  g.position.z = -i * LEN;
  plane(g, H * 2, LEN, 0, 0, -LEN / 2, roadMat(map.road, !!map.night));
  for (let z = -2; z > -LEN; z -= 6) if (!(junction && z < -9 && z > -21)) b.box(.14, .02, 2.6, 0, .012, z, '#ece7da');
  if (H > 5.5) for (const s of [-1, 1]) b.box(.1, .02, LEN, s * (H - .45), .011, -LEN / 2, '#cfcabd');
  for (let k = 0; k < 3; k++) b.box(rnd(.8, 2.2), .02, rnd(1, 3), rnd(-H + 1, H - 1), .007, -rnd(0, LEN), '#4a474d');
  if (Math.random() < .5) b.cyl(.45, .45, .02, 12, rnd(-H + 1, H - 1), .012, -rnd(0, LEN), '#34333a');
  for (const s of [-1, 1]) {
    const gap = junction;
    for (const [a, c] of gap ? [[0, 9], [21, LEN]] : [[0, LEN]]) {
      for (let z = a; z < c - .2; z += 1.5) b.box(.3, .26, 1.5, s * (H + .15), .11, -z - .75, Math.round(z / 1.5) % 2 ? '#1a1a1a' : '#f2c230');
      plane(g, 14, c - a, s * (H + 7.3), .2, -(a + c) / 2, map.open ? once('grass', () => new THREE.MeshLambertMaterial({ color: '#4f8c3e' })) : walkMat(map.walk));
      if (map.open) plane(g, 3.2, c - a, s * (H + 1.9), .21, -(a + c) / 2, walkMat(map.walk));
    }
    if (gap) plane(g, 30, 12, s * (H + 15), .001, -15, roadMat(map.road, !!map.night));
    const n = Math.round(6 * (map.crowd || 1));
    for (let k = 0; k < n; k++) { let z = rnd(0, LEN); if (gap && z > 9 && z < 21) z = rnd(1, 8); person(b, s * rnd(H + .7, H + 2.8), .2, -z, undefined, false, rnd(.9, 1.08)); }

    for (let z = 0; z < LEN - 1;) {
      const w = Math.min(rnd(5, 8.5), LEN - z), zc = -z - w / 2, front = H + 3.4; z += w;
      if (gap && zc < -6 && zc > -24) continue;
      if (map.open) {
        for (let p = 0; p < w; p += .8) b.box(.07, 1, .07, s * (H + 3.7), .7, zc + w / 2 - p, '#e7e2d5');
        b.box(.1, .1, w, s * (H + 3.7), 1.2, zc, '#2f6b3a');
        if (map.water && s > 0) plane(g, 26, w, H + 17, .23, zc, once('water', () => new THREE.MeshPhongMaterial({ color: '#163a66', shininess: 120, specular: '#ffd98a' })));
        else tree(b, s * (H + rnd(5, 9)), zc, rnd(1.1, 1.5));
        if (Math.random() < .28) { teaStall(b, s * (H + 2.6), zc, s); const t = sign(pick(map.shops), pick(SIGN_BG), '#fff', 2, .5); t.position.set(s * (H + 1.9), 2.3, zc); t.rotation.y = -s * Math.PI / 2; g.add(t); }
        if (!(map.water && s < 0)) block(g, 5, rnd(8, 20), w - 1, s * (H + (map.water ? 34 : 20)), 5, zc, facade(pick(map.bld), !!map.night, false, 0));
        continue;
      }
      const floors = 2 + Math.floor(Math.random() * (map.old ? 3 : 5)), h = 3.1 + floors * 2.3, col = pick(map.bld), depth = 5;
      b.box(depth, 3.1, w - .15, s * (front + depth / 2), 1.55, zc, '#4b4248');
      block(g, depth, h - 3.1, w - .15, s * (front + depth / 2), 3.1 + (h - 3.1) / 2, zc, facade(col, !!map.night, !!map.old, floors % 3));
      b.box(depth + .3, .22, w - .02, s * (front + depth / 2), h + .1, zc, '#4a3f42');
      b.box(.12, .6, w - .2, s * (front + .1), h + .5, zc, col);
      if (Math.random() < .55) b.cyl(.7, .7, 1.1, 10, s * (front + 2), h + .75, zc, pick(['#1d1f24', '#2a5fb0', '#d9d4c8']));
      if (Math.random() < .2) for (let k = 0; k < 4; k++) b.box(.04, .7, .55, s * (front + .6), h + 1.1, zc - 1.5 + k, pick(['#e0761b', '#b0437a', '#2a9d6f', '#eeeeee']));
      b.box(.1, 2.3, w - 1, s * front, 1.35, zc, pick(['#ffd98a', '#ffe9b8', '#8fd0e0', '#fff1c9']));
      for (let k = -w / 2 + .5; k <= w / 2 - .4; k += (w - 1) / 3) b.box(.22, 2.9, .22, s * (front - .06), 1.45, zc + k, col);
      b.box(1.35, .09, w - .6, s * (front - .6), 2.8, zc, pick(['#d96a0b', '#b3122f', '#1f4fa0', '#0f7c74', '#6d6d6d']), 0, 0, s * .28);
      for (let f = 0; f < floors; f++) if (Math.random() < .4) {
        const y = 3.6 + f * 2.3, zz = zc + rnd(-w / 3, w / 3);
        b.box(.7, .1, 1.7, s * (front - .35), y, zz, '#ddd5c6').box(.05, .05, 1.7, s * (front - .68), y + .75, zz, '#55505a');
        for (let k = -.8; k <= .8; k += .27) b.box(.03, .75, .03, s * (front - .68), y + .38, zz + k, '#55505a');
        if (Math.random() < .4) person(b, s * (front - .3), y, zz, undefined, false, .85);
        if (Math.random() < .5) b.ball(.22, s * (front - .5), y + .25, zz + .6, '#3f9b3a');
      }
      const t = sign(pick([...map.shops, 'বিসমিল্লাহ স্টোর', 'মামা ভাগিনা হোটেল', 'রূপসী পার্লার', 'চা-সিঙ্গারা', 'বন্ধু ডিজিটাল', 'মায়ের দোয়া ভাণ্ডার']), pick(SIGN_BG), '#fff', Math.min(w - .6, 4.8), 1);
      t.position.set(s * (front - .12), 3.45, zc); t.rotation.y = -s * Math.PI / 2; g.add(t);
      if (Math.random() < .18) { const v = sign(pick(map.shops), pick(SIGN_BG), '#ffd43b', 2.6, .65); v.position.set(s * (front - .9), 5.2, zc + w / 2 - .4); g.add(v); }
      for (let k = 0; k < 7; k++) b.box(.5, rnd(.25, .65), .45, s * (front - .5), .5, zc + rnd(-w / 2 + .6, w / 2 - .6), pick(['#d93a3a', '#f2c230', '#2a9d6f', '#2456c9', '#e0761b']));
      if (Math.random() < .4) for (let k = 0; k < 8; k++) b.ball(.16, s * (front - .75), 2.15 - (k % 2) * .25, zc - 1.4 + k * .4, pick(['#f2c230', '#8bc34a', '#e8742a']));
      if (Math.random() < .5) block(g, 5, rnd(12, 22), w, s * (front + 10), 6, zc, facade(pick(map.bld), !!map.night, false, 1));
    }
    if (map.old && Math.random() < .12) { const x = s * (H + 6), z = -rnd(3, LEN - 3); b.cyl(.8, .95, 13, 10, x, 6.5, z, '#efe8d8').cyl(1.2, 1.2, .3, 10, x, 10, z, '#2f8a5f').cyl(0, .9, 1.8, 10, x, 14, z, '#2f8a5f'); }
    if (!gap && Math.random() < .3) teaStall(b, s * (H + 2.4), -rnd(4, LEN - 4), s);
    if (!gap && Math.random() < .35) { const z = -rnd(3, LEN - 4); parkedBike(b, s * (H + .75), z); if (Math.random() < .5) parkedBike(b, s * (H + .75), z - 1.3); }
    if (Math.random() < .3) { const z = -rnd(2, 8); b.cyl(.35, .28, .8, 8, s * (H + .8), .6, z, '#2f6b3a'); for (let k = 0; k < 6; k++) b.ball(.14, s * (H + .8) + rnd(-.5, .5), .3, z + rnd(-.6, .6), pick(['#d9d4c8', '#7a9a5a', '#c96a4a'])); }
    if (!gap && Math.random() < .45 * (map.trees || 1)) tree(b, s * (H + 1.2), -rnd(3, LEN - 3), 1);
    b.cyl(.1, .14, 7, 6, s * (H + .7), 3.5, -4, '#4a342b').box(1.1, .1, .1, s * (H + .7), 6.6, -4, '#4a342b').box(.5, .7, .4, s * (H + .7), 5.5, -4, '#5b5e66');
    if (map.night) { b.box(1.2, .08, .08, s * (H + .1), 5.9, -4, '#555555'); g.add(glow(s * (H - .5), 5.85, -4)); }
    if (!map.open) for (let k = 0; k < 5; k++) b.box(.03, .03, LEN, s * (H + .25 + k * .26), 6.7 - (k % 3) * .3, -LEN / 2, '#111111');
  }
  if (map.metro) {
    b.box(5, .9, LEN, H + 2.4, 9.4, -LEN / 2, '#a8998a').box(5.4, .5, LEN, H + 2.4, 10.0, -LEN / 2, '#8f8174');
    if (!junction) b.box(.9, 9, 1.4, H + 1.7, 4.5, -15, '#b4a596').box(4.4, .8, 1.8, H + 2.4, 8.8, -15, '#b4a596');
  }
  if (junction) {
    for (let x = -H + .5; x < H; x += 1) b.box(.5, .02, 2.2, x, .013, -7.4, '#e8e4d8').box(.5, .02, 2.2, x, .013, -22.6, '#e8e4d8');
    b.box(H - .2, .02, .35, -H / 2, .014, -5.6, '#ffffff'); // থামার দাগ (বাম লেন)
    const lamp = new THREE.MeshBasicMaterial({ color: '#2bff6a' });
    for (const x of [-H - .5, H + .5]) {
      b.cyl(.09, .11, 4.6, 7, x, 2.3, -5.4, '#333333').box(.45, 1.1, .35, x, 4.4, -5.4, '#14161d');
      const l = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), lamp); l.position.set(x, 4.4, -5.18); l.userData.sharedMat = true; g.add(l);
    }
    lights.set(i, lamp);
    const cop = makeKind('ped', 0); cop.position.set(-H - .9, .2, -7); g.add(cop);
  } else if (map.metro && i % 5 === 2) {
    b.box(H * 2 + 3, .3, 2.6, 0, 5.6, -8, '#2456c9').box(H * 2 + 3, .9, .1, 0, 6.2, -6.75, '#f2c230');
    for (const x of [-H - .8, H + .8]) b.box(.35, 5.6, .35, x, 2.8, -8, '#8d939d');
    for (let x = -H; x < H; x += 1) person(b, x, 5.75, -8 + rnd(-.8, .8));
    const t = sign('ফার্মগেট', '#0f7c74', '#fff', 4.4, 1.1); t.position.set(0, 6.3, -6.65); g.add(t);
  } else if (i % 4 === 1) {
    if (i % 8 === 1 && !map.open) for (let x = -H; x < H; x += .42) b.box(.3, .3, .03, x, 5.5 - Math.cos((x / H) * 1.4) * .5, -20, ((x / .42) | 0) % 2 ? '#d4213d' : '#146c4b', 0, 0, .78);
    const t = sign(pick([map.name, ...ADS]), '#f2c230', '#14161d', 3.4, .95);
    t.position.set(-H - 1.5, 4.4, -22); g.add(t); b.box(.1, 4.4, .1, -H - 1.5, 2.2, -22.1, '#555555');
  }
  if (map.rail && i % 9 === 3 && !junction) {
    for (let x = -H; x <= H; x += .5) b.box(.12, .03, 3, x, .02, -12, '#6b4a2e');
    for (const z of [-11.2, -12.8]) b.box(H * 2, .08, .14, 0, .06, z, '#c9ced6');
    for (const s of [-1, 1]) { b.cyl(.12, .12, 1.4, 6, s * (H + .5), .7, -9, '#333333'); for (let k = 0; k < 6; k++) b.box(.16, .5, .16, s * (H + .5), 1.5 + k * .5, -9, k % 2 ? '#d4213d' : '#ffffff'); }
  }
  g.add(b.mesh());
  return g;
}

function skyTexture(top, bottom, night) {
  return canvasTex(512, 512, g => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(.6, bottom); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (night) { g.fillStyle = '#fff'; for (let i = 0; i < 160; i++) g.fillRect(rnd(0, 512), rnd(0, 250), 1.3, 1.3); g.beginPath(); g.arc(380, 80, 22, 0, 7); g.fill(); }
    else for (let i = 0; i < 12; i++) { const x = rnd(0, 512), y = rnd(30, 210); g.fillStyle = '#ffffff30'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + rnd(-35, 35), y + rnd(-6, 6), rnd(14, 34), rnd(7, 13), 0, 0, 7); g.fill(); } }
  });
}

// সংসদ ভবনের সরল একটা রূপ
function sangsad() {
  const b = new Builder(), C = '#cfc4b2', D = '#6e655c';
  b.box(70, 1, 26, 0, .5, 0, '#3b82b8').box(50, 3, 18, 0, 2, -8, '#a9624a').box(16, 24, 12, 0, 15, -12, C).cyl(9, 9, 3, 8, 0, 28, -12, '#bdb2a0');
  for (const s of [-1, 1]) {
    b.cyl(6, 6, 20, 8, s * 14, 13, -10, C).box(9, 16, 9, s * 24, 11, -9, C);
    b.cyl(3, 3, .5, 16, s * 14, 15, -4.1, D, Math.PI / 2).cyl(2.4, 2.4, .5, 3, s * 24, 13, -4.3, D, Math.PI / 2);
    b.box(1, 14, .3, s * 27, 10, -4.4, D).box(1, 14, .3, s * 21, 10, -4.4, D);
  }
  b.cyl(4.2, 4.2, .5, 3, 0, 20, -5.8, D, -Math.PI / 2).cyl(3.6, 3.6, .5, 18, 0, 11, -5.8, D, Math.PI / 2);
  const m = new THREE.Mesh(b.geo(), MAT.clone()); m.material.fog = false; m.scale.setScalar(1.5); return m;
}

export class World {
  constructor(scene) {
    this.scene = scene; this.chunks = new Map(); this.lights = new Map(); this.landmark = null; this.ahead = 7;
    scene.add(this.hemi = new THREE.HemisphereLight('#ffffff', '#6a5a50', 1.7));
    scene.add(this.sun = new THREE.DirectionalLight('#ffffff', 1.5));
    this.sun.position.set(-6, 12, 8);
  }
  // mapFor(i): কোন টুকরো কোন এলাকার (এন্ডলেসে এলাকা বদলায়)
  load(mapFor, z = 0) {
    for (const c of this.chunks.values()) dispose(c);
    this.chunks.clear(); this.lights.clear(); this.mapFor = mapFor; this.current = null;
    this.update(z, 0);
  }
  atmosphere(map) {
    this.current = map;
    this.scene.background?.dispose?.();
    this.scene.background = skyTexture(map.sky[0], map.sky[1], map.night);
    this.scene.fog = new THREE.Fog(map.fog, 45, map.open ? 240 : 185);
    this.sun.color.set(map.sun); this.sun.intensity = map.night ? .7 : 1.5; this.hemi.intensity = map.night ? 1.15 : 1.7;
    if (this.landmark) { dispose(this.landmark); this.landmark = null; }
    if (map.sangsad) this.scene.add(this.landmark = sangsad());
  }
  isRed(i, t) { return isJunction(i) && ((t + i * 3.7) % 14) < 5.5; }
  update(z, t) {
    const cur = Math.floor(-z / LEN), map = this.mapFor(Math.max(0, cur));
    if (map !== this.current) this.atmosphere(map);
    for (const [i, c] of this.chunks) if (i < cur - 1 || i > cur + this.ahead) { dispose(c); this.chunks.delete(i); this.lights.get(i)?.dispose(); this.lights.delete(i); }
    let budget = this.chunks.size ? 1 : 99; // প্রতি ফ্রেমে একটা, যাতে আটকে না যায়
    for (let i = cur - 1; i <= cur + this.ahead && budget; i++) if (!this.chunks.has(i)) { const c = buildChunk(this.mapFor(Math.max(0, i)), i, this.lights); this.chunks.set(i, c); this.scene.add(c); budget--; }
    for (const [i, m] of this.lights) m.color.set(this.isRed(i, t) ? '#ff2a2a' : '#2bff6a');
    this.landmark?.position.set(0, -2, z - 200);
  }
}
