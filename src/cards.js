// শেষের কার্ড দুই রকম: যাত্রীর রিভিউ, আর দুর্ঘটনায় পত্রিকার শিরোনাম।
import { FONT } from './models.js';

function kit(cv) {
  const g = cv.getContext('2d');
  const text = (s, x, y, size, color, weight = 800, max = 940, align = 'left') => { g.textAlign = align; g.fillStyle = color; do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(s).width > max && (size -= 2) > 18); g.fillText(s, x, y); };
  const wrap = (s, max, size, weight = 800) => { g.font = `${weight} ${size}px ${FONT}`; const lines = ['']; for (const w of s.split(' ')) { const t = (lines.at(-1) + ' ' + w).trim(); if (g.measureText(t).width > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; } return lines; };
  const photo = (src, x, y, w, h) => { const sr = w / h, ar = src.width / src.height; let sw = src.width, sh = src.height, sx = 0, sy = 0; if (ar > sr) { sw = sh * sr; sx = (src.width - sw) / 2; } else { sh = sw / sr; sy = (src.height - sh) * .6; } g.drawImage(src, sx, sy, sw, sh, x, y, w, h); };
  return { g, text, wrap, photo };
}
function statsBar(k, stats, y) {
  k.g.fillStyle = '#1b1d24'; k.g.fillRect(0, y, 1080, 1200 - y);
  const step = 960 / stats.length;
  stats.forEach(([a, b], i) => { k.text(a, 60 + i * step, y + 60, 32, '#aab2bd', 600, step - 20); k.text(b, 60 + i * step, y + 130, 54, '#ffd43b', 800, step - 20); });
}

export function reviewCard(cv, src, { title, stats, review, rating, who, map, extra }) {
  const k = kit(cv), { g, text } = k;
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 1080, 1200);
  k.photo(src, 0, 0, 1080, 520);
  g.fillStyle = '#c4123b'; g.fillRect(0, 512, 1080, 16);
  g.fillStyle = '#14161dcc'; g.fillRect(0, 0, 1080, 120);
  text(title, 540, 84, 70, '#ffd43b', 800, 1000, 'center');
  text(`যাত্রীর রিভিউ  •  ${map}`, 70, 600, 40, '#8b7f6c', 600);
  for (let i = 0; i < 5; i++) text('★', 70 + i * 90, 705, 100, i < rating ? '#e8a800' : '#ddd3c0');
  const lines = k.wrap(review, 930, 50);
  lines.forEach((l, i) => text(l, 70, 790 + i * 62, 50, '#1a1d22'));
  text('— ' + who, 70, 790 + lines.length * 62, 36, '#8b7f6c', 600);
  if (extra) text(extra, 70, 985, 34, '#146c4b', 800);
  statsBar(k, stats, 1010);
}

export function newsCard(cv, src, { headline, byline, stats, date, kind }) {
  const k = kit(cv), { g, text } = k;
  g.fillStyle = '#efe7d2'; g.fillRect(0, 0, 1080, 1200);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * .1})`; g.fillRect(Math.random() * 1080, Math.random() * 1200, 3, 3); }
  text('দৈনিক মামা বার্তা', 540, 108, 100, '#171512', 800, 1000, 'center');
  g.fillStyle = '#171512'; g.fillRect(40, 130, 1000, 6); g.fillRect(40, 176, 1000, 2);
  text(`${date}  •  সম্পূর্ণ কাল্পনিক, গেমের খবর  •  দাম: এক কাপ চা`, 540, 165, 28, '#4a453b', 600, 990, 'center');
  g.fillStyle = '#b3122f'; g.fillRect(40, 196, 230, 56); text('ব্রেকিং নিউজ', 155, 237, 36, '#fff', 800, 210, 'center');
  const lines = k.wrap(headline, 1000, 72);
  lines.forEach((l, i) => text(l, 540, 330 + i * 86, 72, '#171512', 800, 1000, 'center'));
  const top = 270 + lines.length * 86 + 20, h = 910 - top;
  g.save(); g.filter = 'grayscale(1) contrast(1.15)'; k.photo(src, 40, top, 1000, h); g.restore();
  g.strokeStyle = '#171512'; g.lineWidth = 3; g.strokeRect(40, top, 1000, h);
  g.save(); g.translate(900, top + 80); g.rotate(.22); g.strokeStyle = '#d4213d'; g.lineWidth = 8; g.strokeRect(-140, -52, 280, 90); text(kind, 0, 14, 48, '#d4213d', 800, 250, 'center'); g.restore();
  k.wrap(byline, 1000, 36, 600).forEach((l, i) => text(l, 540, 955 + i * 44, 36, '#2e2a24', 600, 1000, 'center'));
  statsBar(k, stats, 1040);
}
