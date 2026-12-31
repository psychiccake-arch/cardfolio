// Makes pretend camera views of a card: tilt, glare, blur, color cast and a messy background.
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const SW = 168, SH = 224, GUIDE = { cx: 84, cy: 112, w: 120 };
// off: how far the card sits from the guide. hard: 0 easy to 1 nasty.
export function scene(img, r, off = 1, hard = 1) {
  const R = (a, b) => a + (b - a) * r(), S = k => R(-k, k), W = SW, H = SH, d = new Uint8ClampedArray(W * H * 4), g = GUIDE, h = g.w * 88 / 63 / 2;
  const cx = g.cx + S(.05 * off) * g.w, cy = g.cy + S(.05 * off) * g.w, z = 1 + R(-.13, .05) * off, a = S(.05 + .03 * off), c = Math.cos(a) * z, s = Math.sin(a) * z, k = .035 * hard * g.w;
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [cx + x * g.w / 2 * c - y * h * s + S(k), cy + x * g.w / 2 * s + y * h * c + S(k)]);
  const [A, B, C, D] = q, dx1 = B[0] - C[0], dx2 = D[0] - C[0], dx3 = A[0] - B[0] + C[0] - D[0], dy1 = B[1] - C[1], dy2 = D[1] - C[1], dy3 = A[1] - B[1] + C[1] - D[1], de = dx1 * dy2 - dx2 * dy1;
  const m6 = (dx3 * dy2 - dx2 * dy3) / de, m7 = (dx1 * dy3 - dx3 * dy1) / de, m0 = B[0] - A[0] + m6 * B[0], m1 = D[0] - A[0] + m7 * D[0], m2 = A[0], m3 = B[1] - A[1] + m6 * B[1], m4 = D[1] - A[1] + m7 * D[1], m5 = A[1];
  const I = [m4 - m5 * m7, m2 * m7 - m1, m1 * m5 - m2 * m4, m5 * m6 - m3, m0 - m2 * m6, m2 * m3 - m0 * m5, m3 * m7 - m4 * m6, m1 * m6 - m0 * m7, m0 * m4 - m1 * m3];
  const bg = [R(20, 230), R(20, 230), R(20, 230)], bw = R(4, 30), bk = R(0, 50), gain = R(.55, 1.25), gam = R(.8, 1.3), col = [1 + S(.14), 1, 1 + S(.18)], sx = S(.35), sy = S(.35), n = R(2, 9) * hard;
  const gl = r() < .55 * hard ? { x: R(.1, .9), y: R(.05, .95), a: R(0, 3), l: R(.15, .5), w: R(.04, .13), p: R(60, 210) } : null, haze = R(0, 28) * hard, iw = img.width, ih = img.height, bl = r() < .5 * hard;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const t = I[6] * x + I[7] * y + I[8], u = (I[0] * x + I[1] * y + I[2]) / t, v = (I[3] * x + I[4] * y + I[5]) / t, inn = u >= 0 && u < 1 && v >= 0 && v < 1;
    let e = 0, i = 0;
    if (inn) { i = ((v * ih | 0) * iw + (u * iw | 0)) * 4; if (gl) { const X = u - gl.x, Y = (v - gl.y) * 1.4, p = X * Math.cos(gl.a) + Y * Math.sin(gl.a), w = Y * Math.cos(gl.a) - X * Math.sin(gl.a); e = gl.p * Math.exp(-(p * p) / gl.l ** 2 - (w * w) / gl.w ** 2); } }
    const sh = gain * (1 + sx * (x / W - .5) + sy * (y / H - .5)), nn = (r() - .5) * 2 * n, st = ((x + y * .3) / bw | 0) % 2 * bk;
    for (let k = 0; k < 3; k++) { const b = inn && img.data[i + 3] > 128 ? img.data[i + k] : bg[k] + st; d[o + k] = 255 * (b / 255) ** gam * sh * col[k] + (inn ? e + haze : 0) + nn; }
    d[o + 3] = 255;
  }
  if (bl) { const t = d.slice(), f = 1 + (r() * 2 | 0); for (let y = f; y < H - f; y++) for (let x = f; x < W - f; x++) for (let k = 0, o = (y * W + x) * 4; k < 3; k++) d[o + k] = (t[o + k] * 2 + t[o + k - 4 * f] + t[o + k + 4 * f] + t[o + k - W * 4 * f] + t[o + k + W * 4 * f]) / 6; }
  return { data: d, width: W, height: H };
}
