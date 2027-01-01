// Is it fine to use the internet now? Offline mode is for card shows and other places with bad internet,
// where a weak signal is worse than none: everything waits for answers that never come.
import * as db from './store.js';
export const off = () => localStorage.getItem('offline') === '1';
export const on = () => navigator.onLine && !off();
export const setOff = v => { localStorage.setItem('offline', v ? '1' : '0'); db.bus.dispatchEvent(new Event('net')); };
const OCR = ['tesseract.min.js', 'worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz'].map(f => 'ocr/' + f);
const missing = async (name, urls) => { const c = await caches.open(name), out = []; for (const u of urls) if (!await c.match(u)) out.push(u); return out; };
// What a device still needs: the label reader, and pictures of the cards in the collection.
export async function need(pics) { const a = await missing('cfocr-1', OCR.map(f => new URL(f, document.baseURI).href)), b = await missing('cfpics', [...new Set(pics)]); return { reader: a, pics: b }; }
export async function fetchAll({ reader, pics }, say) {
  const jobs = [...reader.map(u => ['cfocr-1', u]), ...pics.map(u => ['cfpics', u])], n = jobs.length; let at = 0, done = 0, bad = 0;
  await Promise.all([...Array(4)].map(async () => { while (at < n) { const [c, u] = jobs[at++]; try { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw 0; await (await caches.open(c)).put(u, r); } catch { bad++; } say?.(++done, n); } })); return bad;
}
