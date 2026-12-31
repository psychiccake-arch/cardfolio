// The collection. Every physical card is one record that never disappears: taking a card
// out marks why and when, and remembers its pocket, so it can always be put back.
//   card: { id, cid, n name, sn set name, no number, img, v version, q condition, note, ph photo id,
//           b binder, s pocket, at added, st 'in'|'out', out: { why, at, who, trade } , u }
import * as db from './store.js';
import { now, uid } from './merge.js';
export const cards = new Map(), binders = new Map(), events = new Map();
export const bus = new EventTarget();
const changed = () => bus.dispatchEvent(new Event('change'));
const put = (map, it) => { const o = map.get(it.id); if (!o || o.u <= it.u) map.set(it.id, it); };
const mapOf = name => name[0] === 'b' ? binders : name[0] === 'c' ? cards : name[0] === 'h' ? events : null;
const take = (name, data) => { const m = mapOf(name); if (m) for (const it of Object.values(data.items || {})) put(m, it); };
export async function init() { for (const r of await db.loadAll()) take(r.name, r.data); }
db.bus.addEventListener('remote', e => { take(e.detail.name, e.detail.data); changed(); });
// Another tab on this device saved something.
const tell = new BroadcastChannel('cardfolio'); tell.onmessage = async () => { await init(); changed(); };

const docOf = (map, it) => map === cards ? 'c_' + it.id[0] : map === binders ? 'b_all' : 'h_' + new Date(it.at).toISOString().slice(0, 7);
// Saves [map, item] pairs together: all of them or none.
async function commit(list) {
  const docs = new Map(), done = [];
  for (const [map, it] of list) { const x = { ...it, u: now(it.u || 0) }, n = docOf(map, x); if (!docs.has(n)) docs.set(n, { items: {} }); docs.get(n).items[x.id] = x; done.push([map, x]); }
  await db.saveMany([...docs]); for (const [m, x] of done) m.set(x.id, x);
  tell.postMessage(1); changed();
}
const event = (kind, ids, more = {}) => [events, { id: uid(), kind, ids, at: Date.now(), ...more }];

export const alive = () => [...cards.values()].filter(c => !c.d && c.st === 'in');
export const gone = () => [...cards.values()].filter(c => !c.d && c.st === 'out').sort((a, b) => b.out.at - a.out.at);
export const owned = cid => alive().filter(c => c.cid === cid);
export const binderList = () => [...binders.values()].filter(b => !b.d).sort((a, b) => a.o - b.o);
export const binder = id => { const b = binders.get(id); return b && !b.d ? b : null; };
export const history = () => [...events.values()].filter(e => !e.d).sort((a, b) => b.at - a.at);

// Which card is in which pocket. If two devices filled the same pocket while apart,
// the first card keeps it and the other waits in the loose pile.
export function layout(bid) {
  const slots = new Map(), b = binder(bid), max = b ? b.pages * b.grid[0] * b.grid[1] : 0;
  for (const c of alive().filter(c => c.b === bid && c.s != null).sort((a, z) => a.u - z.u || (a.id < z.id ? -1 : 1))) if (c.s < max && !slots.has(c.s)) slots.set(c.s, c);
  return slots;
}
export function loose() {
  const seated = new Set(); for (const b of binderList()) for (const c of layout(b.id).values()) seated.add(c.id);
  return alive().filter(c => !seated.has(c.id)).sort((a, b) => b.at - a.at);
}
export function ghosts(bid) { const m = new Map(); for (const c of gone()) if (c.b === bid && c.s != null && !m.has(c.s) && !c.out.hide) m.set(c.s, c); return m; }
export const pocketsOf = b => b.grid[0] * b.grid[1];
export const where = c => { const b = binder(c.b); return b && layout(b.id).get(c.s)?.id === c.id ? `${b.n}, page ${Math.floor(c.s / pocketsOf(b)) + 1}, pocket ${c.s % pocketsOf(b) + 1}` : 'Loose cards'; };
export function freePocket(bid, cid, taken = new Set()) {
  const b = binder(bid); if (!b) return null;
  const l = layout(bid), g = ghosts(bid), size = b.pages * pocketsOf(b);
  if (b.want) { const i = b.want.findIndex((w, i) => w[0] === cid && !l.has(i) && !taken.has(i)); return i < 0 ? null : i; }
  // Leave pockets that a traded card came from alone while there is other room.
  for (const skip of [true, false]) for (let i = 0; i < size; i++) if (!l.has(i) && !taken.has(i) && !(skip && g.has(i))) return i;
  return null;
}

export async function add(infos, bid, slot) {
  const taken = new Set(), made = infos.map((x, i) => {
    let s = i === 0 && slot != null ? slot : freePocket(bid, x.cid, taken); if (s != null) taken.add(s);
    return { ...x, id: uid(), at: Date.now(), st: 'in', b: s == null ? '' : bid, s };
  });
  await commit([...made.map(c => [cards, c]), event('add', made.map(c => c.id))]); return made;
}
export async function takeOut(ids, why, more = {}) {
  const at = Date.now();
  await commit([...ids.map(i => [cards, { ...cards.get(i), st: 'out', out: { why, at, ...more } }]), event('out', ids, { why, ...more })]);
}
export async function putBack(ids) {
  const taken = new Map();
  await commit([...ids.map(i => {
    const c = cards.get(i), l = c.b && binder(c.b) ? layout(c.b) : null, t = taken.get(c.b) || new Set(); taken.set(c.b, t);
    let s = c.s; if (l && (s == null || l.has(s) || t.has(s))) s = freePocket(c.b, c.cid, t); if (s != null) t.add(s);
    const { out, ...rest } = c; return [cards, { ...rest, st: 'in', b: l && s != null ? c.b : '', s: l ? s : null }];
  }), event('back', ids)]);
}
export async function trade({ outIds, ins, who, note, bid }) {
  const id = uid(), at = Date.now(), taken = new Set();
  const made = ins.map(x => { const s = freePocket(bid, x.cid, taken); if (s != null) taken.add(s); return { ...x, id: uid(), at, st: 'in', b: s == null ? '' : bid, s, from: { who, trade: id } }; });
  await commit([...outIds.map(i => [cards, { ...cards.get(i), st: 'out', out: { why: 'Traded', at, who, trade: id } }]), ...made.map(c => [cards, c]), [events, { id, kind: 'trade', ids: outIds, got: made.map(c => c.id), who, note, at }]]);
}
// Undoes an entry in the history. The entry stays, marked as undone.
export async function undo(eid) {
  const e = events.get(eid); if (!e || e.undone) return;
  const list = [[events, { ...e, undone: Date.now() }]], used = new Map();
  const back = i => { const c = cards.get(i); if (!c || c.st !== 'out') return; const l = binder(c.b) && layout(c.b), t = used.get(c.b) || new Set(); used.set(c.b, t); const s = l && c.s != null && !l.has(c.s) && !t.has(c.s) ? c.s : null; if (s != null) t.add(s); const { out, ...r } = c; list.push([cards, { ...r, st: 'in', b: s == null ? '' : c.b, s }]); };
  const drop = i => { const c = cards.get(i); if (c) list.push([cards, { ...c, d: 1 }]); };
  if (e.kind === 'add') e.ids.forEach(drop);
  if (e.kind === 'out') e.ids.forEach(back);
  if (e.kind === 'trade') { e.got.forEach(drop); e.ids.forEach(back); }
  if (e.kind === 'back') for (const i of e.ids) { const c = cards.get(i); if (c?.st === 'in') list.push([cards, { ...c, st: 'out', out: { why: 'Removed', at: Date.now() } }]); }
  await commit(list);
}
export const canUndo = e => !e.undone && e.kind !== 'check';
export const edit = (id, ch) => commit([[cards, { ...cards.get(id), ...ch }]]);
// Moves a card to a pocket. A card already there swaps places with it.
export async function move(id, bid, s) {
  const c = cards.get(id), there = bid ? layout(bid).get(s) : null, seated = c.b && layout(c.b).get(c.s)?.id === id;
  const list = [[cards, { ...c, b: bid || '', s: bid ? s : null }]];
  if (there && there.id !== id) list.push([cards, { ...there, b: seated ? c.b : '', s: seated ? c.s : null }]);
  await commit(list);
}
export async function sortBinder(bid, cmp) { const l = [...layout(bid).values()].sort(cmp); await commit(l.map((c, i) => [cards, { ...c, s: i }])); }
export async function saveBinder(b) {
  const it = b.id ? b : { ...b, id: uid(), o: Date.now(), at: Date.now() }, old = binders.get(it.id), list = [[binders, it]];
  // Different pocket pages: keep the cards in the same order without gaps opening past the end.
  if (old && !it.want && it.pages * pocketsOf(it) < old.pages * pocketsOf(old)) {
    const max = it.pages * pocketsOf(it), l = layout(it.id); let free = 0;
    for (const [s, c] of [...l].sort((a, z) => a[0] - z[0])) if (s >= max) { while (l.has(free)) free++; if (free < max) { l.set(free, c); list.push([cards, { ...c, s: free }]); } }
  }
  await commit(list); return it.id;
}
export async function dropBinder(id) { await commit([[binders, { ...binders.get(id), d: 1 }]]); }
export const undropBinder = id => { const { d, ...b } = binders.get(id); return commit([[binders, b]]); };
export async function checked(bid, missing) {
  const at = Date.now(), list = [[binders, { ...binder(bid), chk: at }], event('check', missing, { b: bid })];
  if (missing.length) list.push(...missing.map(i => [cards, { ...cards.get(i), st: 'out', out: { why: 'Missing', at } }]), event('out', missing, { why: 'Missing' }));
  await commit(list);
}
export const hideGhost = id => { const c = cards.get(id); return commit([[cards, { ...c, out: { ...c.out, hide: 1 } }]]); };

export async function savePhoto(data) { const id = 'a_' + uid(); await db.saveMany([[id, { data }]]); return id; }
const photos = new Map();
export const photo = id => { if (!photos.has(id)) photos.set(id, db.get(id).then(d => { if (!d) photos.delete(id); return d?.data || ''; })); return photos.get(id); };

export async function backup() {
  const docs = {}; for (const n of await db.names()) docs[n] = await db.get(n);
  return JSON.stringify({ app: 'cardfolio', at: Date.now(), docs });
}
export async function restore(text) {
  const j = JSON.parse(text); if (j.app !== 'cardfolio' || !j.docs) throw new Error('That is not a Cardfolio backup.');
  const ok = Object.entries(j.docs).filter(([n, d]) => /^[bcha]_[\w-]+$/.test(n) && d && typeof d === 'object'); await db.saveMany(ok); await init(); changed(); return ok.length;
}
