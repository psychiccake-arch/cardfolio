// Runs the matching away from the screen, so the camera view stays smooth.
import * as M from './match.js';
import * as T from './tongue.js';
import { pageReader } from './pagereader.js';
let mine = [], P, codes, gen, hint, odd = true, reader, shape = '';
const art = new Map(), pairs = new Map(); // known pictures ready for comparing, newest last
const fetchArt = u => { if (!art.has(u)) { if (art.size > 90) { art.delete(art.keys().next().value); pairs.clear(); } art.set(u, (async () => { const b = await createImageBitmap(await (await fetch(u, { signal: AbortSignal.timeout(6000) })).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return T.known(x.getImageData(0, 0, b.width, b.height)); })().catch(() => { art.delete(u); return null; })); } return art.get(u); };
// Which of these pictures does the card's text look like? one: { row, l: [{ u: picture address, k: anything }] }.
// Answers { k, lead } for the best one, none: true when the text is like none of them, or null when it can't be told.
async function tongue(src, m, one) {
  const at = M.readAt(src, m, P, codes, one.rows); if (at.s < .45) return null;
  const l = (await Promise.all(one.l.map(async q => ({ ...q, a: await fetchArt(q.u) })))); if (l.some(q => !q.a)) return { lost: true }; const live = T.lift(src, at.m), won = l.map(() => []); let own = 0, art = 0;
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const k = l[i].u + '|' + l[j].u; if (!pairs.has(k)) pairs.set(k, T.differ(l[i].a, l[j].a)); const t = T.lean(live, l[i].a, l[j].a, pairs.get(k)), s = t.e > 1.5 ? t.v : l[i].g === l[j].g ? 9 : 0; if (t.e > 1.5 && l[i].g !== l[j].g) { own = Math.max(own, t.own); art = Math.max(art, t.art); } if (l[i].g !== l[j].g) { won[i].push(s); won[j].push(-s); } else { won[i].tie = (won[i].tie || 0) + (s === 9 ? 0 : s); won[j].tie = (won[j].tie || 0) - (s === 9 ? 0 : s); } }
  // Measured on pretend views and real cards: cards in the known language stay above .8.
  if (l.length === 1) { const v = T.alone(live, l[0].a); return v == null ? null : v < .7 ? { none: true, lead: 0 } : { k: l[0].k, lead: v > .8 ? .1 : 0 }; }
  // First the language, then which of its cards.
  const t = l.map((q, i) => ({ k: q.k, g: q.g, lead: Math.min(...won[i]), tie: won[i].tie || 0 })).sort((a, b) => b.lead - a.lead), best = t.filter(q => q.g === t[0].g).sort((a, b) => b.tie - a.tie)[0];
  return { k: best.k, lead: t[0].lead, none: own > 0 && own < .56 && art > .6 && t[0].lead < .08 };
}
const GUIDE = { cx: 84, cy: 112, w: 120 };
onmessage = async ({ data: q }) => {
  if (q.init) { P = new Float32Array(q.P); codes = new Int8Array(q.codes); gen = q.gen; mine = q.mine || []; hint = null; return; }
  if (q.frame) {
    // Always answers, even after an error: the camera waits for a reply before sending the next frame.
    let top = [], at = null; try { const f = M.find(q.frame, GUIDE, P, codes, hint, odd = !odd, mine); hint = f.s > .6 ? f : null; top = f.top; at = [f.cx, f.cy, f.w, f.a || 0]; } catch { hint = null; }
    postMessage({ top, at, gen }); return;
  }
  if (q.page) {
    let a = { locked: false, cells: [], fit: 0 }, same = false; try {
      const o = q.grid, k = [o.cols, o.rows, q.img.width, q.img.height, q.turn].join(); if (k !== shape) { shape = k; reader = pageReader({ cols: o.cols, rows: o.rows, width: q.img.width, height: q.img.height, size: o.size }); }
      // Still the page from before? Then there is nothing to learn yet.
      if (q.old.length) { const t = reader.read(q.img, o.F, { cells: q.old.map(c => ({ i: c.i, want: c.want })) }, P, codes); same = t.locked && t.cells.filter(c => c.here >= .5).length >= q.old.length / 2; if (!same) a = reader.read(q.img, o.F, q, P, codes); } else a = reader.read(q.img, o.F, q, P, codes);
    } catch { reader = null; shape = ''; }
    postMessage({ page: q.page, same, gen, ...a }); return;
  }
  if (q.tongues) { // [{ id, m, rows, l }] on one sharp picture
    const out = []; for (const o of q.tongues) { try { out.push([o.id, await tongue(q.img, o.m, o)]); } catch { out.push([o.id, null]); } } postMessage({ told: q.told, out }); return;
  }
  // Teaching: the card is lined up with the frame, so read it right there.
  if (q.teach) return postMessage({ look: M.features(M.patch(q.teach, GUIDE.cx, GUIDE.cy, GUIDE.w)) });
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
    postMessage({ learned: 1, ok, codes: add.buffer });
  }
};
