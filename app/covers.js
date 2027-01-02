// Draws binder covers. A cover is a colored pattern with things on top: strokes, words,
// stickers, photos and card art. Everything is stored as a list, on a 600 x 840 board.
import { photo } from './inv.js';
import { imgOf, src as picture } from './catalog.js';
export const CW = 600, CH = 840;
const poly = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
const star = (x, n, r, q, cx = 0, cy = 0) => poly(x, [...Array(n * 2)].map((_, i) => { const a = i * Math.PI / n - Math.PI / 2, k = i % 2 ? q : r; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; }));
export const PATTERNS = {
  Plain() {}, 
  Leather(x) { for (let i = 0; i < 2600; i++) { const a = i * 97.13 % CW, b = i * 61.7 % CH; x.globalAlpha = .05 + (i % 5) * .02; x.beginPath(); x.ellipse(a, b, 5 + i % 7, 2 + i % 3, i, 0, 7); x.fill(); } },
  Stripes(x) { for (let i = -CH; i < CW; i += 90) poly(x, [[i, CH], [i + 45, CH], [i + 45 + CH, 0], [i + CH, 0]]), x.fill(); },
  Dots(x) { for (let r = 0; r < 15; r++) for (let c = 0; c < 11; c++) { x.beginPath(); x.arc(c * 62 + (r % 2) * 31, r * 60, 13, 0, 7); x.fill(); } },
  Checks(x) { for (let r = 0; r < 14; r++) for (let c = 0; c < 10; c++) if ((r + c) % 2) x.fillRect(c * 60, r * 60, 60, 60); },
  Rays(x) { for (let i = 0; i < 24; i += 2) { const a = i * Math.PI / 12, b = a + Math.PI / 12; poly(x, [[300, 480], [300 + Math.cos(a) * 1200, 480 + Math.sin(a) * 1200], [300 + Math.cos(b) * 1200, 480 + Math.sin(b) * 1200]]); x.fill(); } },
  Waves(x) { x.lineWidth = 16; for (let r = 0; r < 14; r++) { x.beginPath(); for (let a = 0; a <= CW; a += 10) x.lineTo(a, r * 66 + Math.sin(a / 48 + r) * 20); x.stroke(); } },
  Stars(x) { for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) { star(x, 5, 20 + (r * 7 + c * 5) % 14, 9, c * 118 + (r % 2) * 59, r * 104 + 20); x.fill(); } },
  Bolts(x) { for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) { const a = c * 120 + (r % 2) * 60, b = r * 136; poly(x, [[a + 18, b - 44], [a - 20, b + 8], [a - 2, b + 8], [a - 16, b + 46], [a + 24, b - 10], [a + 5, b - 10]]); x.fill(); } },
  Flames(x) { for (let k = 0; k < 3; k++) { x.globalAlpha = .4 + k * .25; const t = 420 + k * 150; x.beginPath(); x.moveTo(0, CH); for (let i = 0; i <= 6; i++) { const a = i * 100, h = (i * 53 + k * 37) % 90; x.quadraticCurveTo(a - 62, t + 60 - h, a - 40, t - 60 - h); x.quadraticCurveTo(a - 10, t + 20, a, t + 90); } x.lineTo(CW, CH); x.fill(); } },
  Night(x) { const g = x.createLinearGradient(0, 0, CW, CH); g.addColorStop(0, 'transparent'); g.addColorStop(1, x.fillStyle); x.save(); x.globalAlpha = .75; x.fillStyle = g; x.fillRect(0, 0, CW, CH); x.restore(); x.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { x.globalAlpha = .3 + i % 7 / 10; x.beginPath(); x.arc(i * 173.3 % CW, i * 97.7 % CH, .8 + i % 4 * .7, 0, 7); x.fill(); } },
  Ball(x) { x.fillRect(0, 420, CW, 420); x.fillStyle = '#1c1f26'; x.fillRect(0, 396, CW, 48); x.beginPath(); x.arc(300, 420, 104, 0, 7); x.fill(); x.fillStyle = '#f4f2ec'; x.beginPath(); x.arc(300, 420, 66, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#1c1f26'; x.beginPath(); x.arc(300, 420, 40, 0, 7); x.stroke(); },
  Fade(x) { const g = x.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, 'transparent'); g.addColorStop(1, x.fillStyle); x.fillStyle = g; x.fillRect(0, 0, CW, CH); },
};
const heart = x => { x.beginPath(); x.moveTo(0, 42); x.bezierCurveTo(-70, -8, -38, -58, 0, -24); x.bezierCurveTo(38, -58, 70, -8, 0, 42); };
const drop = x => { x.beginPath(); x.moveTo(0, -48); x.bezierCurveTo(14, -18, 36, 0, 32, 20); x.bezierCurveTo(28, 52, -28, 52, -32, 20); x.bezierCurveTo(-36, 0, -14, -18, 0, -48); };
export const STICKERS = {
  star: x => star(x, 5, 48, 21), sparkle: x => star(x, 4, 48, 13), burst: x => star(x, 12, 48, 32), heart, drop,
  bolt: x => poly(x, [[12, -48], [-28, 8], [-4, 8], [-14, 48], [28, -12], [5, -12]]),
  flame: x => { x.beginPath(); x.moveTo(4, -48); x.bezierCurveTo(8, -20, 36, -8, 32, 20); x.bezierCurveTo(28, 52, -30, 52, -32, 18); x.bezierCurveTo(-33, 2, -20, -6, -18, -20); x.bezierCurveTo(-8, -14, -6, -6, -4, 0); x.bezierCurveTo(6, -14, 8, -30, 4, -48); },
  leaf: x => { x.beginPath(); x.moveTo(-36, 40); x.bezierCurveTo(-50, -20, -10, -46, 44, -44); x.bezierCurveTo(46, 12, 16, 46, -26, 30); x.closePath(); },
  moon: x => { x.beginPath(); x.arc(0, 0, 44, .6, 5.1); x.bezierCurveTo(-16, -28, -8, 26, 36, 25); },
  gem: x => poly(x, [[-26, -36], [26, -36], [46, -10], [0, 46], [-46, -10]]),
  crown: x => poly(x, [[-46, 34], [-46, -26], [-22, 0], [0, -40], [22, 0], [46, -26], [46, 34]]),
  paw: x => { x.beginPath(); x.ellipse(0, 20, 27, 22, 0, 0, 7); for (const [a, b] of [[-34, -8], [-13, -32], [13, -32], [34, -8]]) { x.moveTo(a + 11, b); x.ellipse(a, b, 11, 14, 0, 0, 7); } },
  shield: x => { x.beginPath(); x.moveTo(0, -46); x.lineTo(40, -32); x.bezierCurveTo(42, 14, 24, 34, 0, 48); x.bezierCurveTo(-24, 34, -42, 14, -40, -32); x.closePath(); },
  cloud: x => { x.beginPath(); x.arc(-22, 10, 22, 1.5, 4.6); x.arc(2, -12, 26, 3.6, 5.9); x.arc(28, 10, 20, 4.6, 1.6); x.closePath(); },
  flower: x => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, p = Math.cos(a) * 26, q = Math.sin(a) * 26; x.moveTo(p + 19, q); x.arc(p, q, 19, 0, 7); } },
  ring: x => { x.beginPath(); x.arc(0, 0, 46, 0, 7); x.arc(0, 0, 26, 0, 7, true); },
};
export const FONTS = ['Nunito', 'Lora', 'Pacifico', 'Caveat', 'Patrick Hand'];
export const PENS = { pen: 'Pen', marker: 'Marker', neon: 'Neon', glitter: 'Glitter', rub: 'Eraser' };
const imgs = new Map();
export function image(it) {
  const k = it.ph || it.cid; if (!imgs.has(k)) imgs.set(k, (async () => {
    const src = it.ph ? await photo(it.ph) : imgOf(it) && picture(imgOf(it), true); if (!src) throw 0;
    const i = new Image(); if (!it.ph) i.crossOrigin = 'anonymous'; i.src = src; await i.decode(); return i;
  })().catch(() => { imgs.delete(k); return null; })); return imgs.get(k);
}
export function drawStroke(x, t) {
  const p = t.p; x.save(); x.strokeStyle = x.fillStyle = t.c; x.lineCap = x.lineJoin = 'round'; x.lineWidth = t.w;
  if (t.k === 'rub') x.globalCompositeOperation = 'destination-out'; if (t.k === 'marker') x.globalAlpha = .45;
  if (t.k === 'glitter') { let n = 0; for (let i = 0; i < p.length; i += 2) for (let j = 0; j < 5; j++) { n++; const a = n * 2.4, r = (n * 37 % 100) / 100 * t.w; x.globalAlpha = .35 + n % 6 / 9; x.fillStyle = n % 4 ? t.c : '#fff'; star(x, 4, 2 + n * 13 % 7, 1.4, p[i] + Math.cos(a) * r, p[i + 1] + Math.sin(a) * r); x.fill(); } x.restore(); return; }
  const go = () => { x.beginPath(); x.moveTo(p[0], p[1]); if (p.length === 2) x.lineTo(p[0] + .1, p[1]); for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); if (p.length > 2) x.lineTo(p.at(-2), p.at(-1)); x.stroke(); };
  if (t.k === 'neon') { x.shadowColor = t.c; x.shadowBlur = t.w * 1.8 * x.getTransform().a; go(); x.shadowBlur = 0; x.strokeStyle = '#fff'; x.lineWidth = t.w * .4; go(); } else go();
  x.restore();
}
export function box(it) { // width and height before turning
  if (it.t === 'x') { const c = box.x ||= document.createElement('canvas').getContext('2d'); c.font = `${it.f === 'Nunito' ? 700 : 400} 100px "${it.f}"`; const l = it.s.split('\n'); return [Math.max(...l.map(s => c.measureText(s).width)) * it.z / 100 + 16, l.length * it.z * 1.2]; }
  return [it.w, it.t === 'i' ? it.w * it.r : it.w];
}
async function drawItem(x, it) {
  if (it.t === 's') return drawStroke(x, it);
  const im = it.t === 'i' ? await image(it) : null; x.save(); x.translate(it.x, it.y); x.rotate(it.a || 0);
  if (it.t === 'i') { const [w, h] = box(it), r = it.cid ? w * .045 : 6; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 3; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, r); x.fillStyle = '#ccd2dc'; x.fill(); x.shadowColor = 'transparent'; if (im) { x.clip(); x.drawImage(im, -w / 2, -h / 2, w, h); } }
  if (it.t === 'e') { const k = it.w / 100; x.scale(k, k); (STICKERS[it.n] || STICKERS.star)(x); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 5; x.stroke(); x.shadowColor = 'transparent'; x.fillStyle = it.c; x.fill(); }
  if (it.t === 'x') { x.font = `${it.f === 'Nunito' ? 700 : 400} ${it.z}px "${it.f}"`; x.textAlign = 'center'; x.textBaseline = 'middle'; const l = it.s.split('\n'); l.forEach((s, i) => { const y = (i - (l.length - 1) / 2) * it.z * 1.2; if (it.o) { x.lineJoin = 'round'; x.lineWidth = it.z * .16; x.strokeStyle = it.o; x.strokeText(s, 0, y); } x.fillStyle = it.c; x.fillText(s, 0, y); }); }
  x.restore();
}
const luma = c => { const n = parseInt(c.slice(1), 16); return .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255); };
export const inkOn = c => luma(c) > 140 ? '#1a2130' : '#ffffff';
const fontsIn = Promise.all(FONTS.map(f => document.fonts.load(`${f === 'Nunito' ? 700 : 400} 20px "${f}"`))).catch(() => {});
// Paints a cover into a canvas `px` wide. plain leaves the binder's name off.
export async function paintCover(cv, b, px, { plain, items } = {}) {
  await fontsIn; const o = document.createElement('canvas'), h = Math.round(px * CH / CW), k = px / CW, c = b.cv || {}; o.width = px; o.height = h;
  const x = o.getContext('2d'); x.scale(k, k); x.fillStyle = b.col; x.fillRect(0, 0, CW, CH); x.save(); x.fillStyle = x.strokeStyle = b.col2 || '#ffffff'; (PATTERNS[b.pat] || PATTERNS.Plain)(x); x.restore();
  const l = document.createElement('canvas'); l.width = px; l.height = h; const y = l.getContext('2d'); y.scale(k, k);
  for (const it of items || c.items || []) await drawItem(y, it); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(l, 0, 0); x.scale(k, k);
  if (!plain && !c.noname) {
    x.font = `${(b.font || 'Nunito') === 'Nunito' ? 700 : 400} 100px "${b.font || 'Nunito'}"`; const z = Math.min(72, 460 / x.measureText(b.n || ' ').width * 100), w = Math.min(520, x.measureText(b.n).width * z / 100 + 60);
    x.fillStyle = 'rgba(255,255,255,.94)'; x.beginPath(); x.roundRect(310 - w / 2, 84, w, z * 1.5 + 14, 12); x.fill(); x.fillStyle = '#1a2130'; x.font = x.font.replace('100px', z + 'px'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.n, 310, 84 + (z * 1.5 + 14) / 2 + z * .04);
  }
  const g = x.createLinearGradient(0, 0, 46, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(.6, 'rgba(0,0,0,.1)'); g.addColorStop(.7, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, 46, CH);
  cv.width = px; cv.height = h; cv.getContext('2d').drawImage(o, 0, 0); return cv;
}
export const coverCanvas = (b, px = 360, o) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * CH / CW); c.className = 'coverart'; paintCover(c, b, px, o); return c; };
