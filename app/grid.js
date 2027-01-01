// Finds a binder page held at any angle, by fitting a tilted grid of card outlines to the edges in the picture.
// A pose is [x, y, size, turn, tip, lean, gapX, gapY]: where the middle of the page is, how wide a card is in
// pixels, how the page is turned and tilted, and the space between cards (in card widths).
export const TALL = 88 / 63;
// 3 x 3 matrix from page (card widths, middle = 0) to picture. F is how strongly the camera shows depth.
export function camera([x, y, s, r, a, b], F) {
  const cr = Math.cos(r), sr = Math.sin(r), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), k = s / F;
  // turn, then tip (top or bottom away), then lean (left or right away)
  const X = [cb * cr + sb * sa * sr, -cb * sr + sb * sa * cr], Y = [ca * sr, ca * cr], Z = [-sb * cr + cb * sa * sr, sb * sr + cb * sa * cr];
  return [s * X[0] + x * k * Z[0], s * X[1] + x * k * Z[1], x, s * Y[0] + y * k * Z[0], s * Y[1] + y * k * Z[1], y, k * Z[0], k * Z[1], 1];
}
export const at = (m, u, v) => { const t = m[6] * u + m[7] * v + m[8]; return [(m[0] * u + m[1] * v + m[2]) / t, (m[3] * u + m[4] * v + m[5]) / t]; };
// Matrix for one pocket: its card runs from -.5 to .5 across and the same share of TALL down.
export const pocketAt = (m, u, v) => [m[0], m[1], m[0] * u + m[1] * v + m[2], m[3], m[4], m[3] * u + m[4] * v + m[5], m[6], m[7], m[6] * u + m[7] * v + m[8]];
export const middles = (cols, rows, gx, gy) => [...Array(cols * rows)].map((_, i) => [(i % cols - (cols - 1) / 2) * (1 + gx), (Math.floor(i / cols) - (rows - 1) / 2) * (TALL + gy)]);

// Edge strength across and down, evened out so a faint card outline counts as much as a bright picture.
export function edges({ data: d, width: W, height: H }, half = 2) {
  const w = W / half | 0, h = H / half | 0, g = new Float32Array(w * h), ex = new Float32Array(w * h), ey = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < half; b++) for (let a = 0; a < half; a++) { const o = ((y * half + b) * W + x * half + a) * 4; s += .3 * d[o] + .59 * d[o + 1] + .11 * d[o + 2]; } g[y * w + x] = Math.sqrt(s / half / half); }
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; ex[i] = (g[i + 1] - g[i - 1]) * 2 + g[i + 1 - w] - g[i - 1 - w] + g[i + 1 + w] - g[i - 1 + w]; ey[i] = (g[i + w] - g[i - w]) * 2 + g[i + w - 1] - g[i - w - 1] + g[i + w + 1] - g[i - w + 1]; }
  for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { const i = y * w + x; r += Math.hypot(ex[i], ey[i]); sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + r; } }
  // Outside the camera picture (see-through) nothing is known. Its border is not an edge.
  const out = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!d[((y * half) * W + x * half) * 4 + 3]) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) out[(y + b) * w + x + a] = 1;
  const R = 9; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1), m = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)), i = y * w + x, k = 1 / (m * 2.2 + 1.2); ex[i] *= out[i] ? 0 : k; ey[i] *= out[i] ? 0 : k; }
  const wide = a => { const o = new Float32Array(a.length); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; let m = 0; for (const j of [0, 1, -1, w, -w, 2, -2, 2 * w, -2 * w]) if (Math.abs(a[i + j]) > Math.abs(m)) m = a[i + j] * (Math.abs(j) === 2 || Math.abs(j) === 2 * w ? .7 : 1); o[i] = m; } return o; };
  return { w, h, half, out, ex, ey, wx: wide(ex), wy: wide(ey) };
}
// How well the card outlines of a pose lie on edges. soft forgives a pixel or two.
export function fit(E, m, mids, soft, step = .17) {
  const X = soft ? E.wx : E.ex, Y = soft ? E.wy : E.ey, { w, h, half } = E; let sum = 0, n = 0;
  for (const [u, v] of mids) for (let e = 0; e < 4; e++) {
    const A = e < 2, U = A ? u + (e ? .5 : -.5) : u - .42, V = A ? v - TALL * .44 : v + (e === 2 ? -.5 : .5) * TALL, L = A ? TALL * .88 : .84, p = at(m, U, V), q = A ? at(m, U, V + L) : at(m, U + L, V), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, c = Math.round(L / step); let t = 0;
    for (let i = 0; i <= c; i++) { const x = (p[0] + dx * i / c) / half | 0, y = (p[1] + dy * i / c) / half | 0; n++; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) { t += .25; continue; } const o = y * w + x; t += E.out[o] ? .25 : Math.min(1, Math.abs(X[o] * nx + Y[o] * ny)); }
    sum += t;
  }
  return sum / n;
}
// Matrix that puts the corners [-1,-1] [1,-1] [1,1] [-1,1] times (a, b) on four points.
export function square(q, a, b) {
  const [A, B, C, D] = q, x1 = B[0] - C[0], x2 = D[0] - C[0], x3 = A[0] - B[0] + C[0] - D[0], y1 = B[1] - C[1], y2 = D[1] - C[1], y3 = A[1] - B[1] + C[1] - D[1], e = x1 * y2 - x2 * y1, g = (x3 * y2 - x2 * y3) / e, h = (x1 * y3 - x3 * y1) / e;
  const m = [B[0] - A[0] + g * B[0], D[0] - A[0] + h * D[0], A[0], B[1] - A[1] + g * B[1], D[1] - A[1] + h * D[1], A[1], g, h, 1], k = 1 / (2 * a), l = 1 / (2 * b); // first from 0..1, then from -a..a and -b..b
  const o = [m[0] * k, m[1] * l, m[0] / 2 + m[1] / 2 + m[2], m[3] * k, m[4] * l, m[3] / 2 + m[4] / 2 + m[5], m[6] * k, m[7] * l, m[6] / 2 + m[7] / 2 + 1]; return o.map(v => v / o[8]);
}
// Last fine adjustment: lets the four corners of the page move on their own.
export function settle(E, p, F, { cols, rows, rnd = Math.random, n = 420, start = null }) {
  let gx = start ? start.gx : p[6], gy = start ? start.gy : p[7], a = (cols + (cols - 1) * gx) / 2, b = (rows * TALL + (rows - 1) * gy) / 2; const m0 = start ? null : camera(p, F), size = start ? Math.hypot(start.q[1][0] - start.q[0][0], start.q[1][1] - start.q[0][1]) / (2 * a) : p[2];
  let q = start ? start.q : [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => at(m0, u, v)), z = .1; const S = (q, gx, gy, soft) => fit(E, square(q, (cols + (cols - 1) * gx) / 2, (rows * TALL + (rows - 1) * gy) / 2), middles(cols, rows, gx, gy), soft);
  let s = S(q, gx, gy, true); for (let i = 0; i < n; i++) { const soft = i < n / 2; if (i === n / 2) { s = S(q, gx, gy, false); z = .045; } const g = () => (rnd() + rnd() - 1) * z * size, c = rnd() * 4 | 0, two = rnd() < .5, t = q.map((v, k) => k === c || two && k === (c + 1) % 4 ? [v[0] + g(), v[1] + g()] : v), G = rnd() < .2, x = G ? Math.max(.02, Math.min(.24, gx + (rnd() - .5) * z * .4)) : gx, y = G ? Math.max(.02, Math.min(.26, gy + (rnd() - .5) * z * .4)) : gy, v = S(t, x, y, soft); if (v > s) { s = v; q = t; gx = x; gy = y; } else if (i % 30 === 29) z *= .85; }
  return { m: square(q, (cols + (cols - 1) * gx) / 2, (rows * TALL + (rows - 1) * gy) / 2), gx, gy, s, q };
}
const SPREAD = [.5, .6, .14, .1, .22, .22, .035, .04];
// Searches from scratch. size: how wide a card should roughly be. Returns a few different good poses, best first.
export function search(E, { cols, rows, x, y, size, F, rnd = Math.random, tries = 9000, keep = 3, from = null }) {
  const g = () => (rnd() + rnd() + rnd() - 1.5) * 1.15, lim = p => { p[6] = Math.max(.02, Math.min(.24, p[6])); p[7] = Math.max(.02, Math.min(.26, p[7])); return p; };
  const mid0 = from || [x, y, size * .93, 0, 0, 0, .09, .09], unit = [size, size, size, 1, 1, 1, 1, 1], score = (p, soft, step) => fit(E, camera(p, F), middles(cols, rows, p[6], p[7]), soft, step), pool = [];
  for (let i = 0; i < tries; i++) { const p = lim(mid0.map((v, k) => v + g() * SPREAD[k] * unit[k] * (from ? .25 : 1.25))); pool.push([score(p, true, .3), p]); }
  pool.sort((a, b) => b[0] - a[0]); const out = [];
  for (const [s0, p0] of pool.slice(0, from ? 4 : 28)) {
    let p = p0, s = s0, z = .3; for (let i = 0; i < 260; i++) { if (i === 130) { s = score(p, false); z = .07; } const q = lim(p.map((v, k) => v + (rnd() < .5 ? g() * SPREAD[k] * unit[k] * z : 0))), t = score(q, i < 130, i < 130 ? .3 : .17); if (t > s) { s = t; p = q; } else if (i % 20 === 19) z *= .8; }
    out.push({ p, s });
  }
  out.sort((a, b) => b.s - a.s); const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > size * .12 || Math.abs(a[2] - b[2]) > size * .06; const best = []; for (const o of out) if (best.length < keep && best.every(b => far(b.p, o.p))) best.push(o); return best;
}
