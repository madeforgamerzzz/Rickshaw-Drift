import * as THREE from 'three';
import { RICKSHAWS, DRIVERS, ACCESSORIES, MAPS, MAP_ORDER, LEVELS, BONUS, DIFFICULTY, RACE_LENGTH, SINS, GOOD_REVIEWS, HEADLINES, BYLINES, MISSIONS, PASSENGERS, ACTIONS, DEFAULT_KEYS } from './data.js';
import { makeRickshaw, dispose, rnd, pick } from './models.js';
import { World } from './world.js';
import { Game } from './game.js';
import { reviewCard, newsCard } from './cards.js';
import { sfx, unlock, opts, voice, loadVoices, setTrack, syncMusic, music, voices } from './audio.js';

const $ = id => document.getElementById(id);
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const DIALOGUES = window.DIALOGUES || {};

// ---------- সেভ ----------
const KEY = 'rickshaw-drift-v1';
const fresh = () => ({ coins: 0, owned: ['ponkhi'], sel: 'ponkhi', drivers: ['boltu'], driver: 'boltu', driverNames: {}, acc: ['none'], looks: {}, player: '', unlocked: 1, stars: {}, best: 0, keys: structuredClone(DEFAULT_KEYS), sound: true, music: true, auto: true, hq: true, missions: null });
let save = fresh();
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
save.keys = { ...structuredClone(DEFAULT_KEYS), ...save.keys };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const spec = () => RICKSHAWS.find(r => r.id === save.sel) || RICKSHAWS[0];
const driverName = d => save.driverNames[d.id] || d.name;
const driverFull = (id = save.driver) => { const d = DRIVERS.find(x => x.id === id) || DRIVERS[0]; return { ...d, look: { ...d.look, ...save.looks[d.id] } }; };
const mapOpen = id => LEVELS.find(l => l.map === id).n <= save.unlocked;

// ---------- দৈনিক মিশন ----------
function missions() {
  const today = new Date().toDateString();
  if (save.missions?.day !== today) {
    const pool = [...MISSIONS].sort(() => Math.random() - .5).slice(0, 3);
    save.missions = { day: today, list: pool.map(m => ({ id: m.id, have: 0, paid: false })) }; store();
  }
  return save.missions.list.map(s => ({ s, m: MISSIONS.find(m => m.id === s.id) }));
}
function progress(count) {
  let won = 0;
  for (const { s, m } of missions()) {
    s.have = Math.min(m.n, s.have + Math.round(count[s.id] || 0));
    if (s.have >= m.n && !s.paid) { s.paid = true; won += 600; }
  }
  return won;
}

// ---------- দৃশ্য ----------
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .1, 450);
let world, game = null, showroom = null, state = 'menu', screen = 'splash', clock = 0;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, save.hq ? 1.75 : 1)); renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 76 : 62; camera.updateProjectionMatrix();
  if (world) world.ahead = save.hq ? 7 : 4;
}
addEventListener('resize', resize);

const rain = (() => {
  const n = 500, a = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = rnd(-14, 14), y = rnd(0, 14), z = rnd(-30, 6); a.set([x, y, z, x, y - .6, z + .1], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: .45 })); l.visible = false; l.frustumCulled = false; scene.add(l); return l;
})();

function showMenuScene(rickSpec = spec(), driver = driverFull()) {
  if (showroom) dispose(showroom);
  showroom = makeRickshaw(rickSpec, rickSpec.name, driver); showroom.position.set(-1.6, 0, -8); scene.add(showroom);
}
const menuMap = () => MAPS[save.lastMap && mapOpen(save.lastMap) ? save.lastMap : 'mohammadpur'];

// ---------- ইনপুট ----------
const down = new Set(), touch = {};
let rebinding = null;
const actionOf = code => Object.keys(ACTIONS).find(a => save.keys[a].includes(code));
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  unlock();
  if (rebinding) {
    e.preventDefault();
    if (e.code !== 'Escape') {
      const old = save.keys[rebinding];
      for (const a in save.keys) if (a !== rebinding && save.keys[a].includes(e.code)) { save.keys[a] = save.keys[a].filter(c => c !== e.code); if (!save.keys[a].length) save.keys[a] = [old[0]]; }
      save.keys[rebinding] = [e.code]; store();
    }
    rebinding = null; show('settings'); return;
  }
  const a = actionOf(e.code);
  if (a && state === 'play') e.preventDefault();
  if (!e.repeat) {
    if (a === 'pause' && (state === 'play' || state === 'pause')) pause(state === 'play');
    if (a === 'bell' && state === 'play') game.bell();
  }
  down.add(e.code);
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
addEventListener('pointerdown', () => unlock());
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(true); });
const held = a => save.keys[a].some(c => down.has(c)) || !!touch[a];
const isTouch = () => document.body.classList.contains('touch');
const input = () => ({ up: held('up') || (isTouch() && save.auto), down: held('down'), left: held('left'), right: held('right'), drift: held('drift'), boost: held('boost') });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
document.querySelectorAll('[data-a]').forEach(b => {
  const a = b.dataset.a;
  const set = v => e => { e.preventDefault(); if (v && a === 'bell' && state === 'play') game.bell(); touch[a] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', set(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
  b.addEventListener('contextmenu', e => e.preventDefault());
});

// ---------- খেলা শুরু / শেষ ----------
let lastCfg, bubbleT = 0, lastNext = null;
const hooks = {
  sfx,
  toast(text, kind = '') { const t = $('toast'); t.className = ''; void t.offsetWidth; t.textContent = bn(text); t.className = 'on ' + kind; },
  say(text, time) { $('bub').textContent = text; bubbleT = time; },
  talk(key, important) { const d = DIALOGUES[key]; if (!d) return; hooks.say(pick(d.lines), 2.1); voice(key, important); },
  end: (win, why) => finish(win, why),
};
function start(cfg) {
  unlock();
  if (game) { game.destroy(); game = null; }
  if (showroom) { dispose(showroom); showroom = null; }
  lastCfg = cfg;
  game = new Game(scene, { ...cfg, spec: spec(), driver: driverFull() }, hooks, world);
  world.load(game.mapFor);
  rain.visible = game.rain;
  state = 'play'; down.clear(); bubbleT = 0; show(null); setTrack(1);
  document.body.classList.add('play'); document.body.classList.toggle('noauto', !save.auto);
  $('toast').className = '';
  if (cfg.mode === 'career') hooks.toast(`বোনাস: ${BONUS[cfg.level.bonus[0]](cfg.level.bonus[1]).text}`, 'good');
  else if (cfg.mode === 'endless') hooks.toast('যত দূর পারেন চালান!');
}
function pause(on) { state = on ? 'pause' : 'play'; down.clear(); show(on ? 'pause' : null); }
function toMenu(to = 'main') {
  if (game) { if (state !== 'over') save.coins += progress(game.count); game.destroy(); game = null; store(); }
  state = 'menu'; document.body.classList.remove('play'); rain.visible = false; setTrack(0);
  world.load(() => menuMap()); showMenuScene(); show(to);
}

function finish(win, why) {
  state = 'over'; document.body.classList.remove('play');
  const g = game, c = g.cfg;
  let title = '', stats = [], rating = g.stars, extra = 0, next = null, note = '';
  const worst = Object.entries(g.sins).sort((a, b) => b[1] * SINS[b[0]].s - a[1] * SINS[a[0]].s)[0];
  const r = g.ride?.r || g.lastRide?.r || g.wait?.r || pick(PASSENGERS);
  let review = worst ? SINS[worst[0]].r : pick(GOOD_REVIEWS);
  if (c.mode === 'career') {
    title = win ? 'লেভেল পাস!' : 'লেভেল ফেল';
    if (win) {
      const got = g.stars >= 4.5 && g.hp >= 60 ? 3 : g.stars >= 3 ? 2 : 1;
      const bonus = BONUS[c.level.bonus[0]](c.level.bonus[1]);
      extra = g.fare + got * 60;
      if (bonus.ok(g)) { extra += 150; note = `বোনাস পূরণ (+${bn(150)}): ${bn(bonus.text)}`; }
      save.stars[c.level.n] = Math.max(save.stars[c.level.n] || 0, got);
      if (c.level.n === save.unlocked && save.unlocked < LEVELS.length) {
        save.unlocked++;
        const nx = LEVELS[save.unlocked - 1];
        if (nx.map !== c.level.map) title = `নতুন ম্যাপ খুলল: ${MAPS[nx.map].name}!`;
      }
      if (c.level.n < LEVELS.length) next = LEVELS[c.level.n]; else title = 'আপনিই রিকশা সম্রাট!';
    } else extra = Math.round(g.fare / 2);
    stats = [['যাত্রী', `${bn(g.trips)}/${bn(c.level.trips)}`], ['ভাড়া', '৳' + bn(g.fare)]];
  } else if (c.mode === 'race') {
    const d = DIFFICULTY[c.diff], place = g.place || 6;
    title = ['চ্যাম্পিয়ন! ১ম', '২য় হলেন', '৩য় হলেন', '৪র্থ হলেন', '৫ম হলেন', '৬ষ্ঠ, সবার শেষে'][place - 1];
    extra = Math.round(d.prize * [1, .55, .3, .12, .05, 0][place - 1]);
    rating = 6 - place - Math.min(1, Object.keys(g.sins).length * .3);
    if (place === 1 && !worst) review = 'মামা রেস জিতল, আমার আত্মা এখনো স্টার্ট লাইনে।';
    stats = [['সময়', bn(g.t.toFixed(1)) + ' সে.'], ['কঠিনতা', d.name]];
  } else {
    const m = Math.round(g.distance), record = m > save.best;
    title = record ? 'নতুন রেকর্ড!' : 'যাত্রা শেষ';
    save.best = Math.max(save.best, m); extra = Math.floor(m / 12);
    rating = Math.min(5, 1 + m / 400);
    stats = [['দূরত্ব', bn(m) + ' মি.'], ['সেরা', bn(save.best) + ' মি.']];
  }
  const total = Math.round(Math.max(0, g.coins + extra) * (1 + (g.driver.coinBonus || 0)));
  const mission = progress(g.count);
  if (mission) note = `দৈনিক মিশন পূরণ! +${bn(mission)} কয়েন`;
  save.coins += total + mission; store();
  stats.push(['কয়েন', '+' + bn(total + mission)]);
  renderer.setSize(1080, 620, false); camera.aspect = 1080 / 620; camera.fov = 58; camera.updateProjectionMatrix();
  if (why === 'wreck' || why === 'mob') { // খবরের ছবি: রিকশা কাছ থেকে
    const p = g.p, m = g.rick; m.visible = true;
    if (why === 'wreck') { m.position.set(p.x, 1.7, p.z); m.rotation.set(.7, .9, .8); camera.position.set(p.x * .4, 2.2, p.z + 5.2); camera.lookAt(p.x, 2.1, p.z); }
    else { m.position.set(p.x, 0, p.z); m.rotation.set(0, .4, .3); g.mob?.m.position.set(p.x, 0, p.z + 2); camera.position.set(p.x * .5 + 1.2, 3.4, p.z - 5.5); camera.lookAt(p.x, 1, p.z + 1); }
  }
  renderer.render(scene, camera);
  const name = save.player.trim() || driverName(g.driver);
  if (why === 'wreck' || why === 'mob') {
    newsCard($('card'), renderer.domElement, {
      headline: pick(HEADLINES[why]).replaceAll('{n}', () => name).replaceAll('{m}', g.mapFor(Math.floor(g.distance / 30)).name),
      byline: pick(BYLINES[why]), stats, date: new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }), kind: why === 'mob' ? 'ধোলাই' : 'উড়াল',
    });
  } else reviewCard($('card'), renderer.domElement, { title, stats, review, rating: Math.max(1, Math.round(rating)), who: `${r.n}, ${r.job}`, map: MAPS[c.mapId].name, extra: note });
  resize(); renderer.render(scene, camera);
  lastNext = next; setTrack(0); show('result');
  $('nextBtn').hidden = !next;
}

// ---------- মেনু ----------
function show(name) {
  screen = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('open', s.id === name));
  wallet();
  ({ main: renderMain, career: renderCareer, race: renderRace, garage: renderGarage, drivers: renderDrivers, settings: renderSettings })[name]?.();
}
const wallet = () => document.querySelectorAll('.wallet').forEach(w => w.textContent = bn(save.coins));
const btn = (label, cls, fn) => { const b = el('button', cls, label); b.onclick = () => { unlock(); sfx('tick'); fn(); }; return b; };

function renderMain() {
  $('hello').textContent = `${save.player.trim() || driverName(driverFull())} • ${spec().name}`;
  const box = $('missions'); box.innerHTML = '';
  box.append(el('b', '', 'আজকের মিশন (প্রতিটা ৬০০ কয়েন)'));
  for (const { s, m } of missions()) box.append(el('span', s.paid ? 'done' : '', `${s.paid ? '✓ ' : ''}${bn(m.text(m.n))} — ${bn(s.have)}/${bn(m.n)}`));
}
function renderCareer() {
  const box = $('levels'); box.innerHTML = '';
  for (const id of MAP_ORDER) {
    const row = el('section'); row.append(el('h3', '', `${MAPS[id].name} ${mapOpen(id) ? '' : '🔒'}`));
    const grid = el('div', 'grid');
    for (const l of LEVELS.filter(l => l.map === id)) {
      const locked = l.n > save.unlocked, s = save.stars[l.n] || 0;
      const b = btn('', 'tile' + (l.n === save.unlocked ? ' cur' : ''), () => { save.lastMap = l.map; start({ mode: 'career', mapId: l.map, level: l }); });
      b.append(el('b', '', locked ? '🔒' : bn(l.n)), el('span', '', l.title), el('i', '', '★'.repeat(s) + '☆'.repeat(3 - s)));
      b.disabled = locked; grid.append(b);
    }
    row.append(grid); box.append(row);
  }
}
let raceMap = 'mohammadpur', raceDiff = 0;
function renderRace() {
  const m = $('raceMaps'); m.innerHTML = '';
  for (const id of MAP_ORDER) { const b = btn(MAPS[id].name + (mapOpen(id) ? '' : ' 🔒'), 'chip' + (id === raceMap ? ' sel' : ''), () => { raceMap = id; world.load(() => MAPS[id]); renderRace(); }); b.disabled = !mapOpen(id); m.append(b); }
  const d = $('raceDiff'); d.innerHTML = '';
  DIFFICULTY.forEach((x, i) => d.append(btn(`${x.name} • ১ম: ${bn(x.prize)} কয়েন`, 'chip' + (i === raceDiff ? ' sel' : ''), () => { raceDiff = i; renderRace(); })));
}
const bar = (label, v, max) => { const d = el('div', 'stat', label), u = el('u'), s = el('s'); s.style.width = Math.min(100, v / max * 100) + '%'; u.append(s); d.append(u); return d; };
function buyButton(owned, selected, price, onBuy, onUse) {
  const b = btn(owned ? (selected ? 'বাছাই করা আছে' : 'এটা নিন') : save.coins >= price ? `কিনুন (${bn(price)})` : `আরও ${bn(price - save.coins)} কয়েন লাগবে`, 'go', () => {
    if (!owned) { if (save.coins < price) return; save.coins -= price; onBuy(); sfx('pick'); }
    onUse(); store();
  });
  b.disabled = (owned && selected) || (!owned && save.coins < price);
  return b;
}
function listItem(name, right, color, sel, fn) {
  const b = btn('', 'car' + (sel ? ' sel' : ''), fn), dot = el('b', '', '●'); dot.style.color = color;
  b.append(dot, el('span', '', name), el('em', '', right)); return b;
}
function renderGarage(preview = save.sel) {
  const list = $('cars'); list.innerHTML = '';
  for (const r of RICKSHAWS) list.append(listItem(r.name, save.sel === r.id ? 'চালাচ্ছেন ✓' : save.owned.includes(r.id) ? 'আপনার' : bn(r.price) + ' কয়েন', r.color === '#3f4a57' ? '#aebdd0' : r.color, r.id === preview, () => { showMenuScene(r); renderGarage(r.id); }));
  const r = RICKSHAWS.find(x => x.id === preview), owned = save.owned.includes(r.id);
  $('carInfo').replaceChildren(el('p', '', r.ability), bar('স্পিড', r.top, 14), bar('পিকআপ', r.accel, 8.5), bar('কন্ট্রোল', r.grip, 8),
    buyButton(owned, save.sel === r.id, r.price, () => save.owned.push(r.id), () => { save.sel = r.id; show('garage'); }));
}
function renderDrivers(preview = save.driver) {
  const list = $('driverList'); list.innerHTML = '';
  for (const d of DRIVERS) list.append(listItem(driverName(d), save.driver === d.id ? 'সিটে ✓' : save.drivers.includes(d.id) ? 'আপনার' : bn(d.price) + ' কয়েন', d.shirt === '#111111' ? '#aaa' : d.shirt, d.id === preview, () => { showMenuScene(spec(), driverFull(d.id)); renderDrivers(d.id); }));
  const d = DRIVERS.find(x => x.id === preview), owned = save.drivers.includes(d.id), info = $('driverInfo');
  info.replaceChildren(el('p', '', d.perk), buyButton(owned, save.driver === d.id, d.price, () => save.drivers.push(d.id), () => { save.driver = d.id; showMenuScene(); show('drivers'); }));
  if (!owned) return;
  const name = el('input'); name.value = driverName(d); name.maxLength = 20; name.placeholder = 'ড্রাইভারের নাম';
  name.onchange = () => { save.driverNames[d.id] = name.value.trim(); store(); renderDrivers(d.id); };
  info.append(el('label', '', 'ড্রাইভারের নাম বদলান'), name);
  const look = driverFull(d.id).look;
  for (const [slot, cat] of Object.entries(ACCESSORIES)) {
    const row = el('div', 'chips'); row.append(el('label', '', cat.label));
    for (const [id, label, price] of cat.items) {
      const have = id === 'none' || save.acc.includes(id), on = (look[slot] || 'none') === id;
      const b = btn(have ? label : `${label} ${bn(price)}🪙`, 'chip mini' + (on ? ' sel' : ''), () => {
        if (!have) { if (save.coins < price) return; save.coins -= price; save.acc.push(id); sfx('pick'); }
        (save.looks[d.id] ||= {})[slot] = id; store(); showMenuScene(spec(), driverFull(d.id)); wallet(); renderDrivers(d.id);
      });
      b.disabled = !have && save.coins < price; row.append(b);
    }
    info.append(row);
  }
}
const keyName = c => c.replace(/^Key|^Digit/, '').replace(/^Arrow/, 'Arrow ').replace(/(Shift|Control|Alt)(Left|Right)/, (_, k, s) => `${k} (${s[0]})`);
function renderSettings() {
  const box = $('keymap'); box.innerHTML = '';
  for (const [a, label] of Object.entries(ACTIONS)) {
    const row = el('div', 'keyrow'); row.append(el('span', '', label));
    row.append(btn(rebinding === a ? 'নতুন কী চাপুন…' : save.keys[a].map(keyName).join(' / '), 'chip' + (rebinding === a ? ' sel' : ''), () => { rebinding = a; renderSettings(); document.activeElement?.blur(); }));
    box.append(row);
  }
  const t = $('toggles'); t.innerHTML = '';
  for (const [k, label] of [['sound', 'শব্দ'], ['music', 'মিউজিক'], ['auto', 'মোবাইলে অটো প্যাডেল'], ['hq', 'হাই গ্রাফিক্স']])
    t.append(btn(`${label}: ${save[k] ? 'চালু' : 'বন্ধ'}`, 'chip' + (save[k] ? ' sel' : ''), () => { save[k] = !save[k]; opts.sound = save.sound; opts.music = save.music; store(); resize(); syncMusic(); renderSettings(); }));
  const found = Object.values(voices).reduce((n, v) => n + v.length, 0);
  $('audioStatus').textContent = `আপনার অডিও পাওয়া গেছে: গান ${bn(music.filter(Boolean).length)}/২, ভয়েস ${bn(found)}টি`;
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  unlock(); sfx('tick'); rebinding = null;
  const to = b.dataset.go;
  if (to === 'main' && state !== 'menu') return toMenu();
  if (screen === 'garage' || screen === 'drivers') showMenuScene();
  if (to === 'endless') return start({ mode: 'endless', mapId: pick(MAP_ORDER.filter(mapOpen)) });
  show(to);
}));
$('enter').onclick = () => { unlock(); save.player = $('player').value.trim(); store(); sfx('bell'); show('main'); };
$('raceStart').onclick = () => { save.lastMap = raceMap; start({ mode: 'race', mapId: raceMap, diff: raceDiff }); };
$('resume').onclick = () => pause(false);
$('retry').onclick = $('again').onclick = () => start(lastCfg);
$('nextBtn').onclick = () => { save.lastMap = lastNext.map; start({ mode: 'career', mapId: lastNext.map, level: lastNext }); };
$('menuBtn').onclick = () => toMenu(lastCfg.mode === 'career' ? 'career' : 'main');
$('resetKeys').onclick = () => { save.keys = structuredClone(DEFAULT_KEYS); rebinding = null; store(); renderSettings(); };
$('wipe').onclick = () => { if (confirm('সব কয়েন, রিকশা, ড্রাইভার আর লেভেল মুছে যাবে। ঠিক আছে?')) { save = fresh(); store(); toMenu('settings'); } };
$('pauseBtn').onclick = () => pause(true);
$('saveCard').onclick = () => $('card').toBlob(async blob => {
  const file = new File([blob], 'rickshaw-card.png', { type: 'image/png' });
  try { if (isTouch() && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch { return; }
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
});

// ---------- লুপ ----------
const v3 = new THREE.Vector3();
const meter = (id, v) => $(id).style.width = Math.max(0, Math.min(100, v)) + '%';
function hud() {
  const g = game, p = g.p, c = g.cfg;
  $('coins').textContent = bn(g.coins);
  $('speed').textContent = bn(Math.round(p.v * 3.6)) + ' কিমি';
  meter('hp', g.hp); $('hp').style.background = g.hp > 55 ? '#2fd07a' : g.hp > 30 ? '#ffb020' : '#ff4d3a';
  meter('boost', g.boost); meter('drift', p.charge * 100);
  $('stars').hidden = c.mode === 'race'; $('stars').firstElementChild.style.width = g.stars * 20 + '%';
  $('rageRow').hidden = !g.ride || c.mode === 'race';
  meter('rage', g.rage); $('face').textContent = g.rage > 75 ? '🤬' : g.rage > 50 ? '😠' : g.rage > 25 ? '😐' : '😊';
  const threat = g.mob ? `😡 পাবলিক পিছনে: ${bn(Math.max(0, Math.round(g.mob.gap)))} মি.` : g.cop ? `🚓 পুলিশ পিছনে: ${bn(Math.max(0, Math.round(g.cop.gap)))} মি.` : g.thief ? `🏃 ছিনতাইকারী: ${bn(Math.max(0, Math.round(p.z - g.thief.o.z)))} মি.` : '';
  $('threat').hidden = !threat; $('threat').textContent = threat;
  let a, b, line = null;
  if (c.mode === 'race') { a = `${['১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ'][g.rank - 1]} স্থান`; b = `ফিনিশ ${bn(Math.max(0, Math.round(RACE_LENGTH - g.distance)))} মি.`; line = g.distance / RACE_LENGTH; }
  else if (c.mode === 'endless') { a = `${bn(Math.round(g.distance))} মি.`; b = `${g.mapFor(Math.floor(g.distance / 30)).name} • সেরা ${bn(save.best)} মি.`; }
  else {
    const z = g.wait ? g.wait.z : g.ride?.to, d = Math.max(0, Math.round((p.z - z) / 5) * 5);
    a = g.ride ? `${g.ride.r.n} → ${g.ride.place}` : g.wait ? 'যাত্রী তুলুন (বামে)' : 'শেষ!';
    b = `${g.ride || g.wait ? bn(d) + ' মি.  •  ' : ''}ট্রিপ ${bn(g.trips)}/${bn(c.level.trips)}`;
    if (g.ride) line = Math.max(0, g.ride.time / g.ride.full);
  }
  $('job1').textContent = a; $('job2').textContent = b;
  $('bar').hidden = line === null;
  if (line !== null) { const f = $('bar').firstElementChild; f.style.width = line * 100 + '%'; f.style.background = c.mode === 'race' || line > .45 ? '#2fd07a' : line > .2 ? '#ffb020' : '#ff4d3a'; }
  const bub = $('bub');
  if (bubbleT > 0) { v3.set(p.x, 3, p.z).project(camera); bub.style.display = 'block'; bub.style.transform = `translate(${Math.max(115, Math.min(innerWidth - 115, (v3.x + 1) / 2 * innerWidth))}px, ${(1 - v3.y) / 2 * innerHeight}px) translate(-50%,-100%)`; }
  else bub.style.display = 'none';
}

function tick(dt) {
  clock += dt;
  if (state === 'play') { bubbleT -= dt; game.update(dt, input()); }
  if (game) {
    const p = game.p, k = game.shake, lift = game.fly?.y || 0, fast = p.boosting || p.kick > 0;
    world.update(p.z, game.t);
    camera.position.set(p.x * .65 + (Math.random() - .5) * k, 3.7 + lift * .35 + (Math.random() - .5) * k, p.z + 6.4 + (fast ? .5 : 0) + lift * .3);
    camera.lookAt(p.x * .8, 1.4 + lift * .8, p.z - 7);
    const fov = (camera.aspect < .8 ? 76 : 62) + (fast && state === 'play' ? 8 : 0);
    if (state === 'play' && Math.abs(camera.fov - fov) > .2) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
    if (rain.visible) rain.position.set(p.x, -((clock * 14) % 5), p.z);
    if (state === 'play') hud(); else $('bub').style.display = 'none';
  } else if (showroom) {
    world.update(0, clock);
    showroom.rotation.y = clock * .5 + .6;
    const wide = camera.aspect > 1, shop = screen === 'garage' || screen === 'drivers';
    camera.position.set(wide ? .6 : -1.6, 2.6, -2.6);
    camera.lookAt(wide ? (shop ? -.4 : 1.3) : -1.6, wide ? 1.3 : (shop ? -1.3 : .4), -9);
  }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (window.G.manual) return;
  tick(dt); renderer.render(scene, camera);
}

async function boot() {
  try { await Promise.all([600, 800].map(w => document.fonts.load(`${w} 40px "Baloo Da 2"`, 'রিকশা abc'))); } catch {}
  opts.sound = save.sound; opts.music = save.music; loadVoices(DIALOGUES);
  world = new World(scene); resize(); toMenu('splash');
  $('player').value = save.player;
  window.G = { manual: false, get game() { return game; }, get state() { return state; }, get save() { return save; }, start, tick, render: () => renderer.render(scene, camera), renderer, music, voices };
  requestAnimationFrame(frame);
}
boot();
