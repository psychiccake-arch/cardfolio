// Reads the pockets of one binder page, picture after picture. First it finds the page from the card outlines.
// Once a card is recognized, that card says exactly how the page lies, which helps to read the others.
import { edges, search, settle, middles, pocketAt, at, square, TALL } from './grid.js';
import { readAt, patchAt, PW, PH } from './match.js';
// Best matrix through points [u, v, x, y, weight].
function through(pts) {
  const A = [...Array(8)].map(() => new Float64Array(9));
  for (const [u, v, X, Y, w] of pts) { const x = X / 100, y = Y / 100; for (const [r, b] of [[[u, v, 1, 0, 0, 0, -x * u, -x * v], x], [[0, 0, 0, u, v, 1, -y * u, -y * v], y]]) for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) A[i][j] += r[i] * r[j] * w; A[i][8] += r[i] * b * w; } }
  for (let i = 0; i < 8; i++) { let p = i; for (let j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-9) return null; for (let j = 0; j < 8; j++) if (j !== i) { const k = A[j][i] / A[i][i]; for (let c = i; c < 9; c++) A[j][c] -= k * A[i][c]; } }
  const h = A.map((r, i) => r[8] / r[i]); return [h[0] * 100, h[1] * 100, h[2] * 100, h[3] * 100, h[4] * 100, h[5] * 100, h[6], h[7], 1];
}
// How busy a pocket looks. An empty one is nearly plain.
const detail = (img, m) => { const p = patchAt(img, m); let s = 0, n = 0; for (let y = 6; y < PH - 6; y++) for (let x = 6; x < PW - 5; x++) { const o = (y * PW + x) * 3; s += Math.abs(p[o + 1] - p[o - 2]); n++; } return s / n; };
const corners = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
export const SURE = .7, GOOD = .6;
export function pageReader({ cols, rows, width: W, height: H, size, rnd = Math.random }) {
  let now = null, cold = 0, poses = [], best = 0; // now: { q, gx, gy } corners of the page and the gaps
  const half = (gx, gy) => [(cols + (cols - 1) * gx) / 2, (rows * TALL + (rows - 1) * gy) / 2], matrix = s => square(s.q, ...half(s.gx, s.gy)), ring = s => { const [a, b] = half(s.gx, s.gy); return [[-a, -b], [a, -b], [a, b], [-a, b]]; };
  // The page has to sit roughly on the grid on screen, or it could be one pocket over.
  const sane = s => { const m = matrix(s), [x, y] = at(m, 0, 0), l = at(m, -.5, 0), r = at(m, .5, 0), w = Math.hypot(r[0] - l[0], r[1] - l[1]); return Math.abs(x - W / 2) < size * .62 && Math.abs(y - H / 2) < size * .85 && w > size * .55 && w < size * 1.4; };
  return { reset() { now = null; cold = 0; poses = []; }, get locked() { return !!now; },
    // cells: [{ i, want: rows, full: search every card too }]. known: pockets already read, [{ i, want }], to follow the page by.
    read(img, F, { cells, known = [], budget = 3 }, P, codes) {
      const E = edges(img), fine = s => settle(E, null, F, { cols, rows, rnd, start: s, n: 700 }); let pose, fresh = !now;
      if (now) pose = fine(now);
      else { if (!poses.length) poses = search(E, { cols, rows, x: W / 2, y: H / 2, size, F, rnd, tries: 12000, keep: 4 }).map(o => [0, 1, 2].map(() => settle(E, o.p, F, { cols, rows, rnd, n: 900 })).sort((a, b) => b.s - a.s)[0]).filter(sane).sort((a, b) => b.s - a.s); pose = poses.shift(); if (!pose) return { locked: false, cells: [], fit: 0 }; }
      const mids = (s => middles(cols, rows, s.gx, s.gy)), got = new Map(), pts = new Map(); let m = matrix(pose), M = mids(pose);
      const learn = (i, r) => { if (r.s >= GOOD) pts.set(i, r); }, adjust = () => {
        if (!pts.size) return; const sure = [...pts.values()].reduce((t, r) => t + r.s, 0), l = [], R = ring(pose); R.forEach((c, k) => l.push([...c, ...pose.q[k], .12 / Math.max(1, pts.size - 1)])); for (const [i, r] of pts) for (const [a, b] of corners) l.push([M[i][0] + a, M[i][1] + b * TALL, ...at(r.m, a, b * TALL), r.s]);
        const h = through(l); if (!h) return; const q = R.map(c => at(h, ...c)), next = { ...pose, q }; if (sane(next)) { pose = next; m = matrix(pose); }
      };
      const look = (c, full) => { const mm = pocketAt(m, ...M[c.i]); let here = c.want?.length ? readAt(img, mm, P, codes, c.want) : null, any = null; if (full && !(here?.s >= .62)) any = readAt(img, mm, P, codes); if (here && any && any.s > here.s + .06) here = { ...here, s: Math.min(here.s, .49) };
        const r = here?.s >= .5 && (any || here.s >= .62) ? here : any; if (r) learn(c.i, r); got.set(c.i, { i: c.i, here: here ? here.s : null, checked: !!any, top: any?.top || null, s: r?.s || here?.s || 0, detail: detail(img, mm) }); };
      for (const c of known.slice(0, 3)) { const r = readAt(img, pocketAt(m, ...M[c.i]), P, codes, c.want); learn(c.i, r.s >= .5 ? r : { s: 0 }); } if (known.length) adjust();
      let n = 0; for (const c of cells) { const full = c.full && n < budget; if (full) n++; const before = pts.size; look(c, full); if (pts.size > before) adjust(); }
      // Cards that just missed get a second look now that the page is known better.
      if (pts.size) { let again = 0; for (const c of cells) { const g = got.get(c.i); if (again < 2 && !pts.has(c.i) && (g.top || c.want?.length)) { const was = g; again++; look(c, !!was.top); if (got.get(c.i).s < was.s) got.set(c.i, was); } } }
      const s = [...pts.values()].map(r => r.s), strong = s.some(x => x >= SURE) || s.length > 1;
      if (strong) { now = pose; cold = 0; poses = []; } else if (now && cells.length && ++cold > 4) { now = null; cold = 0; poses = []; }
      const where = M.map(c => at(m, ...c)); return { locked: strong || !!now && !fresh, fit: pose.s, where, mats: M.map(c => pocketAt(m, ...c)), cells: [...got.values()] };
    } };
}
