// Works out where a binder page is in the picture from the cards recognized so far, so it doesn't
// have to be held exactly on the grid. A place is [a, b, c, d, x, y]: how far a step across and a step
// down the page go in the picture, and where its middle is.
export const straight = (z, x, y) => [z, 0, 0, z, x, y];
export const put = (f, q) => [f[0] * q.nx + f[2] * q.ny + f[4], f[1] * q.nx + f[3] * q.ny + f[5]];
export const size = f => (Math.hypot(f[0], f[1]) + Math.hypot(f[2], f[3])) / 2;
export const tilt = f => Math.atan2(f[1], f[0]);
// pts: { nx, ny where it belongs on a flat page, cx, cy, w, a where it was seen, s how sure } cw: a card's width on the flat page
export function locate(pts, cw) {
  const off = (f, p) => { const [x, y] = put(f, p); return Math.hypot(x - p.cx, y - p.cy) / (cw * size(f)); };
  let best = null;
  // Every card alone already says where the whole page is. Believe the one that most others agree with.
  for (const p of pts) {
    const z = p.w / cw, c = Math.cos(p.a) * z, s = Math.sin(p.a) * z, f = [c, s, -s, c, 0, 0]; const [x, y] = put(f, p); f[4] = p.cx - x; f[5] = p.cy - y;
    const ok = pts.filter(q => off(f, q) < .3), score = ok.reduce((t, q) => t + q.s, 0) + p.s / 10; if (!best || score > best.score) best = { f, ok, score };
  }
  if (!best) return null; let { f, ok } = best;
  if (ok.length > 1) { // best straight fit
    const n = ok.length, m = k => ok.reduce((t, q) => t + q[k], 0) / n, mx = m('nx'), my = m('ny'), X = m('cx'), Y = m('cy'); let u = 0, v = 0, w = 0;
    for (const q of ok) { const a = q.nx - mx, b = q.ny - my, c = q.cx - X, d = q.cy - Y; u += a * c + b * d; v += a * d - b * c; w += a * a + b * b; }
    f = [u / w, v / w, -v / w, u / w, 0, 0]; f[4] = X - f[0] * mx - f[2] * my; f[5] = Y - f[1] * mx - f[3] * my;
    // Enough cards in different rows and columns: allow for the phone being tipped.
    let aa = 0, ab = 0, bb = 0, ax = 0, bx = 0, ay = 0, by = 0; for (const q of ok) { const a = q.nx - mx, b = q.ny - my, c = q.cx - X, d = q.cy - Y; aa += a * a; ab += a * b; bb += b * b; ax += a * c; bx += b * c; ay += a * d; by += b * d; }
    const det = aa * bb - ab * ab; if (n >= 4 && det > aa * bb * .3 && Math.min(aa, bb) > cw * cw) { f = [(ax * bb - bx * ab) / det, (ay * bb - by * ab) / det, (bx * aa - ax * ab) / det, (by * aa - ay * ab) / det, 0, 0]; f[4] = X - f[0] * mx - f[2] * my; f[5] = Y - f[1] * mx - f[3] * my; }
  }
  const z = size(f); if (!(z > .55 && z < 1.35) || Math.abs(tilt(f)) > .35) return null;
  return { f, n: ok.length, fits: p => off(f, p) < .2 };
}
