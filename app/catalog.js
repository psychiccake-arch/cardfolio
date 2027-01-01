// Every known card: names, sets, pictures and prices. Lists come with the app, so search
// works offline. Pictures and prices come from TCGdex (tcgdex.net). New sets are learned on the device.
import * as db from './store.js';
import { NF, ND, project, pack } from './match.js';
const API = 'https://api.tcgdex.net/v2/en/';
export const sets = [], list = [], byId = new Map(), rows = []; // rows: fingerprint row -> card
let core, version;
// Pictures come from three places. cards.json says which: 1 is TCGdex, 'p/...' and 'x/...' fill its gaps.
const place = (pic, serie, set, no) => !pic ? '' : pic === 1 ? `https://assets.tcgdex.net/en/${serie}/${set}/${no}` : (pic[0] === 'p' ? 'https://images.pokemontcg.io/' : 'https://images.scrydex.com/pokemon/') + pic.slice(2);
export const src = (img, big) => /pokemontcg\.io/.test(img) ? img + (big ? '_hires.png' : '.png') : /scrydex/.test(img) ? img + (big ? '/large' : '/small') : img + (big ? '/high.webp' : '/low.webp');
// Cards saved before their picture was known still find it.
export const imgOf = c => c.img || byId.get(c.cid)?.img || '';
function addSet([id, name, serie, era, total, all, cards], learned) {
  const s = { id, name, serie, era, total, all, cards: [] }; sets.push(s);
  for (const [no, n, pic, row] of cards) {
    const c = { cid: `${id}-${no}`, n, no: decodeURIComponent(no), raw: no, set: s, sn: name, img: place(pic, serie, id, no), key: '' };
    s.cards.push(c); list.push(c); byId.set(c.cid, c); if (pic && !learned) { c.row = rows.length; rows.push(c); } else if (learned && row) { c.row = rows.length; rows.push(c); }
  }
}
export const ready = () => core ||= (async () => {
  const [j, P, codes] = await Promise.all([fetch('data/cards.json').then(r => r.json()), fetch('data/proj.bin').then(r => r.arrayBuffer()), fetch('data/codes.bin').then(r => r.arrayBuffer())]);
  j.sets.forEach(s => addSet(s));
  let all = new Int8Array(codes); version = j.v; const more = (await db.kvGet('learned'))?.filter(m => m.v === version);
  // Sets learned on this device, unless an app update has since brought them.
  if (more) for (const m of more) if (!sets.some(s => s.id === m.set[0])) { const t = new Int8Array(all.length + m.codes.length); t.set(all); t.set(m.codes, all.length); all = t; addSet(m.set, true); }
  // Cards this person taught the scanner.
  const mine = (await db.kvGet('mine') || []).filter(m => byId.has(m.cid)), F = new Float32Array(P);
  if (mine.length) { const t = new Int8Array(all.length + mine.length * ND); t.set(all); mine.forEach((m, i) => { t.set(pack(project(m.f, F)), all.length + i * ND); rows.push(byId.get(m.cid)); }); all = t; }
  return { P, codes: all.buffer };
})().catch(e => { core = null; throw e; });
export const info = c => ({ cid: c.cid, n: c.n, sn: c.sn, no: c.no, img: c.img, ...(c.own ? { ph: c.ph, fp: c.fp } : {}) });
export const isOwn = cid => !!cid?.startsWith('my-');
// A card the person added by hand and taught, so it can be searched and scanned like the others.
export function addOwn(x) {
  let c = byId.get(x.cid); if (!c) { c = { cid: x.cid, n: x.n, no: x.no || '', raw: '', sn: x.sn || '', set: { id: 'my', name: x.sn || '' }, img: '', key: '', own: true }; list.push(c); byId.set(c.cid, c); }
  c.ph = x.ph || c.ph; c.fp = x.fp; return c;
}
export const known = cid => rows.some(r => r.cid === cid);
// Keeps the 528 numbers rather than the 128, so they still work after the matching improves.
export async function teach(cid, looks) {
  const f = new Float32Array(NF); for (const l of looks) for (let i = 0; i < NF; i++) f[i] += l[i] / looks.length;
  const all = (await db.kvGet('mine') || []).filter(m => m.cid !== cid); all.push({ cid, f }); await db.kvSet('mine', all);
  return pack(project(f, new Float32Array((await ready()).P)));
}

const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f’'.]/g, '').toLowerCase();
export function search(q, max = 60) {
  const w = flat(q).split(/[\s/]+/).filter(Boolean); if (!w.length) return [];
  const out = [];
  for (let i = list.length - 1; i >= 0 && out.length < 400; i--) { const c = list[i]; c.key ||= flat(`${c.n} ${c.sn} ${c.set.id} #${c.no}`) + ' '; if (w.every(t => /^\d+$/.test(t) ? new RegExp(`(^|[ #])0*${+t}(?!\\d)`).test(c.key) : c.key.includes(t))) out.push(c); }
  const first = flat(q); return out.sort((a, b) => flat(b.n).startsWith(first) - flat(a.n).startsWith(first)).slice(0, max);
}

// ---- versions and prices ----
const info7 = new Map(), waiting = new Map(); let live = 0; const queue = [];
export const VERSIONS = ['Normal', 'Reverse holo', 'Holo', '1st Edition'];
const KEYS = { Normal: ['normal', 'unlimited'], 'Reverse holo': ['reverse-holofoil', 'reverse'], Holo: ['holofoil', 'unlimited-holofoil'], '1st Edition': ['1st-edition-holofoil', '1st-edition', '1st-edition-normal'] };
export async function loadPrices() { for (const [k, v] of Object.entries(await db.kvGet('prices') || {})) info7.set(k, v); }
let saving; const keep = () => { clearTimeout(saving); saving = setTimeout(() => db.kvSet('prices', Object.fromEntries(info7)), 1500); };
const step = () => { while (live < 4 && queue.length) { live++; queue.shift()().finally(() => { live--; step(); }); } };
export function details(cid, maxAge = 7 * 864e5) {
  const h = info7.get(cid); if (h && Date.now() - h.at < maxAge) return Promise.resolve(h);
  if (isOwn(cid) || !byId.has(cid) || !navigator.onLine) return Promise.resolve(h || null);
  if (!waiting.has(cid)) waiting.set(cid, new Promise(ok => { queue.push(async () => {
    try {
      const r = await fetch(API + 'cards/' + cid, { signal: AbortSignal.timeout(15000) }), j = await r.json(), v = j.variants || {}, p = {};
      for (const [k, x] of Object.entries(j.pricing?.tcgplayer || {})) if (x && typeof x === 'object' && (x.marketPrice ?? x.midPrice) != null) p[k] = x.marketPrice ?? x.midPrice;
      const d = { at: Date.now(), p, v: [v.normal && 'Normal', v.reverse && 'Reverse holo', v.holo && 'Holo', v.firstEdition && '1st Edition'].filter(Boolean), r: j.rarity || '', a: j.illustrator || '' };
      info7.set(cid, d); keep(); ok(d); clearTimeout(news.t); news.t = setTimeout(() => db.bus.dispatchEvent(new Event('prices')), 700);
    } catch { ok(h || null); } finally { waiting.delete(cid); }
  }); step(); }));
  return waiting.get(cid);
}
export function price(c) {
  if (c.val != null) return c.val;
  const d = info7.get(c.cid); if (!d) return null;
  for (const k of KEYS[c.v] || []) if (d.p[k] != null) return d.p[k];
  const any = Object.values(d.p); return any.length === 1 ? any[0] : null;
}
export const rarity = cid => info7.get(cid)?.r || '';
export const money = n => n == null ? '' : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const total = cs => cs.reduce((s, c) => s + (price(c) || 0), 0);

// ---- new sets ----
// Once a day, asks for the list of sets. Unknown ones are downloaded and learned by the camera worker.
export async function news(learn, say) {
  await ready(); if (!navigator.onLine || (await db.kvGet('lookedv') === version && Date.now() - (await db.kvGet('looked') || 0) < 864e5)) return 0;
  const now = await (await fetch(API + 'sets')).json(), skip = await db.kvGet('skipsets') || {}, got = (await db.kvGet('learned') || []).filter(m => m.v === version); let n = 0;
  for (const b of now.filter(s => !sets.some(x => x.id === s.id) && !(skip[s.id] > Date.now())).slice(-6)) {
    const s = await (await fetch(API + 'sets/' + encodeURIComponent(b.id))).json();
    if (s.serie?.id === 'tcgp' || sets.some(x => x.id === s.id)) { skip[b.id] = 9e15; continue; } // phone-only cards
    const pics = (s.cards || []).filter(c => c.image); if (pics.length < s.cards.length * .6) { skip[b.id] = Date.now() + 5 * 864e5; continue; } // pictures not out yet
    say?.(`Learning the new set ${s.name}…`);
    const r = await learn(pics.map(c => c.image + '/low.webp')), good = new Set(r.ok), row = [s.id, s.name, s.serie.id, s.serie.name, s.cardCount.official, s.cardCount.total, []];
    const cards = [...pics.filter((_, i) => good.has(i)).map(c => [c.localId, c.name, 1, 1]), ...s.cards.filter(c => !c.image || !good.has(pics.indexOf(c))).map(c => [c.localId, c.name, c.image ? 1 : 0, 0])];
    row[6] = cards; got.push({ v: version, set: row, codes: new Int8Array(r.codes) }); addSet(row, true); n++;
  }
  await db.kvSet('learned', got); await db.kvSet('skipsets', skip); await db.kvSet('looked', Date.now()); await db.kvSet('lookedv', version); return n;
}
