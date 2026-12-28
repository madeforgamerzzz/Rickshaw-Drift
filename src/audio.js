// ইফেক্টের শব্দ ব্রাউজারে তৈরি। গান আর যাত্রীর গলা আসে audio/ ফোল্ডার থেকে (থাকলে)।
// <audio> ব্যবহার করা হয়েছে, তাই index.html ডাবল ক্লিকে খুললেও ফাইল বাজে।
let ac, master, noiseBuf, step = 0, wantTrack = 0, voiceNow = null;
export const opts = { sound: true, music: true };

function probe(path, onOk) {
  const a = new Audio(); a.preload = 'auto';
  a.addEventListener('loadedmetadata', () => onOk(a), { once: true });
  a.src = path;
}
export const music = [null, null];
['audio/music/bgmusic1.mp3', 'audio/music/bgmusic2.mp3'].forEach((p, i) => probe(p, a => { a.loop = true; a.volume = .55; music[i] = a; syncMusic(); }));
export const voices = {};
export function loadVoices(dialogues) {
  for (const [key, d] of Object.entries(dialogues)) {
    voices[key] = [];
    const tryNo = n => probe(`audio/voice/${d.audio}${n > 1 ? n : ''}.mp3`, a => { voices[key].push(a); if (n < 6) tryNo(n + 1); });
    tryNo(1);
  }
}
export function voice(key, important) {
  const spare = { bigHit: 'hit', crash: 'hit', escaped: 'calm' }; // নিজের ফাইল না থাকলে কাছাকাছিটা বাজে
  const list = voices[key]?.length ? voices[key] : voices[spare[key]];
  if (!opts.sound || !list?.length) return;
  if (voiceNow && !voiceNow.paused && !voiceNow.ended && !important) return;
  voiceNow?.pause();
  voiceNow = list[Math.floor(Math.random() * list.length)]; voiceNow.currentTime = 0; voiceNow.play().catch(() => {});
}
export function setTrack(i) { if (wantTrack !== i && music[i]) music[i].currentTime = 0; wantTrack = i; syncMusic(); }
export function syncMusic() {
  music.forEach((m, i) => { if (!m) return; if (i === wantTrack && opts.music && opts.sound && !document.hidden && ac) m.play().catch(() => {}); else m.pause(); });
}
document.addEventListener('visibilitychange', syncMusic);

export function unlock() {
  if (ac) { if (ac.state !== 'running') ac.resume(); syncMusic(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); master = ac.createGain(); master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(beat, 140); syncMusic();
}
function tone(f, dur, type = 'sine', vol = .2, at = 0, to) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
function noise(dur, vol, freq, at = 0) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
// নিজের গান না থাকলে হালকা ঢোলের তাল
const TUNE = [392, 0, 440, 523, 0, 440, 392, 0, 330, 0, 392, 440, 0, 392, 330, 294];
function beat() {
  if (!opts.music || !opts.sound || music[wantTrack] || document.hidden || ac.state !== 'running') return;
  const i = step++ % 16;
  if (i % 4 === 0) tone(95, .2, 'sine', .11, 0, 50);
  if (wantTrack === 1 && [3, 6, 10, 11, 14].includes(i)) noise(.07, .06, 900);
  if (TUNE[i] && Math.floor(step / 64) % 2) tone(TUNE[i], .25, 'triangle', .03);
}
export function sfx(name) {
  if (!ac || !opts.sound) return;
  if (name === 'bell') for (const at of [0, .16]) { tone(2100, .3, 'sine', .16, at); tone(2750, .25, 'sine', .08, at); }
  else if (name === 'coin') { tone(988, .08, 'square', .05); tone(1319, .18, 'square', .05, .07); }
  else if (name === 'crash') { noise(.35, .5, 300); tone(140, .3, 'sawtooth', .15, 0, 45); }
  else if (name === 'smash') { noise(1.1, .7, 220); noise(.6, .4, 2500, .1); tone(120, .8, 'sawtooth', .2, 0, 30); tone(300, 1.2, 'sine', .15, .2, 1400); }
  else if (name === 'clang') { tone(520, .4, 'square', .08); tone(780, .35, 'square', .06); }
  else if (name === 'bark') { tone(420, .12, 'sawtooth', .18, 0, 230); tone(440, .14, 'sawtooth', .18, .17, 220); }
  else if (name === 'boost') { noise(.6, .25, 1500); tone(200, .5, 'sawtooth', .07, 0, 700); }
  else if (name === 'pick') { tone(523, .12, 'triangle', .15); tone(659, .12, 'triangle', .15, .1); tone(784, .2, 'triangle', .15, .2); }
  else if (name === 'tick') tone(660, .12, 'square', .1);
  else if (name === 'horn') { const f = 280 + Math.random() * 250; tone(f, .22, 'square', .03); tone(f * 1.26, .22, 'square', .025); }
  else if (name === 'siren') for (let i = 0; i < 3; i++) { tone(700, .25, 'sawtooth', .06, i * .5, 1100); tone(1100, .25, 'sawtooth', .06, i * .5 + .25, 700); }
  else if (name === 'shout') for (let i = 0; i < 7; i++) tone(180 + Math.random() * 220, .25, 'sawtooth', .04, i * .08, 150 + Math.random() * 200);
  else if (name === 'whistle') { tone(2300, .18, 'square', .06); tone(2300, .4, 'square', .06, .25); }
}
