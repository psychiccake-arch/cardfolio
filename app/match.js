// Recognises a card by how it looks. A card becomes 528 numbers (light/dark shapes
// and color), and a learned projection squeezes those to 128 that survive glare,
// tilt and poor light. The same code runs in the camera worker and in tools/.
// Changing features() means rebuilding everything in app/data.
export const PW = 48, PH = 66, GX = 16, GY = 22, NF = GX * GY + 2 * 8 * 11, ND = 128;

// Reads a tilted card out of an RGBA picture. (cx, cy) is its middle, w its width in pixels.
export function patch(src, cx, cy, w, ang = 0, out = new Float32Array(PW * PH * 3)) {
  const { data, width: W, height: H } = src, s = w / PW, c = Math.cos(ang) * s, n = Math.sin(ang) * s;
  for (let y = 0, o = 0; y < PH; y++) for (let x = 0; x < PW; x++, o += 3) {
    const u = x + .5 - PW / 2, v = y + .5 - PH / 2;
    let X = cx + u * c - v * n - .5, Y = cy + u * n + v * c - .5;
    X = X < 0 ? 0 : X > W - 1.001 ? W - 1.001 : X; Y = Y < 0 ? 0 : Y > H - 1.001 ? H - 1.001 : Y;
    const x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, i = (y0 * W + x0) * 4, j = i + W * 4;
    const p = (1 - a) * (1 - b), q = a * (1 - b), r = (1 - a) * b, t = a * b;
    out[o] = data[i] * p + data[i + 4] * q + data[j] * r + data[j + 4] * t;
    out[o + 1] = data[i + 1] * p + data[i + 5] * q + data[j + 1] * r + data[j + 5] * t;
    out[o + 2] = data[i + 2] * p + data[i + 6] * q + data[j + 2] * r + data[j + 6] * t;
  }
  return out;
}

const L = new Float32Array(GX * GY), U = new Float32Array(88), V = new Float32Array(88);
export function features(p, out = new Float32Array(NF)) {
  L.fill(0); U.fill(0); V.fill(0);
  for (let y = 0, o = 0; y < PH; y++) for (let x = 0; x < PW; x++, o += 3) {
    const r = p[o], g = p[o + 1], b = p[o + 2], l = .3 * r + .59 * g + .11 * b, k = ((y / 6) | 0) * 8 + ((x / 6) | 0), d = l + 24;
    L[((y / 3) | 0) * GX + ((x / 3) | 0)] += Math.sqrt(l); U[k] += (r - l) / d; V[k] += (b - l) / d;
  }
  // Light and dark compared with the neighborhood only, so shadows and glare elsewhere don't matter.
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
    let s = 0, q = 0, n = 0;
    for (let j = Math.max(0, y - 3); j <= Math.min(GY - 1, y + 3); j++) for (let i = Math.max(0, x - 3); i <= Math.min(GX - 1, x + 3); i++) { const v = L[j * GX + i]; s += v; q += v * v; n++; }
    const m = s / n; out[y * GX + x] = (L[y * GX + x] - m) / (Math.sqrt(Math.max(0, q / n - m * m)) + 3);
  }
  let o = GX * GY;
  for (const C of [U, V]) { let m = 0, q = 0; for (const v of C) m += v; m /= 88; for (const v of C) q += (v - m) ** 2; q = Math.sqrt(q / 88) + 1; for (const v of C) out[o++] = (v - m) / q; }
  return out;
}

export function project(f, P, out = new Float32Array(ND)) {
  let q = 0;
  for (let d = 0, k = NF; d < ND; d++) { let s = 0; for (let i = 0; i < NF; i++, k++) s += (f[i] - P[i]) * P[k]; out[d] = s; q += s * s; }
  q = 1 / (Math.sqrt(q) || 1); for (let d = 0; d < ND; d++) out[d] *= q;
  return out;
}
export const pack = v => Int8Array.from(v, x => Math.max(-127, Math.min(127, Math.round(x * 300))));

// Best few rows for one fingerprint. rows limits the search to a short list.
// dims < ND is a quick rough look: the first numbers carry the most.
export function nearest(v, codes, k = 12, rows = null, dims = ND) {
  const n = rows ? rows.length : codes.length / ND, top = [];
  let floor = -1e9;
  for (let j = 0; j < n; j++) {
    const i = rows ? rows[j] : j, o = i * ND; let s = 0;
    for (let d = 0; d < dims; d += 4) s += v[d] * codes[o + d] + v[d + 1] * codes[o + d + 1] + v[d + 2] * codes[o + d + 2] + v[d + 3] * codes[o + d + 3];
    if (s > floor) { let a = 0, b = top.length; while (a < b) { const m = (a + b) >> 1; top[m][1] >= s ? a = m + 1 : b = m; } top.splice(a, 0, [i, s]); if (top.length > k) top.pop(); if (top.length === k) floor = top[k - 1][1]; }
  }
  for (const t of top) t[1] /= 300;
  return top;
}

// Finds the card near where the guide is. First a rough look at nearby positions and sizes, then
// the best six in full, then small nudges checked only against the likeliest cards.
// hint is where the card was in the last frame. odd frames look at the positions in between, so two
// frames together cover the frame closely without either being slow.
// mine: rows of cards this person taught. They are few, so they are checked properly at every position,
// and thousands of other cards can't crowd them out of the rough look.
export function find(src, guide, P, codes, hint, odd = false, mine = []) {
  const p = new Float32Array(PW * PH * 3), f = new Float32Array(NF), v = new Float32Array(ND), { cx, cy, w } = guide;
  const see = q => project(features(patch(src, q.cx, q.cy, q.w, q.a, p), f), P, v), full = q => { const t = nearest(see(q), codes, 150); return { ...q, s: t[0][1], t }; };
  let best = hint ? full(hint) : { s: -9 };
  if (best.s < .72) {
    const l = []; for (const z of odd ? [1.01, .91, .81, .72, .64] : [1.06, .96, .86, .77, .68, .6]) for (const x of odd ? [-.08, -.027, .027, .08] : [0, -.055, .055]) for (const y of odd ? [-.08, -.027, .027, .08] : [0, -.055, .055]) { const q = { cx: cx + x * w, cy: cy + y * w, w: w * z, a: 0 }; const u = see(q); q.s = nearest(u, codes, 1, null, 48)[0][1]; if (mine.length) q.m = nearest(u, codes, 1, mine)[0][1]; l.push(q); }
    const own = mine.length ? [...l].sort((a, b) => b.m - a.m).slice(0, 2).filter(q => q.m > .35) : [];
    for (const q of new Set([...l.sort((a, b) => b.s - a.s).slice(0, 6), ...own])) { const g = full(q); if (g.s > best.s) best = g; }
  }
  const rows = best.t.map(t => t[0]);
  for (const step of [.028, .014]) { const b = best; for (const [x, y, z, a] of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]]) { const q = { cx: b.cx + x * step * w, cy: b.cy + y * step * w, w: b.w * (1 + z * step * 1.3), a: b.a + a * step * 1.6 }; q.s = nearest(see(q), codes, 1, rows)[0][1]; if (q.s > best.s) best = q; } }
  const top = nearest(see(best), codes, 12); return { s: top[0][1], cx: best.cx, cy: best.cy, w: best.w, a: best.a, top };
}

// The same as patch(), for a card seen at an angle. m is a 3 x 3 matrix: the card runs from -.5 to .5 across
// and the same times 88 / 63 down.
export function patchAt(src, m, out = new Float32Array(PW * PH * 3)) {
  const { data, width: W, height: H } = src;
  for (let y = 0, o = 0; y < PH; y++) for (let x = 0; x < PW; x++, o += 3) {
    const u = (x + .5) / PW - .5, v = ((y + .5) / PH - .5) * 88 / 63, t = m[6] * u + m[7] * v + m[8]; let X = (m[0] * u + m[1] * v + m[2]) / t - .5, Y = (m[3] * u + m[4] * v + m[5]) / t - .5;
    X = X < 0 ? 0 : X > W - 1.001 ? W - 1.001 : X; Y = Y < 0 ? 0 : Y > H - 1.001 ? H - 1.001 : Y; const x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, i = (y0 * W + x0) * 4, j = i + W * 4, p = (1 - a) * (1 - b), q = a * (1 - b), r = (1 - a) * b, s = a * b;
    for (let k = 0; k < 3; k++) out[o + k] = data[i + k] * p + data[i + 4 + k] * q + data[j + k] * r + data[j + 4 + k] * s;
  }
  return out;
}
// Moves a card's matrix a little: shift x, y and size z in card widths, turn a.
const nudge = (m, x, y, z, a) => { const c = Math.cos(a) * z, s = Math.sin(a) * z; return [m[0] * c + m[1] * s, m[1] * c - m[0] * s, m[0] * x + m[1] * y + m[2], m[3] * c + m[4] * s, m[4] * c - m[3] * s, m[3] * x + m[4] * y + m[5], m[6] * c + m[7] * s, m[7] * c - m[6] * s, m[6] * x + m[7] * y + m[8]]; };
// Reads one pocket whose place is roughly known. want: only compare with these rows.
export function readAt(src, m, P, codes, want = null) {
  const p = new Float32Array(PW * PH * 3), f = new Float32Array(NF), v = new Float32Array(ND), see = q => project(features(patchAt(src, nudge(m, ...q), p), f), P, v), l = [];
  for (const z of [.97, 1.05]) for (const x of [0, -.05, .05]) for (const y of [0, -.06, .06]) { const q = [x, y, z, 0]; see(q); l.push([want ? nearest(v, codes, 1, want)[0][1] : nearest(v, codes, 1, null, 48)[0][1], q]); }
  let best = { s: -9 }; for (const [, q] of l.sort((a, b) => b[0] - a[0]).slice(0, want ? 2 : 4)) { const t = nearest(see(q), codes, want ? 12 : 150, want); if (t[0][1] > best.s) best = { s: t[0][1], q, t }; }
  const rows = best.t.map(t => t[0]); for (const d of [.03, .015]) for (let i = 0; i < 8; i++) { const q = best.q.slice(), k = i >> 1; q[k] += (i & 1 ? -1 : 1) * d; const s = nearest(see(q), codes, 1, rows)[0][1]; if (s > best.s) best = { ...best, s, q }; }
  const top = nearest(see(best.q), codes, 12, want); return { s: top[0][1], top, q: best.q, m: nudge(m, ...best.q) };
}
