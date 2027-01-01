// Finds the red and white label of a PSA case in the camera picture and reads the grade from it.
// The reader is Tesseract (app/ocr, Apache license). It runs on the device and is only loaded when a label is seen.
const WORDS = [[/GEM\s*-?\s*M[IT]N?T?/, 10], [/NM\s*-\s*MT\s*\+/, 8.5], [/NM\s*-\s*MT/, 8], [/NM\s*\+/, 7.5], [/EX\s*-\s*MT\s*\+/, 6.5], [/EX\s*-\s*MT/, 6], [/VG\s*-\s*EX\s*\+/, 4.5], [/VG\s*-\s*EX/, 4], [/EX\s*\+/, 5.5], [/VG\s*\+/, 3.5], [/GOOD\s*\+/, 2.5], [/MINT/, 9], [/NM/, 7], [/EX/, 5], [/VG/, 3], [/GOOD/, 2], [/FR/, 1.5], [/PR/, 1]];
// Words on the right of the label, where the grade is. A name like "EX" in the middle of a line doesn't count.
const END = '[\\s|\\]\\[!Il.,_]*$', gradeWord = l => { for (const [re, g] of WORDS) { const m = new RegExp(`(^|\\s)(${re.source})${END}`).exec(l); if (m) return { g, cut: m.index }; } return null; };
export function parse(text) {
  const L = text.toUpperCase().replace(/[—–_]/g, '-').replace(/-[\s-]*-/g, '-').split('\n').map(s => s.trim()).filter(Boolean); let word = null, num = null, cert = '', no = '', at = -1; const title = [];
  for (const [i, l] of L.entries()) {
    const c = /(\d{7,9})\D*$/.exec(l); if (c) { cert = c[1]; break; }
    let s = l, m; if (!word && (m = gradeWord(l))) { word = m.g; at = i; s = l.slice(0, m.cut); }
    else if (word != null && num == null && i <= at + 2 && (m = new RegExp(`(^|\\s)(10|[1-9](?:\\.5)?)${END}`).exec(l))) { num = +m[2]; s = l.slice(0, m.index); }
    else if (!no && (m = /#\s*([A-Z]{0,4}\d{1,3})\S*[^A-Z0-9]*$/.exec(l))) { no = m[1]; s = l.slice(0, m.index); }
    s = s.replace(/[^A-Z0-9&'.\/ -]/g, ' ').replace(/\s+/g, ' ').replace(/^[^A-Z0-9]+|[^A-Z0-9.]+$/g, ''); if (/[A-Z]{3}/.test(s)) title.push(s);
  }
  if (word == null) return null; return { g: String(word), sure: word === num, clash: num != null && num !== word, cert, no, title };
}
const nice = s => s.toLowerCase().replace(/(^|[\s\/-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\s*-\s*/g, '-');
// A name and set for a card no list has. The last line is usually the card, the ones above it the set.
export const naming = l => ({ n: nice(l.title.at(-1) || ''), sn: l.title.slice(0, -1).map(nice).join(' '), no: l.no });

// Looks for a red frame, much wider than tall, with plain bright paper inside. Box in shares of the picture.
export function findLabel({ data: d, width: W, height: H }) {
  const red = new Uint8Array(W * H), st = new Int32Array(W * H); for (let i = 0, o = 0; i < red.length; i++, o += 4) red[i] = d[o] > 110 && d[o] - d[o + 1] > 55 && d[o] - d[o + 2] > 45 ? 1 : 0;
  let best = null;
  for (let s = 0; s < red.length; s++) {
    if (red[s] !== 1) continue; let n = 0, top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; const px = []; st[top++] = s; red[s] = 2;
    while (top) { const i = st[--top], x = i % W, y = i / W | 0; n++; px.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b, j = Y * W + X; if (X >= 0 && X < W && Y >= 0 && Y < H && red[j] === 1) { red[j] = 2; st[top++] = j; } } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < W * .28 || w / h < 2.3 || w / h > 5.2 || n > w * h * .6) continue;
    let plain = 0, all = 0; for (let y = y0 + h * .25 | 0; y < y0 + h * .75; y += 1) for (let x = x0 + w * .08 | 0; x < x0 + w * .92; x += 2) { const o = (y * W + x) * 4, hi = Math.max(d[o], d[o + 1], d[o + 2]), lo = Math.min(d[o], d[o + 1], d[o + 2]); all++; if (hi > 95 && hi - lo < 70) plain++; } if (plain < all * .55) continue;
    // How far it is turned, from its top edge.
    let l = H, r = H; for (const i of px) { const x = i % W, y = i / W | 0; if (x > x0 + w * .1 && x < x0 + w * .25) l = Math.min(l, y); if (x > x0 + w * .75 && x < x0 + w * .9) r = Math.min(r, y); } const a = Math.atan2(r - l, w * .65);
    if (Math.abs(a) < .3 && (!best || w > best.px)) best = { px: w, x: x0 / W, y: y0 / H, w: w / W, h: h / H, a };
  }
  return best;
}
let reader; const lib = () => new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('reader')); }; document.head.append(s); });
const boot = () => reader ||= (async () => { await lib(); const u = new URL('ocr/', document.baseURI).href, w = await window.Tesseract.createWorker('eng', 1, { workerPath: u + 'worker.min.js', corePath: u + 'tesseract-core-simd-lstm.wasm.js', langPath: u.slice(0, -1), workerBlobURL: false }); await w.setParameters({ tessedit_pageseg_mode: '6' }); return w; })().catch(e => { reader = null; throw e; });
export const read = async canvas => parse((await (await boot()).recognize(canvas)).data.text);
