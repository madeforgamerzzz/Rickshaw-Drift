// খেলার নিয়ম: চালানো, ট্রাফিক, ড্যামেজ, রাগ, বুস্ট, পুলিশ, পাবলিক, ছিনতাই, যাত্রী, রেস।
import * as THREE from 'three';
import { KINDS, Builder, MAT, makeKind, makeProtest, makeCoin, makeBeacon, makeMob, makePickup, makeRickshaw, setRiders, dispose, rnd, pick } from './models.js';
import { PASSENGERS, SINS, BOTS, DIFFICULTY, RACE_LENGTH, MAPS, MAP_ORDER } from './data.js';
import { LEN, isJunction } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const HW = .7, HL = 1.3;
const TOUR = 900; // এন্ডলেসে কত মিটার পরপর এলাকা বদলায়

export class Game {
  // cfg: {mode:'career'|'race'|'endless', mapId, level, diff, spec, driver}
  constructor(scene, cfg, hooks, world) {
    this.scene = scene; this.cfg = cfg; this.hooks = hooks; this.world = world; this.spec = cfg.spec; this.driver = cfg.driver;
    this.map = MAPS[cfg.mapId];
    const first = MAP_ORDER.indexOf(cfg.mapId);
    this.mapFor = cfg.mode === 'endless' ? i => MAPS[MAP_ORDER[(first + Math.floor(i * LEN / TOUR)) % MAP_ORDER.length]] : () => this.map;
    this.rain = !!cfg.level?.rain || (cfg.mode !== 'career' && Math.random() < .18);
    this.t = 0; this.stars = 5; this.hp = 100; this.rage = 10; this.boost = 45; this.coins = 0; this.fare = 0; this.trips = 0; this.hits = 0; this.sins = {};
    this.count = { coin: 0, cut: 0, trip: 0, thief: 0, dist: 0, win: 0 };
    this.things = []; this.items = []; this.bots = []; this.debris = [];
    this.p = { x: -this.map.half * .45, z: 0, v: 0, vx: 0, yaw: 0, roll: 0, safe: 2, hop: 0, charge: 0, kick: 0, shield: 0, bellCd: 0, hold: 0, drifting: false, boosting: false, wrong: 0 };
    this.rick = makeRickshaw(this.spec, this.spec.name, this.driver); scene.add(this.rick);
    this.spawnAt = 35; this.coinAt = 22; this.pickAt = 90; this.talkT = 3; this.combo = 0; this.comboT = 0; this.angry = false; this.line = -1;
    this.over = null; this.ride = null; this.wait = null; this.beacon = null; this.shake = 0; this.mob = null; this.cop = null; this.thief = null; this.copCd = 8;
    this.thiefT = cfg.level?.snatch ? rnd(9, 16) : rnd(28, 50);
    if (cfg.mode === 'endless') { this.ride = { r: pick(PASSENGERS) }; setRiders(this.rick, [this.ride.r.c, '#5a4a9c']); }
    if (cfg.mode === 'career') this.newFare(55);
    if (cfg.mode === 'race') this.setupRace();
    this.apply(0);
  }
  setupRace() {
    this.countdown = 3.2; const d = DIFFICULTY[this.cfg.diff], H = this.map.half;
    BOTS.forEach((bt, i) => {
      const m = makeRickshaw({ ...this.spec, color: bt.color, hood: '#333a48' }, bt.name, { shirt: bt.color, lungi: '#2d3348', size: 1, look: i % 2 ? { head: 'gamchaHead' } : { face: 'mustache' } }); this.scene.add(m);
      this.bots.push({ ...bt, m, x: [-.72, .02, .38, .74, -.2][i] * H, z: i === 4 ? -4 : -(i % 2) * 2.5, v: 0, tx: 0, think: 0, stun: 0, boost: 0, cd: rnd(4, 14), top: d.top * [1.02, 1, .97, .945, .92][i], done: 0 });
    });
    const f = new THREE.Group();
    for (let i = 0; i < 32; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(H / 8, .55, .1), new THREE.MeshBasicMaterial({ color: (i + (i > 15)) % 2 ? '#111' : '#fff' })); q.position.set(-H + (i % 16 + .5) * H / 8, i > 15 ? 5 : 5.55, 0); f.add(q); }
    f.position.z = -RACE_LENGTH; this.finish = f; this.scene.add(f);
  }
  destroy() {
    [this.rick, this.beacon, this.finish, this.wait?.m, this.mob?.m, this.cop?.m, ...this.things.map(o => o.m), ...this.items.map(o => o.m), ...this.bots.map(b => b.m), ...this.debris.map(d => d.m)].forEach(o => o && dispose(o));
  }
  get H() { return this.halfAt(this.p.z); }
  get density() { const c = this.cfg; return c.mode === 'career' ? c.level.density : c.mode === 'race' ? .8 + c.diff * .2 : .8 + Math.min(1, this.distance / 2800); }
  get distance() { return Math.max(0, -this.p.z); }
  halfAt(z) { return this.mapFor(Math.max(0, Math.floor(-z / LEN))).half; }

  // যাত্রী কথা বলে: পর্দায় লেখা, আর audio/voice-এ ফাইল থাকলে গলা
  talk(key, important) {
    if (this.cfg.mode === 'race' && !['hit', 'bigHit', 'crash', 'boost'].includes(key)) return;
    if (!this.ride && !['mob', 'beaten', 'escaped', 'police', 'repair', 'protest', 'crash'].includes(key)) return;
    if (!important && this.talkT > 0) return;
    this.talkT = rnd(3.5, 5.5); this.hooks.talk(key, important);
  }

  newFare(ahead) {
    const z = this.p.z - ahead;
    this.wait = { r: pick(PASSENGERS.filter(r => r !== this.lastR)), z };
    this.lastR = this.wait.r;
    const g = makeKind('ped', 1); g.position.set(-this.halfAt(z) - .5, .2, z); this.wait.m = g; this.scene.add(g);
    this.setBeacon('#ffd43b', z);
  }
  setBeacon(color, z) {
    if (this.beacon) dispose(this.beacon);
    this.beacon = color ? makeBeacon(color) : null;
    if (this.beacon) { this.beacon.position.set(-this.halfAt(z) + 1.6, 0, z); this.scene.add(this.beacon); }
  }

  // ---------- রাস্তায় কী আসবে ----------
  add(kind, x, z, extra = {}) {
    const m = extra.m || makeKind(kind);
    const k = KINDS[kind] || {};
    const o = { kind, m, x, z, hw: k.hw, hl: k.hl, v: 0, dir: 1, vx: 0, sin: k.sin, ...extra };
    m.position.set(x, 0, z); if (o.dir < 0) m.rotation.y = Math.PI;
    this.things.push(o); this.scene.add(m); return o;
  }
  free(x, z, len) { return !this.things.some(o => Math.abs(o.x - x) < 1.8 && Math.abs(o.z - z) < o.hl + len); }
  vehicle(x, z, dir) {
    const map = this.mapFor(Math.max(0, Math.floor(-z / LEN)));
    const list = map.half > 5.5 ? ['rickshaw', 'cng', 'cng', 'auto', 'car', 'car', 'micro', 'bus', 'truck', 'bike', 'leguna'] : ['rickshaw', 'rickshaw', 'cng', 'cng', 'auto', 'auto', 'bike', 'car'];
    if (map.tomtom) list.push('tomtom', 'tomtom');
    const k = pick(list);
    if (this.free(x, z, KINDS[k].hl + 2)) this.add(k, x, z, { dir, v: KINDS[k].v * rnd(.5, .85) });
  }
  spawn(z) {
    const H = this.halfAt(z), d = this.density, lane = H * .5, r = Math.random(), L = this.cfg.level;
    if (r < .33) { this.vehicle(-lane + rnd(-.7, .9), z, 1); if (Math.random() < d * .3) this.vehicle(-H + 1.1, z - rnd(6, 10), 1); }
    else if (r < .53) { this.vehicle(lane + rnd(-.3, .6), z - 25, -1); if (Math.random() < d * .2) this.vehicle(H - 1, z - 34, -1); }
    else if (r < .64) { const s = Math.random() < .5 ? -1 : 1, n = 1 + Math.floor(Math.random() * d * 2); for (let i = 0; i < n; i++) this.add('ped', s * (H + .3 + i), z - i * .8, { vx: -s * rnd(.9, 1.6), walk: true }); }
    else if (r < .71) { const s = Math.random() < .5 ? -1 : 1; this.add('dog', s * rnd(H * .3, H + .5), z, { vx: -s * rnd(.6, 2.2), walk: true }); }
    else if (r < .78) { const s = Math.random() < .5 ? -1 : 1; this.add(Math.random() < .22 ? 'cow' : 'van', s * (H - .9), z); }
    else if (r < .86) this.add('hole', rnd(-H + 1, H - 1), z);
    else if (r < .93 && (d > .85 || L?.protest)) {
      const w = H * rnd(.8, 1.05), s = Math.random() < .5 ? -1 : 1;
      this.add('protest', s * (H - w / 2), z, { m: makeProtest(w), hw: w / 2 - .15, hl: 1.4, sin: 'protest' });
      this.hooks.toast('সামনে আন্দোলন! পাশ কাটান', 'bad'); this.talk('protest'); this.spawnAt += 14;
    } else if (r < .97 && d > .8 && this.cfg.mode !== 'race') {
      this.add('ambulance', lane, z - 40, { dir: -1, v: 9, siren: true });
    } else if (d > .75) {
      let gap = Math.floor(rnd(0, 3)); const lanes = [-H * .66, 0, H * .66];
      for (let row = 0; row < 3; row++) {
        lanes.forEach((x, i) => { if (i !== gap && Math.random() < .85) this.add(pick(['rickshaw', 'cng', 'auto', 'bike']), x, z - row * 8, { v: .6 }); });
        gap = clamp(gap + pick([-1, 0, 1]), 0, 2);
      }
      this.hooks.toast('জ্যাম! ফাঁক গলে বের হন', 'bad'); this.spawnAt += 24;
    } else this.add('van', -H + .9, z);
  }
  addItem(type, x, z) {
    const m = type === 'coin' ? makeCoin() : makePickup(type);
    m.position.set(x, .95, z); this.items.push({ type, m }); this.scene.add(m);
  }
  spawnCoins(z) {
    const H = this.halfAt(z), x = rnd(-H + 1, H - 1), bend = rnd(-.45, .45);
    for (let i = 0; i < 6; i++) this.addItem('coin', clamp(x + bend * i, -H + .8, H - .8), z - i * 1.8);
  }

  bell() {
    const p = this.p; if (p.bellCd > 0 || this.over) return;
    p.bellCd = .5; this.hooks.sfx('bell'); this.hooks.say('টিং টিং!', .7);
    const power = this.spec.bell || 1, range = 18 * power, H = this.H;
    for (const o of this.things) {
      const d = p.z - o.z; if (d < 0 || d > range) continue;
      const side = o.x >= p.x ? 1 : -1;
      if (o.kind === 'ped' || o.kind === 'dog') { o.vx = side * 5; o.flee = true; }
      else if (o.kind === 'protest') { if (power > 1.5 && !o.flee) { o.flee = true; o.vx = side * 3; } else if (!o.told) { o.told = true; this.hooks.toast('বেলে মিছিল সরে না মামা!', 'bad'); } }
      else if ((o.kind === 'rickshaw' || o.kind === 'cng') && o.dir === 1 && d < 12) o.tx = clamp(o.x + side * 1.3, -H + .8, H - .8);
    }
  }

  shatter(x, z, color, n) {
    for (let i = 0; i < n; i++) {
      const b = new Builder();
      if (i % 3 === 0) b.torus(.25, .05, 0, 0, 0, '#17171a'); else b.box(rnd(.08, .35), rnd(.05, .2), rnd(.08, .35), 0, 0, 0, Math.random() < .5 ? color : pick(['#c9ced6', '#ffd43b', '#333333']));
      const m = new THREE.Mesh(b.geo(), MAT); m.position.set(x, .9, z); this.scene.add(m);
      this.debris.push({ m, v: new THREE.Vector3(rnd(-5, 5), rnd(3, 9), rnd(-8, 3)), life: rnd(1, 2.4) });
    }
  }
  hurt(key, o) {
    const p = this.p, sin = SINS[key], race = this.cfg.mode === 'race';
    if (o && this.spec.shield && p.shield <= 0) { p.shield = this.spec.shield; p.safe = 1.2; this.hooks.toast('লোহার গায়ে লাগে না!', 'good'); this.hooks.sfx('clang'); return; }
    this.sins[key] = (this.sins[key] || 0) + 1; this.combo = 0;
    this.hooks.toast(sin.t, 'bad');
    if (o) {
      this.hits++; p.safe = 1.5; p.hop = 1; this.shake = .5; p.charge = 0;
      if (key === 'hole') { p.v *= .65; this.shake = .25; }
      else { p.v = Math.min(p.v, 4) * .45; p.vx = (p.x >= o.x ? 1 : -1) * 6; this.shatter((p.x + o.x) / 2, p.z - 1, this.spec.color, 7); if (o.m && !['protest', 'bus', 'truck'].includes(o.kind)) { o.tilt = (o.x >= p.x ? -1 : 1) * .25; o.v *= .3; } }
      this.hooks.sfx(key === 'dog' ? 'bark' : 'crash');
      this.hp -= sin.hp * (this.spec.armor || 1) * (this.driver.armorX || 1) * (race ? .6 : 1);
      this.talk(key === 'big' ? 'bigHit' : 'hit', true);
    }
    if (this.ride) { this.rage = clamp(this.rage + sin.rage * (this.driver.rageX || 1), 0, 100); this.ride.dirty = true; }
    if (!race) this.stars = Math.max(0, this.stars - sin.s);
    if (this.hp <= 0) return this.wreck(o);
    if (o && this.hp < 35 && !this.warned) { this.warned = true; this.hooks.toast('রিকশার অবস্থা খারাপ! রেঞ্চ খুঁজুন', 'bad'); }
    if (this.cfg.mode === 'career' && this.stars <= 0) this.end(false, 'stars');
    if (!race && key === 'ped' && !this.mob && !this.over) this.startMob();
  }
  // শেষ ধাক্কা: রিকশা আকাশে
  wreck(o) {
    if (this.over) return;
    this.hp = 0; this.end(false, 'wreck'); this.over.wait = 2.6;
    this.fly = { vy: 9.5, y: 0, side: o && this.p.x < o.x ? -1 : 1 };
    this.shatter(this.p.x, this.p.z, this.spec.color, 26); this.shake = 1;
    this.hooks.sfx('smash'); this.talk('crash', true); this.hooks.toast('উড়ে গেলেন মামা!!', 'bad');
  }
  end(win, why) {
    if (this.over) return;
    this.over = { win, why, wait: win ? .8 : 1.3 };
    this.setBeacon(null);
  }

  // ---------- পাবলিক, পুলিশ, ছিনতাইকারী ----------
  startMob() {
    const m = makeMob(); this.scene.add(m);
    this.mob = { m, gap: 13, t: 0, x: this.p.x };
    this.hooks.toast('পাবলিক ক্ষেপেছে! পালান!', 'bad'); this.hooks.sfx('shout'); this.talk('mob', true);
  }
  startCop() {
    if (this.cop || this.copCd > 0 || this.cfg.mode === 'race' || this.over) return;
    const m = makeKind('police'); this.scene.add(m);
    this.cop = { m, gap: 16, t: 0, x: this.p.x, siren: 2 };
    this.hooks.toast('ট্রাফিক পুলিশ পিছনে! ধরা দিয়েন না', 'bad'); this.hooks.sfx('whistle'); this.hooks.sfx('siren'); this.talk('police', true);
  }
  chase(c, dt, speed, dur, caught, escaped) {
    const p = this.p; c.t += dt;
    c.gap = Math.min(c.gap + (p.v - speed) * dt, 40);
    c.x = lerp(c.x, p.x, 1 - Math.exp(-2 * dt));
    c.m.position.set(c.x, Math.abs(Math.sin(this.t * 11)) * .12, p.z + Math.max(c.gap, 1));
    if (this.over) return false;
    if (c.gap < 2.2) { caught(); return true; }
    if (c.gap > 30 || c.t > dur) { escaped(); return true; }
    return false;
  }
  chases(dt) {
    const S = this.spec;
    if (this.mob && this.chase(this.mob, dt, Math.min(6.6 + this.mob.t * .22, 9.4) * (this.driver.armorX ? .88 : 1), 17,
      () => { this.hooks.sfx('shout'); this.p.v = 0; this.talk('beaten', true); this.end(false, 'mob'); },
      () => { this.hooks.toast('পালিয়ে বাঁচলেন!', 'good'); this.talk('escaped', true); this.coins += 25; })) { if (this.over?.why !== 'mob') { dispose(this.mob.m); this.mob = null; } }
    this.copCd -= dt;
    if (this.cop) {
      if ((this.cop.siren -= dt) < 0) { this.cop.siren = 3.5; this.hooks.sfx('siren'); }
      if (this.chase(this.cop, dt, Math.min(8 + this.cop.t * .16, S.top + .6), 16,
        () => { const fine = 60 + Math.round(this.coins * .3); this.coins = Math.max(0, this.coins - fine); this.p.hold = 2.2; this.stars = Math.max(0, this.stars - .5); this.hooks.toast(`পুলিশ ধরেছে! জরিমানা ${fine} কয়েন`, 'bad'); this.hooks.sfx('whistle'); if (this.ride) this.rage = Math.min(100, this.rage + 15); },
        () => this.hooks.toast('পুলিশকে ফাঁকি দিলেন!', 'good'))) { dispose(this.cop.m); this.cop = null; this.copCd = 20; }
    }
    // ছিনতাইকারী: যাত্রীর ব্যাগ নিয়ে সামনে ছোটে
    const T = this.thief;
    if (!T) {
      if (this.ride && this.cfg.mode !== 'race' && !this.mob && !this.over && (this.thiefT -= dt) < 0) {
        this.thiefT = this.cfg.level?.snatch ? rnd(18, 28) : rnd(45, 80);
        const o = this.add('thief', this.p.x > 0 ? this.p.x - 1.6 : this.p.x + 1.6, this.p.z - 3, { thief: true });
        this.thief = { o, t: 0, dodge: 0, tx: o.x };
        this.hooks.toast('ছিনতাইকারী ব্যাগ নিল! ধাওয়া করে ধরুন!', 'bad'); this.hooks.sfx('whistle'); this.talk('snatcher', true);
      }
    } else if (!this.over) {
      T.t += dt; const o = T.o, H = this.H, ahead = this.p.z - o.z;
      const v = T.t < 3 ? this.p.v + 4 : Math.max(5.2, S.top * .93 - T.t * .3); // শুরুতে জোরে, তারপর হাঁপিয়ে যায়
      o.z -= v * dt;
      if ((T.dodge -= dt) < 0) { T.dodge = rnd(.9, 1.8); T.tx = rnd(-H + .8, H - .8); }
      o.x += clamp(T.tx - o.x, -2.6 * dt, 2.6 * dt);
      o.m.position.set(o.x, Math.abs(Math.sin(this.t * 14)) * .18, o.z);
      if (Math.abs(ahead) < 1.9 && Math.abs(o.x - this.p.x) < 1.35) { this.count.thief++; this.coins += 90; this.rage = Math.max(0, this.rage - 30); this.hooks.toast('ধরলেন! বকশিশ +৯০', 'good'); this.hooks.sfx('pick'); this.talk('caught', true); this.dropThief(); }
      else if (ahead > 55 || T.t > 22 || !this.ride) { this.coins = Math.max(0, this.coins - 30); this.rage = Math.min(100, this.rage + 20); this.hooks.toast('ছিনতাইকারী পালাল...', 'bad'); this.dropThief(); }
    }
  }
  dropThief() { const i = this.things.indexOf(this.thief.o); if (i >= 0) this.things.splice(i, 1); dispose(this.thief.o.m); this.thief = null; }

  // ---------- প্রতি ফ্রেম ----------
  update(dt, input) {
    const p = this.p, S = this.spec, H = this.H, race = this.cfg.mode === 'race';
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown); this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      if (before !== now) { this.hooks.toast(now > 0 && now <= 3 ? '৩২১'[3 - now] : 'চলো!', 'good'); this.hooks.sfx(now > 0 ? 'tick' : 'bell'); }
      this.apply(dt); return;
    }
    this.t += dt; this.talkT -= dt; this.comboT -= dt; if (this.comboT < 0) this.combo = 0;
    for (const k of ['safe', 'bellCd', 'shield', 'hold', 'kick']) p[k] -= dt;
    p.hop = Math.max(0, p.hop - dt * 3); this.shake *= Math.exp(-5 * dt);
    this.moveDebris(dt);
    if (this.fly) { this.flying(dt); this.finishCheck(dt); return; }
    const inp = this.over || p.hold > 0 ? { down: true } : input;
    const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), grip = this.rain ? .72 : 1;

    const drifting = !!(inp.drift && steer && p.v > 5);
    if (drifting) { p.charge = Math.min(1, p.charge + dt * .9); p.v -= dt * .7; this.boost = Math.min(100, this.boost + 7 * dt); }
    else if (p.drifting && p.charge > .3 && !inp.down) { p.kick = p.charge * 1.4 * (S.boostPow || 1); this.hooks.sfx('boost'); this.hooks.toast('ড্রিফট বুস্ট!', 'good'); p.charge = 0; }
    else if (!inp.drift) p.charge = Math.max(0, p.charge - dt);
    p.drifting = drifting;
    const want = !!inp.boost && this.boost > 1 && !inp.down;
    if (want && !p.boosting) { this.hooks.sfx('boost'); this.talk('boost'); }
    p.boosting = want;
    if (want) this.boost = Math.max(0, this.boost - 24 * dt); else this.boost = Math.min(100, this.boost + (S.regen || 0) * dt);
    const fast = want || p.kick > 0;
    const top = S.top + (fast ? 5 * (S.boostPow || 1) : 0) - (this.hp < 30 ? 1.5 : 0);
    if (inp.down) p.v -= (p.hold > 0 ? 30 : 14) * dt * grip;
    else if (fast) p.v += (top - p.v) * 2.6 * dt;
    else if (inp.up) p.v += (p.v < top ? S.accel * (this.driver.accelX || 1) * (1 - p.v / top * .55) : -5) * dt;
    else p.v -= 2.4 * dt;
    p.v = clamp(p.v, 0, 24);
    const side = steer * (drifting ? 8.5 : S.grip) * Math.min(1, p.v / 4);
    p.vx = lerp(p.vx, side, 1 - Math.exp(-(drifting ? 5 : 10) * grip * grip * dt));
    p.x += p.vx * dt;
    if (Math.abs(p.x) > H - .75) { p.x = Math.sign(p.x) * (H - .75); p.vx = 0; p.v *= 1 - dt; }
    const before = p.z;
    p.z -= p.v * dt; this.count.dist += before - p.z;
    p.yaw = lerp(p.yaw, -p.vx * (drifting ? .085 : .032), 1 - Math.exp(-9 * dt));
    p.roll = lerp(p.roll, drifting ? steer * .2 : steer * .03 * Math.min(1, p.v / 8), 1 - Math.exp(-8 * dt));

    if (!race && !this.over) this.rules(dt, before);

    const travelled = -p.z;
    if (travelled + 100 > this.spawnAt) {
      const z = -this.spawnAt;
      const nearStop = [this.wait?.z, this.ride?.to].some(s => s != null && Math.abs(z - s) < 18);
      if (!nearStop && !isJunction(Math.floor(this.spawnAt / LEN)) && !(race && this.spawnAt > RACE_LENGTH - 25)) this.spawn(z);
      this.spawnAt += rnd(9, 14) / this.density;
    }
    if (travelled + 80 > this.coinAt) { this.spawnCoins(-this.coinAt); this.coinAt += rnd(26, 42); }
    if (travelled + 80 > this.pickAt) {
      const H2 = this.halfAt(-this.pickAt), fix = !race && this.hp < 75 && Math.random() < (this.hp < 40 ? .75 : .4);
      this.addItem(fix ? 'fix' : 'batt', rnd(-H2 + 1, H2 - 1), -this.pickAt); this.pickAt += rnd(75, 120);
    }

    this.moveThings(dt);
    this.moveItems(dt);
    if (race) this.moveBots(dt);
    if (this.cfg.mode === 'career' && !this.over) this.fares(dt);
    this.chases(dt);
    if (!race) this.mood(dt);

    if (Math.random() < dt * .8 && this.things.some(o => o.v && p.z - o.z > 0 && p.z - o.z < 24)) this.hooks.sfx('horn');
    this.apply(dt);
    this.finishCheck(dt);
  }
  finishCheck(dt) { if (this.over && (this.over.wait -= dt) < 0 && !this.over.sent) { this.over.sent = true; this.hooks.end(this.over.win, this.over.why); } }
  flying(dt) {
    const f = this.fly, r = this.rick; f.vy -= 8 * dt; f.y = Math.max(0, f.y + f.vy * dt);
    this.p.z -= 4 * dt; this.p.x = clamp(this.p.x + f.side * 1.5 * dt, -this.H, this.H);
    r.visible = true; r.position.set(this.p.x, f.y, this.p.z);
    if (f.y > 0 || f.vy > 0) { r.rotation.x += 4.5 * dt; r.rotation.z += f.side * 3 * dt; }
  }
  moveDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= dt; d.v.y -= 16 * dt; d.m.position.addScaledVector(d.v, dt);
      if (d.m.position.y < .06) { d.m.position.y = .06; d.v.set(d.v.x * .5, -d.v.y * .35, d.v.z * .5); } else { d.m.rotation.x += 7 * dt; d.m.rotation.z += 5 * dt; }
      if (d.life < 0) { dispose(d.m); this.debris.splice(i, 1); }
    }
  }
  // ট্রাফিক আইন: লাল বাতি আর উল্টো পথ
  rules(dt, before) {
    const p = this.p, i = Math.floor(-p.z / LEN), stop = i * LEN + 5.6;
    if (-before < stop && -p.z >= stop && isJunction(i) && this.line !== i && p.x < 0) { this.line = i; if (this.world.isRed(i, this.t) && p.v > 2) { this.hurt('signal'); this.startCop(); } }
    p.wrong = p.x > this.H * .35 && p.v > 3 ? p.wrong + dt : Math.max(0, p.wrong - dt * 2);
    if (p.wrong > 3 && !this.wrongTold) { this.wrongTold = true; this.hooks.toast('উল্টো পাশে! বামে আসুন, নাহলে পুলিশ', 'bad'); }
    if (p.wrong > 5.5) { p.wrong = 0; this.startCop(); }
    if (p.wrong === 0) this.wrongTold = false;
  }
  // যাত্রীর মেজাজ
  mood(dt) {
    const p = this.p; if (!this.ride || this.over) return;
    const speeding = p.v > this.spec.top * .88 || p.boosting || p.drifting;
    this.rage = clamp(this.rage + (speeding ? 3.2 * (this.driver.rageX || 1) : -2.6) * dt, 0, 100);
    if (this.rage > 70 && !this.angry) { this.angry = true; this.angryAt = this.t + 1.4; } // ধাক্কার শব্দ শেষ হলে রাগের কথা
    if (this.angryAt && this.t > this.angryAt) { this.angryAt = 0; if (this.rage > 60) this.talk('angry', true); }
    else if (this.angry && this.rage < 30) { this.angry = false; this.talk('calm', true); }
    if (speeding && p.v > 8) this.talk('fast'); else if (p.v > 3) this.talk(this.rage < 25 && Math.random() < .4 ? 'good' : 'idle');
    if (this.rage >= 100) {
      this.talk('jumpOff', true); this.stars = Math.max(0, this.stars - 1); this.hooks.toast('যাত্রী রেগে নেমে গেল!', 'bad');
      this.rage = 10; this.angry = false;
      if (this.thief) this.dropThief();
      if (this.cfg.mode === 'career') { this.lastRide = this.ride; this.ride = null; setRiders(this.rick, []); this.newFare(60); if (this.stars <= 0) this.end(false, 'stars'); }
      else { this.ride = { r: pick(PASSENGERS) }; setRiders(this.rick, [this.ride.r.c]); this.coins = Math.max(0, this.coins - 20); }
    }
  }

  moveThings(dt) {
    const p = this.p;
    for (let i = this.things.length - 1; i >= 0; i--) {
      const o = this.things[i];
      if (o.thief) continue;
      if (o.v) {
        let v = o.v;
        if (o.dir === 1) {
          for (const q of this.things) if (q !== o && q.kind !== 'hole' && !q.thief && Math.abs(q.x - o.x) < q.hw + o.hw) { const gap = o.z - q.z - o.hl - q.hl; if (gap > -.5 && gap < 2) v = Math.min(v, q.dir === 1 ? q.v || 0 : 0); }
          const gap = o.z - p.z - o.hl - HL; if (gap > 0 && gap < 1.5 && Math.abs(p.x - o.x) < o.hw + HW) v = Math.min(v, p.v);
        }
        o.z -= o.dir * v * dt;
        if (o.tx != null) o.x += clamp(o.tx - o.x, -2 * dt, 2 * dt);
        if (o.siren && !o.told && p.z - o.z < 45) { o.told = true; this.hooks.sfx('siren'); this.hooks.toast('অ্যাম্বুলেন্স! রাস্তা ছাড়ুন', 'bad'); }
      }
      if (o.vx) {
        o.x += o.vx * dt;
        if (o.walk && !o.flee) o.m.rotation.y = o.vx > 0 ? -Math.PI / 2 : Math.PI / 2;
        if (Math.abs(o.x) > this.halfAt(o.z) + (o.kind === 'protest' ? o.hw : .9)) o.vx = 0;
      }
      o.m.position.set(o.x, o.walk && o.vx ? Math.abs(Math.sin(this.t * 9 + i)) * .08 : 0, o.z);
      if (o.tilt) o.m.rotation.z = lerp(o.m.rotation.z, o.tilt, 1 - Math.exp(-8 * dt));
      const dz = Math.abs(o.z - p.z), dx = Math.abs(o.x - p.x);
      if (!this.over && p.safe < 0 && dz < o.hl + HL - .2 && dx < o.hw + HW - .15) { this.hurt(o.sin, o); if (o.kind === 'ped' || o.kind === 'dog') { o.vx = (o.x >= p.x ? 1 : -1) * 6; o.flee = true; } }
      else if (!o.passed && o.z > p.z) {
        o.passed = true;
        if (p.safe < 0 && p.v > 7 && !o.walk && o.kind !== 'hole' && dx < o.hw + HW + .6) {
          this.combo = this.comboT > 0 ? Math.min(5, this.combo + 1) : 1; this.comboT = 4; this.count.cut++;
          this.coins += 2 * this.combo; p.charge = Math.min(1, p.charge + .15); this.boost = Math.min(100, this.boost + 5);
          this.hooks.toast(this.combo > 1 ? `কাটিং ×${this.combo}! +${2 * this.combo}` : 'কাটিং! +২', 'good'); this.hooks.sfx('coin');
          if (this.combo >= 3) this.talk('good', true);
        }
      }
      if (o.z > p.z + 14 || o.z < p.z - 200) { dispose(o.m); this.things.splice(i, 1); }
    }
  }
  moveItems(dt) {
    const p = this.p, mag = this.spec.magnet || 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const { type, m } = this.items[i]; m.rotation.y += dt * 4;
      const dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz);
      if (d < mag && d > .01) { m.position.x += dx / d * 18 * dt; m.position.z += dz / d * 18 * dt; }
      const got = Math.abs(dx) < 1.1 && Math.abs(dz) < 1.4 + p.v * dt;
      if (got) {
        if (type === 'coin') { this.coins += this.spec.coinX || 1; this.count.coin++; this.hooks.sfx('coin'); }
        else if (type === 'batt') { this.boost = Math.min(100, this.boost + 40); this.hooks.toast('বুস্ট চার্জ +৪০', 'good'); this.hooks.sfx('pick'); }
        else { this.hp = Math.min(100, this.hp + 35); this.warned = false; this.hooks.toast('রিকশা মেরামত +৩৫', 'good'); this.hooks.sfx('clang'); this.talk('repair', true); }
      }
      if (got || dz < -12) { dispose(m); this.items.splice(i, 1); }
    }
  }
  moveBots(dt) {
    const p = this.p, H = this.H, d = DIFFICULTY[this.cfg.diff];
    for (const b of this.bots) {
      b.stun -= dt; b.boost -= dt;
      if ((b.think -= dt) < 0) {
        b.think = .1 + (1 - d.skill) * .5;
        if (Math.random() < .35 + d.skill * .65) {
          let best = b.tx, score = -1e9;
          // কঠিন বট সামান্য সামনে থাকলে খেলোয়াড়ের পথ আটকায়
          const lead = p.z - b.z, block = lead > 0 && lead < 14 && Math.random() < d.aggro;
          for (let k = 0; k <= 10; k++) {
            const x = -H + .9 + k * (H * 2 - 1.8) / 10;
            let free = 40;
            for (const o of this.things) { const dz = b.z - o.z; if (dz > -1 && dz < free && Math.abs(o.x + o.vx * .5 - x) < o.hw + HW + .2) free = dz; }
            const s = free - Math.abs(x - b.x) * 1.4 - (block ? Math.abs(x - p.x) * 3 : 0);
            if (s > score) { score = s; best = x; }
          }
          b.tx = best;
        }
      }
      if ((b.cd -= dt) < 0) { b.cd = rnd(7, 15); if (Math.random() < d.boosts) b.boost = 1.6; }
      let top = b.top + (b.boost > 0 ? 3.5 : 0);
      top *= clamp(1 - (-b.z - this.distance) * .0022, .9, 1.1); // হালকা রাবার-ব্যান্ড
      b.v += clamp((b.stun > 0 ? 3 : top) - b.v, -12 * dt, 4.6 * dt);
      const dx = clamp(b.tx - b.x, -5.5 * dt, 5.5 * dt); b.x += dx; b.z -= b.v * dt;
      if (b.stun <= -.8) for (const o of this.things) if (Math.abs(o.z - b.z) < o.hl + HL - .3 && Math.abs(o.x - b.x) < o.hw + HW - .2) { b.stun = 1.1; b.v *= .3; break; }
      if (Math.abs(b.z - p.z) < 2.2 && Math.abs(b.x - p.x) < 1.35) { // রিকশায় রিকশায় ঠেলাঠেলি
        const s = p.x >= b.x ? 1 : -1; p.vx += s * (25 + d.aggro * 45) * dt; b.x = clamp(b.x - s * 3 * dt, -H + .8, H - .8);
        if (d.aggro > .5 && p.safe < 0) { this.hp -= 2.5; p.safe = 1.2; this.hooks.toast(`${b.name} ঠেলা দিল!`, 'bad'); this.hooks.sfx('clang'); if (this.hp <= 0) this.wreck(b); }
      }
      if (!b.done && -b.z >= RACE_LENGTH) b.done = this.t;
      b.m.position.set(b.x, 0, b.z); b.m.rotation.y = -dx / Math.max(dt, .001) * .04;
      b.m.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(-b.z * 2.4 + i * Math.PI) * .55);
    }
    if (!this.over && this.distance >= RACE_LENGTH) { this.place = 1 + this.bots.filter(b => b.done).length; if (this.place === 1) this.count.win = 1; this.end(this.place === 1, 'finish'); }
  }
  get rank() { return 1 + this.bots.filter(b => -b.z > this.distance).length; }

  fares(dt) {
    const p = this.p, L = this.cfg.level;
    const at = z => p.x < -this.H * .15 && Math.abs(p.z - z) < 5 && p.v < 5.5;
    if (this.wait) {
      const d = p.z - this.wait.z;
      this.wait.m.position.y = .2 + Math.abs(Math.sin(this.t * 6)) * .12;
      if (at(this.wait.z)) {
        const { r, m } = this.wait; dispose(m); this.wait = null; p.hold = .8;
        const dist = L.dist * rnd(.9, 1.15), to = p.z - dist, time = dist / 6.5 + 12;
        this.ride = { r, to, time, full: time, place: pick(this.map.places), fare: Math.round((60 + dist * .35) / 5) * 5 };
        this.rage = 10; this.angry = false;
        setRiders(this.rick, [r.c]); this.setBeacon('#2fd07a', to);
        this.hooks.toast(r.say); this.hooks.sfx('pick'); this.talk('pickup', true);
      } else if (d < -10) { dispose(this.wait.m); this.wait = null; this.newFare(60); this.hooks.toast('যাত্রী ফেলে গেলেন! বামে চেপে আস্তে করুন', 'bad'); }
    } else if (this.ride) {
      const r = this.ride; r.time -= dt;
      if (r.time < 0 && !r.late) { r.late = true; this.talk('late', true); this.hurt('late'); }
      if (this.over) return;
      if (at(r.to)) {
        p.hold = .9; this.trips++; this.count.trip++;
        const pay = r.late ? Math.round(r.fare / 2) : r.fare + (r.dirty ? 0 : 40);
        this.fare += pay;
        if (!r.late) this.stars = Math.min(5, this.stars + (r.dirty ? .4 : 1));
        this.hooks.toast(`${r.late ? 'অর্ধেক ভাড়া' : 'ভাড়া'} +৳${pay}`, r.late ? 'bad' : 'good'); this.hooks.sfx('pick'); this.talk('drop', true);
        this.lastRide = r; this.ride = null; setRiders(this.rick, []); this.setBeacon(null);
        if (this.thief) this.dropThief();
        if (this.trips >= L.trips) this.end(true, 'done'); else this.newFare(rnd(55, 80));
      } else if (p.z < r.to - 10) { this.hurt('miss'); r.to = p.z - 70; r.time = Math.max(r.time, 14); if (!this.over) this.setBeacon('#2fd07a', r.to); }
    }
  }

  apply(dt) {
    const p = this.p, r = this.rick, u = r.userData;
    r.position.set(p.x, Math.sin(p.hop * Math.PI) * .45, p.z);
    r.rotation.set(0, p.yaw, 0);
    const broken = 1 - Math.max(0, this.hp) / 100; // ড্যামেজ হলে রিকশা হেলে যায় আর কাঁপে
    u.body.rotation.z = p.roll + (broken > .5 ? Math.sin(this.t * 13) * .05 * broken : 0) + (broken > .65 ? .06 : 0);
    u.body.position.y = Math.abs(Math.sin(this.t * 11)) * .025 * Math.min(1, p.v / 6) * (1 + broken * 3);
    u.legs.forEach((l, i) => l.rotation.x = Math.sin(-p.z * 2.4 + i * Math.PI) * .55);
    r.visible = !(p.safe > 0 && this.t > 0 && Math.floor(this.t * 12) % 2 && !this.over);
    if (this.hp < 40 && !this.over && Math.random() < dt * (this.hp < 20 ? 22 : 10)) { // ধোঁয়া
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.12, .25), 0), new THREE.MeshBasicMaterial({ color: this.hp < 20 ? '#333' : '#999', transparent: true, opacity: .6 }));
      m.position.set(p.x + rnd(-.4, .4), 1.2, p.z + 1); this.scene.add(m);
      this.debris.push({ m, v: new THREE.Vector3(rnd(-.4, .4), 9, 1), life: .55 });
    }
  }
}
