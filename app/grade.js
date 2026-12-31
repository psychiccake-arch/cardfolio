// Estimates wear from the back of a Pokémon card. Every back has the same dark blue border,
// so worn corners and edges show up as white nicks in it. Pure functions, no camera here.
export const GW = 700, GH = 934, G = { cx: 350, cy: 467, w: 500 };
const CELLS = 40, BANDS = [.006, .011, .016, .021], DEEP = .036, R = .05, ASPECT = 88 / 63;
const px = (s, x, y) => { const i = ((Math.max(0, Math.min(s.height - 1, y)) | 0) * s.width + (Math.max(0, Math.min(s.width - 1, x)) | 0)) * 4; return [s.data[i], s.data[i + 1], s.data[i + 2]]; };
const blue = ([r, g, b]) => b > 28 && b > g * 1.12 && b - r > .3 * b;
const fit = pts => { // a straight line through most of the points, v = m * u + k, ignoring nicks
  let best = null; for (let a = 0; a < pts.length; a += 2) for (let b = a + 8; b < pts.length; b += 3) { const m = (pts[b][1] - pts[a][1]) / (pts[b][0] - pts[a][0]), k = pts[a][1] - m * pts[a][0]; if (Math.abs(m) > .2) continue; let n = 0; for (const [u, v] of pts) if (Math.abs(v - m * u - k) < 2.5) n++; if (!best || n > best.n) best = { m, k, n }; }
  if (!best || best.n < 18) return null; const l = pts.filter(([u, v]) => Math.abs(v - best.m * u - best.k) < 2.5), U = l.reduce((s, p) => s + p[0], 0) / l.length, V = l.reduce((s, p) => s + p[1], 0) / l.length; let q = 0, d = 0; for (const [u, v] of l) { q += (u - U) * (v - V); d += (u - U) ** 2; } const m = q / d; return { m, k: V - m * U, n: l.length };
};
// Finds the four corners of a card back near the guide, or null.
export function corners(s) {
  const h = G.w * ASPECT, L = G.cx - G.w / 2, T = G.cy - h / 2, side = (vert, from, dir) => {
    const pts = []; for (let i = 0; i < 48; i++) { const u = vert ? T + h * (.12 + .76 * i / 47) : L + G.w * (.12 + .76 * i / 47); let run = 0; for (let d = -G.w * .17; d < G.w * .17; d++) { const v = from + dir * d, c = vert ? px(s, v, u) : px(s, u, v); run = blue(c) ? run + 1 : 0; if (run === 8) { pts.push([u, v - dir * 7]); break; } } } return pts.length < 24 ? null : fit(pts); };
  const l = side(true, L, 1), r = side(true, L + G.w, -1), t = side(false, T, 1), b = side(false, T + h, -1); if (!l || !r || !t || !b) return null;
  const meet = (v, z) => { const y = (z.m * v.k + z.k) / (1 - z.m * v.m); return [v.m * y + v.k, y]; }, q = [meet(l, t), meet(r, t), meet(r, b), meet(l, b)], D = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]), w = (D(q[0], q[1]) + D(q[3], q[2])) / 2, k = (D(q[0], q[3]) + D(q[1], q[2])) / 2 / w;
  return Math.abs(k / ASPECT - 1) < .07 && w > G.w * .7 ? q : null;
}
function warp([A, B, C, D]) { // card position (0-1, 0-1) to picture position
  const a = B[0] - C[0], b = D[0] - C[0], c = A[0] - B[0] + C[0] - D[0], d = B[1] - C[1], e = D[1] - C[1], f = A[1] - B[1] + C[1] - D[1], z = a * e - b * d, g = (c * e - b * f) / z, h = (a * f - c * d) / z;
  return (u, v) => { const t = g * u + h * v + 1; return [((B[0] - A[0] + g * B[0]) * u + (D[0] - A[0] + h * D[0]) * v + A[0]) / t, ((B[1] - A[1] + g * B[1]) * u + (D[1] - A[1] + h * D[1]) * v + A[1]) / t]; };
}
// One look. Gives wear from 0 to 1 for 160 edge spots and 4 corners, null where glare hides it, or no result if this is not a card back.
export function look(s) {
  const q = corners(s); if (!q) return null; const at = warp(q), k = 1 / ASPECT, get = (u, v) => px(s, ...at(u, v));
  let yellow = 0, n = 0; for (let y = .1; y < .92; y += .02) for (let x = .1; x < .92; x += .02) { const [r, g, b] = get(x, y); n++; if (r > 70 && g > r * .55 && g < r * 1.02 && b < g * .72) yellow++; } if (yellow / n < .03) return null;
  const ring = []; for (let i = 0; i < 60; i++) { const u = .1 + .8 * i / 59; for (const p of [[u, .036 * k], [u, 1 - .036 * k], [.036, u], [.964, u]]) ring.push(get(...p)); } if (ring.filter(blue).length < ring.length * .6) return null;
  const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2], mid = ring.map(lum).sort((a, b) => a - b)[ring.length >> 1], white = c => !blue(c) && lum(c) > mid + 32;
  const spot = f => { if (white(f(DEEP)) && white(f(.028))) return null; let w = 0; for (const d of BANDS) if (white(f(d))) w++; return w / BANDS.length; };
  const edges = [], cor = []; for (const side of [0, 1, 2, 3]) for (let i = 0; i < CELLS; i++) { const u = .09 + .82 * (i + .5) / CELLS; edges.push(spot(d => side === 0 ? get(u, d * k) : side === 1 ? get(1 - d, u) : side === 2 ? get(u, 1 - d * k) : get(d, u))); }
  for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const l = []; for (let i = 0; i < 14; i++) { const a = (i + .5) / 14 * Math.PI / 2, f = d => { const r = R - d - .002, X = R - Math.cos(a) * r, Y = (R - Math.sin(a) * r) * k; return get(x ? 1 - X : X, y ? 1 - Y : Y); }; l.push(spot(f)); } const g = l.filter(v => v != null); cor.push(g.length < 6 ? null : g.reduce((s, v) => s + v, 0) / g.length); }
  return { edges, cor };
}
// Puts several looks together. Glare moves between looks and real wear does not, so the middle value wins.
export function combine(looks) {
  const mid = l => { l = l.filter(v => v != null).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : null; }, edges = looks[0].edges.map((_, i) => mid(looks.map(l => l.edges[i]))), 
    // A corner that stays white through the tilting is worn right off, not shiny.
    cor = looks[0].cor.map((_, i) => { const l = looks.map(k => k.cor[i]); return l.filter(v => v == null).length >= l.length * .7 ? 1 : mid(l); }), seen = edges.filter(v => v != null);
  return { edge: seen.filter(v => v >= .5).length / Math.max(1, seen.length), corners: cor.filter(v => v != null && v >= .2).length, worst: Math.max(0, ...cor.filter(v => v != null)), hidden: 1 - seen.length / edges.length };
}
export const SURFACE = { 'Looks clean': 10, 'Light scratches': 7, 'Heavy scratches or stains': 4, 'Dent': 5, 'Crease, bend or tear': 3 };
// A guess at the PSA number. Nothing on video can prove a 10: that also needs perfect front centering and surface.
export function psa(w, surface = 'Looks clean') {
  const e = w.edge, k = w.corners, z = w.worst;
  const back = e > .5 ? 2 : e > .3 || z > .85 && (e > .15 || k > 2) ? 3 : e > .2 || k > 2 && z > .5 ? 4 : e > .12 || k > 2 || z > .7 ? 5 : e > .07 || z > .5 ? 6 : e > .035 || k > 1 ? 7 : e > .012 || k || z > .08 ? 8 : 9;
  const top = SURFACE[surface] ?? 10, g = Math.min(back, top); return { g, low: Math.max(1, g - 1), high: g === 9 ? 10 : g + 1 };
}
export const condition = g => g >= 8 ? 'Near mint' : g >= 6 ? 'Lightly played' : g >= 3 ? 'Played' : 'Damaged';
