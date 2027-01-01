// Cards no database has: Topps, Bandai Carddass, sports, homemade. Once taught, the scanner's numbers are
// kept on the card itself (fp), so they sync and are in backups. Their ids start with "my-".
import * as inv from './inv.js';
import * as cat from './catalog.js';
import * as cam from './camera.js';
import { NF, project, pack } from './match.js';
const SCALE = 20, have = new Set();
const write = f => btoa(String.fromCharCode(...new Uint8Array(Int8Array.from(f, x => Math.max(-127, Math.min(127, Math.round(x * SCALE)))).buffer)));
const read = s => { const b = atob(s); return b.length === NF ? Float32Array.from(new Int8Array(Uint8Array.from(b, c => c.charCodeAt(0)).buffer), x => x / SCALE) : null; };
// Tells the scanner about every taught card in the collection that it doesn't know yet.
export async function enroll() {
  const l = [...inv.cards.values()].filter(c => c.fp && !c.d && cat.isOwn(c.cid)); if (!l.length) return;
  const core = await cam.ready(), P = new Float32Array(core.P);
  for (const c of l) { const card = cat.addOwn(c); for (const s of c.fp.split(',')) { const k = c.cid + s; if (have.has(k)) continue; have.add(k); let f = null; try { f = read(s); } catch { /* damaged: skip it */ } if (f) await cam.extend(pack(project(f, P)), card); } }
}
// Each lesson is kept, up to three, so a foil card can be taught in different light.
export async function teach(id, looks) {
  const f = new Float32Array(NF); for (const l of looks) for (let i = 0; i < NF; i++) f[i] += l[i] / looks.length;
  await inv.teachOwn(id, write(f)); await enroll();
}
