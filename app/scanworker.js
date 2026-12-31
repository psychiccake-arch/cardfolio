// Runs the matching away from the screen, so the camera view stays smooth.
import * as M from './match.js';
let P, codes, hint;
const GUIDE = { cx: 84, cy: 112, w: 120 };
onmessage = async ({ data: q }) => {
  if (q.init) { P = new Float32Array(q.P); codes = new Int8Array(q.codes); return; }
  if (q.frame) {
    // Always answers, even after an error: the camera waits for a reply before sending the next frame.
    let top = []; try { const f = M.find(q.frame, GUIDE, P, codes, hint); hint = f.s > .8 ? f : null; top = f.top; } catch { hint = null; }
    postMessage({ top }); return;
  }
  if (q.learn) {
    const ok = [], out = [], one = async (u, i) => {
      try {
        const b = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);
        out[i] = M.pack(M.project(M.features(M.patch(x.getImageData(0, 0, b.width, b.height), b.width / 2, b.height / 2, b.width)), P));
      } catch { /* left out: it can still be found by name */ }
    };
    for (let i = 0; i < q.learn.length; i += 6) await Promise.all(q.learn.slice(i, i + 6).map((u, k) => one(u, i + k)));
    const l = []; q.learn.forEach((_, i) => { if (out[i]) { ok.push(i); l.push(out[i]); } });
    const add = new Int8Array(l.length * M.ND); l.forEach((v, i) => add.set(v, i * M.ND));
    const t = new Int8Array(codes.length + add.length); t.set(codes); t.set(add, codes.length); codes = t;
    postMessage({ learned: 1, ok, codes: add.buffer });
  }
};
