// Tells which language a card is printed in. The same picture is often sold in English, Japanese and Chinese,
// and the matcher can't tell those apart. So this compares only the parts that differ between the known
// pictures, which is the text, and sees which one the real card looks like.
const W = 245, H = 342, BW = 35, BH = 16, R = 5;
// Small details only: takes the blurred picture away, so light and glare matter less.
function detail(g) {
  const t = new Float32Array(W * H), o = new Float32Array(W * H), r = 4, n = 2 * r + 1;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += g[y * W + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { t[y * W + x] = s / n; s += g[y * W + Math.min(W - 1, x + r + 1)] - g[y * W + Math.max(0, x - r)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = g[y * W + x] - s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
  return o;
}
// The card out of a camera picture. m puts -.5 to .5 across, and the same times 88 / 63 down, on the picture.
export function lift({ data: d, width: w, height: h }, m) {
  const g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + .5) / W - .5, v = ((y + .5) / H - .5) * 88 / 63, t = m[6] * u + m[7] * v + m[8], X = (m[0] * u + m[1] * v + m[2]) / t - .5, Y = (m[3] * u + m[4] * v + m[5]) / t - .5; if (!(X >= 0 && Y >= 0 && X < w - 1 && Y < h - 1)) continue;
    const a = X | 0, b = Y | 0, p = X - a, q = Y - b, i = (b * w + a) * 4, j = i + w * 4, L = k => d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; g[y * W + x] = (L(i) * (1 - p) + L(i + 4) * p) * (1 - q) + (L(j) * (1 - p) + L(j + 4) * p) * q;
  }
  return detail(g);
}
const whole = i => lift(i, [i.width, 0, i.width / 2, 0, i.height * 63 / 88, i.height / 2, 0, 0, 1]);
// Best likeness of one block of t anywhere near the same place in l.
function near(l, t, x, y, r = R) {
  let ta = 0, tt = 0; const n = BW * BH; for (let b = 0; b < BH; b++) for (let a = 0; a < BW; a++) { const v = t[(y + b) * W + x + a]; ta += v; tt += v * v; } tt -= ta * ta / n; if (tt < 16 * n) return null;
  let best = -1; const go = (i, j) => { if (x + i < 0 || y + j < 0 || x + i + BW > W || y + j + BH > H) return -1; let s = 0, ss = 0, c = 0; for (let b = 0; b < BH; b++) { let p = (y + j + b) * W + x + i, q = (y + b) * W + x; for (let a = 0; a < BW; a++, p++, q++) { const v = l[p]; s += v; ss += v * v; c += v * t[q]; } } ss -= s * s / n; return ss < n * .2 ? -1 : (c - s * ta / n) / Math.sqrt(ss * tt); };
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const v = go(i, j); if (v > best) best = v; } return best;
}
export const known = img => whole(img);
// Where two known pictures differ: [x, y, how much]. same: blocks that are alike in both, which is the drawing.
export function differ(a, b) {
  const l = [], same = []; for (let y = 6; y + BH < H - 6; y += BH) for (let x = 7; x + BW < W - 5; x += BW) { const p = near(b, a, x, y, 4), q = near(a, b, x, y, 4); if (p == null || q == null) continue; const w = .75 - Math.max(p, q); if (w > 0) l.push([x, y, w]); else if (Math.min(p, q) > .9) same.push([x, y]); } l.same = same; return l;
}
// v above 0: the live card looks like a. Below: like b. e: how much there was to go by.
// own: how well its text fits the better one, compared with how well the drawing fits. Low means it is neither.
export function lean(live, a, b, diff = differ(a, b)) {
  let A = 0, B = 0, d = 0, t = 0, n = 0; for (const [x, y, w] of diff) { A += w * near(live, a, x, y); B += w * near(live, b, x, y); d += w; }
  for (const [x, y] of diff.same) { t += near(live, a, x, y); n++; } return { v: d ? (A - B) / d : 0, e: d, own: d && n > 3 ? Math.max(A, B) / d / Math.max(.05, t / n) : 1, art: n ? t / n : 0 };
}
// Only one language is known, and its picture is a. How well the text fits it compared with the drawing: about 1 when
// the card is in that language, much less when it is in another. Nothing if the drawing itself can't be seen well.
// Title and text are both asked, and the better one counts, because foil or glare often spoils one of them.
export function alone(live, a) {
  const q = { title: [], text: [], art: [] };
  for (let y = 4; y + BH < H - 4; y += BH / 2) for (let x = 7; x + BW < W - 5; x += BW) { const Y = (y + BH / 2) / H, X = (x + BW / 2) / W, k = Y < .115 && X > .15 && X < .62 ? 'title' : Y > .53 && Y < .97 ? 'text' : Y > .17 && Y < .48 ? 'art' : '', v = k && near(live, a, x, y); if (k && v != null) q[k].push(v); }
  const mean = l => l.length > 2 ? l.reduce((s, v) => s + v, 0) / l.length : -1, art = mean(q.art); return art < .55 || !q.text.length ? null : Math.max(mean(q.title), mean(q.text)) / art;
}
