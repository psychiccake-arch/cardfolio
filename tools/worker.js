import * as M from '/app/match.js';
import { scene, rough, rng, GUIDE } from '/tools/scene.js';
let P, codes;
const load = async u => { const b = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
const clean = i => M.features(M.patch(i, i.width / 2, i.height / 2, i.width));
// Something held up that is not a card we know: a zoomed-in scrap of a picture.
const junk = (i, r) => { const w = i.width * .4 | 0, h = i.height * .3 | 0, X = r() * (i.width - w) | 0, Y = r() * (i.height - h) | 0, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) d.set(i.data.subarray(((y + Y) * i.width + X) * 4, ((y + Y) * i.width + X + w) * 4), y * w * 4); return M.find(scene({ data: d, width: w, height: h }, r, 1, .5), GUIDE, P, codes).top; };
onmessage = async ({ data: q }) => {
  try {
    if (q.P) { P = new Float32Array(q.P); codes = new Int8Array(q.codes); }
    const out = [];
    for (const [n, u] of q.jobs) {
      let i; try { i = await load(u); } catch { out.push(q.mode === 'eval' ? { n, bad: 1 } : new Float32Array(M.NF * (1 + (q.k || 0)))); continue; }
      const r = rng(n * 7919 + q.seed);
      if (q.mode === 'eval') { const t = performance.now(), sc = q.hard > 1 ? rough(i, r) : scene(i, r, 1, q.hard), f = [false, true].map(o => M.find(sc, GUIDE, P, codes, null, o)).sort((a, b) => b.s - a.s)[0]; out.push({ n, top: f.top, ms: performance.now() - t, junk: junk(i, r) }); continue; }
      const f = new Float32Array(M.NF * (1 + (q.k || 0))); f.set(clean(i));
      for (let k = 0; k < (q.k || 0); k++) { const G = GUIDE, s = k ? rough(i, r, .3) : scene(i, r, .25, r()); f.set(M.features(M.patch(s, G.cx, G.cy, G.w)), M.NF * (k + 1)); }
      out.push(f);
    }
    postMessage(q.mode === 'eval' ? { id: q.id, out } : { id: q.id, buf: await new Blob(out).arrayBuffer() });
  } catch (e) { postMessage({ id: q.id, err: String(e.stack || e) }); }
};
