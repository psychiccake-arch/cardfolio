// Every known card: names, sets, pictures and prices. Lists come with the app, so search
// works offline. Pictures and prices come from TCGdex (tcgdex.net). New sets are learned on the device.
import * as db from './store.js';
import * as net from './net.js';
import { NF, ND, project, pack } from './match.js';
const API = 'https://api.tcgdex.net/v2/en/';
export const sets = [], list = [], byId = new Map(); // US sets, every card that can be searched, and both by id
// rows: fingerprint row -> card, always in step with the codes the camera uses. base is the US list with
// what this device learned. Japanese and Chinese lists come after it, only while they are in use.
export let rows = [], auto = true, lang = '', gen = 0, loading = false; // loading: some lists are still on their way
// auto: every list is in use and the text on the card decides. Otherwise lang is the language chosen by hand.
{ const k = localStorage.getItem('scanlang'); if (k && k !== 'auto') { auto = false; lang = k === 'en' ? '' : k; } }
export const choice = () => auto ? 'auto' : lang || 'en';
export const LANGS = { en: 'English', ja: 'Japanese', zh: 'Chinese', ko: 'Korean', xx: 'Another language' }, PACKS = ['ja', 'zh'];
const base = [], packs = new Map(); let core, version, baseCodes, live_ = [], told = () => {};
export const onRows = f => told = f;
const join = l => { const t = new Int8Array(l.reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of l) { t.set(a, o); o += a.length; } return t; };
const compose = c => { const on = live_.map(l => packs.get(l)); rows = base.concat(...on.map(p => p.cards)); c.codes = join([baseCodes, ...on.map(p => p.codes)]).buffer; gen++; told(); };
const lessons = new Set(); // cards taught on this device or by hand
export const taught = () => { const l = []; if (lessons.size) rows.forEach((c, i) => lessons.has(c) && l.push(i)); return l.slice(-60); };
const grow = (cards, add) => { base.push(...cards); baseCodes = join([baseCodes, add]); };
// Adds cards the scanner just learned. Cards and numbers go in together, so the two always line up.
export const extend = async (add, cards) => { const c = await ready(); [cards].flat().forEach(x => lessons.add(x)); grow([cards].flat(), add); compose(c); };
const load = l => { if (!packs.has(l)) packs.set(l, (async () => {
  const [j, b] = await Promise.all([fetch(`data/${l}.json`).then(r => r.json()), fetch(`data/${l}.bin`).then(r => r.arrayBuffer())]), cards = [], dir = l === 'zh' ? 'zh-tw' : l;
  for (const [id, name, serie, era, total, all, cs] of j.sets) { const s = { id, name, serie, era, total, all, cards: [] }; for (const [no, n, pic, native] of cs) { const c = { cid: `${l}~${id}-${no}`, n, no, raw: no, set: s, sn: serie === 'promo' || serie === 'x' ? name : `${id} ${name}`, img: pic === 1 ? `https://assets.tcgdex.net/${dir}/${serie}/${id}/${no}` : pic?.[0] === 'x' ? place(pic) : '', key: '', lang: l, nn: native || n }; list.push(c); byId.set(c.cid, c); if (pic) cards.push(c); } }
  const mine = (await db.kvGet('mine') || []).filter(m => m.cid.startsWith(l + '~') && byId.has(m.cid)), F = new Float32Array((await ready()).P); cards.push(...mine.map(m => byId.get(m.cid))); mine.forEach(m => lessons.add(byId.get(m.cid)));
  const p = { cards, codes: join([new Int8Array(b), ...mine.map(m => pack(project(m.f, F)))]) }; packs.set(l, p); return p;
})().catch(e => { packs.delete(l); throw e; })); return packs.get(l); };
// Chooses the language of the cards being scanned. also: languages of cards we expect to see.
export async function use(l, also = []) {
  const was = l; auto = l === 'auto'; lang = l === 'auto' || l === 'en' ? '' : l; localStorage.setItem('scanlang', l); const c = await ready(), want = [...new Set([lang, ...(auto ? PACKS : []), ...also])].filter(x => PACKS.includes(x)).sort();
  loading = true; try { await Promise.all(want.map(load)); } finally { if (choice() === was) loading = false; } if (choice() !== was || want.join() === live_.join()) return; live_ = want; compose(c);
}
// Printed in made-up letters, the same everywhere, so there is no language to read or choose.
const RUNES = new Set(['miscp-001']);
// A US card standing in for a foreign one with the same picture, when no list has the real one.
const twins = new Map();
export const as = (c, l = lang) => { if (!l || !c || c.lang || c.own || RUNES.has(c.cid)) return c; const k = l + c.cid; if (!twins.has(k)) twins.set(k, { ...c, as: l }); return twins.get(k); };
// The same picture in other languages: rows with nearly the same numbers, two for each language at most.
// Empty when it is only known in one language, because then there is nothing to choose from.
let kinGen = -1, kinOf = new Map(), nums;
export function family(row) {
  if (kinGen !== gen) { kinGen = gen; kinOf = new Map(); nums = join([baseCodes, ...live_.map(l => packs.get(l).codes)]); } if (kinOf.has(row)) return kinOf.get(row);
  const n = rows.length, l = [], len = i => { let s = 0; for (let k = i * ND, e = k + ND; k < e; k++) s += nums[k] * nums[k]; return Math.sqrt(s); }, own = len(row), o = row * ND, old = new Map(), { n: name, lang: mine } = rows[row];
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0, p = i * ND; k < ND; k++, p++) s += nums[p] * nums[o + k]; const kin = rows[i].n === name && rows[i].lang !== mine; if (i !== row && !kin && s < .8 * own * 127 * 2) continue; const v = i === row ? 1.1 : s / own / len(i); if (rows[i].own || !imgOf(rows[i])) continue; if (v > .8) l.push([i, v]); else if (kin && v > .62 && v > (old.get(rows[i].lang)?.[1] || 0)) old.set(rows[i].lang, [i, v]); }
  // Older cards differ more between languages: other foil, other layout. Then the name has to be the same too.
  for (const [k, x] of old) if (!l.some(([i]) => rows[i].lang === k)) l.push(x);
  const few = new Map(); for (const [i] of l.sort((a, b) => b[1] - a[1])) { const k = rows[i].lang || 'en', t = few.get(k) || []; if (t.length < 2) few.set(k, [...t, i]); }
  const f = few.size > 1 ? [...few.values()].flat().sort((a, b) => a - b) : []; kinOf.set(row, f); return f;
}
// What to compare the text with: the family, or just the US card when no other language is known.
export const group = row => { const f = family(row), c = rows[row]; return RUNES.has(c?.cid) ? [] : f.length ? f : c && !c.lang && !c.own && imgOf(c) ? [row] : []; };
// The same card in another language: the real one if a list has it, otherwise the US card standing in.
export function sibling(cid, l) {
  if (RUNES.has(cid)) return l ? null : byId.get(cid);
  const row = rows.findIndex(c => c.cid === cid), f = row < 0 ? [] : family(row), hit = f.find(i => (rows[i].lang || '') === l); if (hit != null) return rows[hit];
  const us = f.map(i => rows[i]).find(c => !c.lang) || (isJp(cid) ? null : byId.get(cid)); return us ? l ? as(us, l) : us : null;
}
export const reprints = c => { const row = rows.indexOf(c); return row < 0 ? [] : family(row).filter(i => i !== row && rows[i].lang === c.lang).map(i => rows[i]); };
// A family is talked about by its first row, which is the US card if there is one.
export const head = row => family(row)[0] ?? row;
// What the text said: a row, or null for none of the known languages. Then it is most likely Japanese, the
// language with the most cards no list has a picture of, then Chinese.
export const printed = (f, won) => { if (won != null) return rows[won]; const us = f.map(i => rows[i]).find(c => !c.lang); return us && as(us, ['ja', 'zh', 'xx'].find(l => !f.some(i => rows[i].lang === l))); };
export const foreign = c => !!(c.lang || c.as);
// Pictures come from three places. cards.json says which: 1 is TCGdex, 'p/...' and 'x/...' fill its gaps.
const place = (pic, serie, set, no) => !pic ? '' : pic === 1 ? `https://assets.tcgdex.net/en/${serie}/${set}/${no}` : (pic[0] === 'p' ? 'https://images.pokemontcg.io/' : 'https://images.scrydex.com/pokemon/') + pic.slice(2);
export const src = (img, big) => /pokemontcg\.io/.test(img) ? img + (big ? '_hires.png' : '.png') : /scrydex/.test(img) ? img + (big ? '/large' : '/small') : img + (big ? '/high.webp' : '/low.webp');
// Cards saved before their picture was known still find it.
export const imgOf = c => c.img || byId.get(c.cid)?.img || '';
function addSet([id, name, serie, era, total, all, cards], learned) {
  const s = { id, name, serie, era, total, all, cards: [] }; sets.push(s);
  for (const [no, n, pic, row] of cards) {
    const c = { cid: `${id}-${no}`, n, no: decodeURIComponent(no), raw: no, set: s, sn: name, img: place(pic, serie, id, no), key: '' };
    s.cards.push(c); list.push(c); byId.set(c.cid, c); if (learned ? row : pic) base.push(c);
    if (!learned) for (let i = 0; i < row; i++) base.push(c); // more looks of the same card, such as another foil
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
  if (mine.length) { const t = new Int8Array(all.length + mine.length * ND); t.set(all); mine.forEach((m, i) => { t.set(pack(project(m.f, F)), all.length + i * ND); base.push(byId.get(m.cid)); lessons.add(byId.get(m.cid)); }); all = t; }
  baseCodes = all; rows = base.slice();
  return { P, codes: all.buffer };
})().catch(e => { core = null; throw e; });
export const info = c => ({ cid: c.cid, n: c.n, sn: c.sn, no: c.no, img: c.img, ...(foreign(c) ? { lang: c.lang || c.as } : {}), ...(c.own ? { ph: c.ph, fp: c.fp } : {}) });
export const isJp = cid => !!cid?.includes('~');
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
export function search(q, max = 60, l = lang) {
  const w = flat(q).split(/[\s/]+/).filter(Boolean); if (!w.length) return [];
  const out = [];
  for (let i = list.length - 1; i >= 0 && out.length < (l || auto ? 2500 : 400); i--) { const c = list[i]; if (c.lang && c.lang !== l && !(auto && !l)) continue; c.key ||= flat(`${c.n} ${c.nn || ''} ${c.sn} ${c.set.id} #${c.no}`) + ' '; if (w.every(t => /^\d+$/.test(t) ? new RegExp(`(^|[ #])0*${+t}(?!\\d)`).test(c.key) : c.key.includes(t))) out.push(c); }
  const first = flat(q); return out.sort((a, b) => (l ? !!b.lang - !!a.lang : !!a.lang - !!b.lang) || flat(b.n).startsWith(first) - flat(a.n).startsWith(first)).slice(0, max).map(c => as(c, l));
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
  if (isOwn(cid) || isJp(cid) || !byId.has(cid) || !net.on()) return Promise.resolve(h || null);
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
// The daily price list: TCGplayer prices of US and Japanese cards, made by tools/prices.py on GitHub. Kept on the
// device, so there are prices without internet, also for cards nobody owns yet. Numbers are in the order of
// VERSIONS. A negative one is an asking price: the card is for sale, but has no recent sales.
const BOOK = 'https://raw.githubusercontent.com/psychiccake-arch/cardfolio/prices/prices.json'; let book = null, asked = 0;
export const bookDate = () => book?.at || 0;
export async function prices(force) {
  if (!book) { const b = await db.kvGet('book'); if (b) { book = b; db.bus.dispatchEvent(new Event('prices')); } }
  if (!net.on() || !force && (book?.w && Date.now() - bookDate() < 26 * 36e5 || Date.now() - asked < 36e5)) return !!book; asked = Date.now();
  try { const r = await fetch(BOOK, { signal: AbortSignal.timeout(60000) }); if (!r.ok) return !!book; const b = await r.json(); if (!b.p || !b.at) return !!book; book = b; await db.kvSet('book', b); db.bus.dispatchEvent(new Event('prices')); } catch { /* keep the old one */ } return !!book;
}
const look = (part, cid) => { if (!book || !cid) return; for (let i = cid.lastIndexOf('-'); i > 0; i = cid.lastIndexOf('-', i - 1)) { const s = part[cid.slice(0, i)]; if (s) return s[decodeURIComponent(cid.slice(i + 1))] || s[cid.slice(i + 1)]; } };
const listed = cid => look(book?.p, cid);
// Prints that look like the normal card but carry a stamp, or another border or back: [name, price].
export const specials = cid => Object.entries(look(book?.x, cid) || {});
// The versions a card comes in. Without internet the price list knows them too.
export const kinds = (cid, d) => { const a = listed(cid), l = d?.v?.length ? d.v : VERSIONS.filter((_, i) => a?.[i]); return l.length ? l : ['Normal']; };
function found(c) {
  if (c.lang && !isJp(c.cid) && !RUNES.has(c.cid)) return null; // US prices say nothing about a foreign card
  const x = look(book?.x, c.cid)?.[c.v]; if (x) return x;
  const a = listed(c.cid); if (!a) return null; const i = VERSIONS.indexOf(c.v || 'Normal'), any = a.filter(Boolean); return a[i] || (any.length === 1 ? any[0] : null);
}
// How much a card went up or down since the list of a week ago. Only real prices are compared, not asking prices.
function moved(c) {
  const now = c.val == null && book?.w ? found(c) : null; if (!(now > 0)) return 0;
  const x = look(book.x, c.cid)?.[c.v], a = listed(c.cid), was = x ? look(book.w.x, c.cid)?.[c.v] : look(book.w.p, c.cid)?.[a.indexOf(now, a[VERSIONS.indexOf(c.v || 'Normal')] ? VERSIONS.indexOf(c.v || 'Normal') : 0)];
  return was > 0 ? now - was : 0;
}
// { by, text } for some cards, or null when there is nothing to compare with yet.
export function trend(cs) {
  if (!book?.w || !cs.some(c => c.val == null && found(c) > 0)) return null;
  const by = Math.round(cs.reduce((s, c) => s + moved(c), 0) * 100) / 100, days = Math.max(1, Math.round((book.at - book.w.at) / 864e5)), when = days === 1 ? 'in the last day' : `in the last ${days} days`;
  return { by, text: by ? `${by > 0 ? 'Up' : 'Down'} ${money(Math.abs(by))} ${when}` : `No change ${when}` };
}
// True when the price is only what sellers ask.
export const asking = c => c.val == null && found(c) < 0;
export function price(c) {
  if (c.val != null) return c.val; const f = found(c); if (f) return Math.abs(f);
  if (c.lang) return null;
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
  const core_ = await ready(); if (!net.on() || (await db.kvGet('lookedv') === version && Date.now() - (await db.kvGet('looked') || 0) < 864e5)) return 0;
  const now = await (await fetch(API + 'sets')).json(), skip = await db.kvGet('skipsets') || {}, got = (await db.kvGet('learned') || []).filter(m => m.v === version); let n = 0;
  for (const b of now.filter(s => !sets.some(x => x.id === s.id) && !(skip[s.id] > Date.now())).slice(-6)) {
    const s = await (await fetch(API + 'sets/' + encodeURIComponent(b.id))).json();
    if (s.serie?.id === 'tcgp' || sets.some(x => x.id === s.id)) { skip[b.id] = 9e15; continue; } // phone-only cards
    const pics = (s.cards || []).filter(c => c.image); if (pics.length < s.cards.length * .6) { skip[b.id] = Date.now() + 5 * 864e5; continue; } // pictures not out yet
    say?.(`Learning the new set ${s.name}…`);
    const r = await learn(pics.map(c => c.image + '/low.webp')), good = new Set(r.ok), row = [s.id, s.name, s.serie.id, s.serie.name, s.cardCount.official, s.cardCount.total, []];
    const cards = [...pics.filter((_, i) => good.has(i)).map(c => [c.localId, c.name, 1, 1]), ...s.cards.filter(c => !c.image || !good.has(pics.indexOf(c))).map(c => [c.localId, c.name, c.image ? 1 : 0, 0])];
    row[6] = cards; got.push({ v: version, set: row, codes: new Int8Array(r.codes) }); addSet(row, true); baseCodes = join([baseCodes, new Int8Array(r.codes)]); compose(core_); n++;
  }
  await db.kvSet('learned', got); await db.kvSet('skipsets', skip); await db.kvSet('looked', Date.now()); await db.kvSet('lookedv', version); return n;
}
