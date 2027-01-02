// The collection. Every physical card is one record that never disappears: taking a card
// out marks why and when, and remembers its pocket, so it can always be put back.
//   card: { id, cid, n name, sn set name, no number, img, v version, q condition, note, ph photo id,
//           b binder, s pocket, at added, st 'in'|'out', out: { why, at, who, trade } , u }
import * as db from './store.js';
import { now, uid } from './merge.js';
import { price } from './catalog.js';
export const cards = new Map(), binders = new Map(), events = new Map();
export const bus = new EventTarget();
// Worked-out pocket lists are kept until something changes.
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const changed = () => { memo.clear(); bus.dispatchEvent(new Event('change')); }; db.bus.addEventListener('prices', () => memo.clear());
const put = (map, it) => { const o = map.get(it.id); if (!o || o.u <= it.u) map.set(it.id, it); };
const mapOf = name => name[0] === 'b' ? binders : name[0] === 'c' ? cards : name[0] === 'h' ? events : null;
const take = (name, data) => { const m = mapOf(name); if (m) for (const it of Object.values(data.items || {})) put(m, it); };
export async function init() { for (const r of await db.loadAll()) take(r.name, r.data); memo.clear(); }
db.bus.addEventListener('remote', e => { take(e.detail.name, e.detail.data); changed(); });
// Another tab on this device saved something.
const tell = new BroadcastChannel('cardfolio'); tell.onmessage = async () => { await init(); changed(); };

const docOf = (map, it) => map === cards ? 'c_' + it.id[0] : map === binders ? 'b_all' : 'h_' + new Date(it.at).toISOString().slice(0, 7);
// Saves [map, item] pairs together: all of them or none.
async function commit(list) {
  const docs = new Map(), done = [];
  for (const [map, it] of list) { const x = { ...it, u: now(it.u || 0) }, n = docOf(map, x); if (!docs.has(n)) docs.set(n, { items: {} }); docs.get(n).items[x.id] = x; done.push([map, x]); }
  await db.saveMany([...docs]); for (const [m, x] of done) m.set(x.id, x); memo.clear();
  tell.postMessage(1); changed();
}
const event = (kind, ids, more = {}) => [events, { id: uid(), kind, ids, at: Date.now(), ...more }];

export const alive = () => [...cards.values()].filter(c => !c.d && c.st === 'in');
export const gone = () => [...cards.values()].filter(c => !c.d && c.st === 'out').sort((a, b) => b.out.at - a.out.at);
export const owned = cid => alive().filter(c => c.cid === cid);
// The shelf also holds Pokédexes (dex: 1). Those have no pockets, so nothing can be put or moved into them.
export const shelfList = () => [...binders.values()].filter(b => !b.d).sort((a, b) => a.o - b.o);
export const binderList = () => shelfList().filter(b => !b.dex);
// The binders a Pokédex takes cards from (from: ids, '' for loose cards). None, or none that still exist, means all cards.
export const dexFrom = bid => (binder(bid)?.from || []).filter(i => !i || binder(i));
export const dexPool = bid => once('o' + bid, () => { const f = dexFrom(bid); return f.length ? f.flatMap(i => i ? inBinder(i) : loose()) : alive(); });
// Pokédex number -> the card chosen for it. Two devices can choose different cards: the latest choice shows.
export const dexCards = bid => once('d' + bid, () => { const m = new Map(); for (const c of [...dexPool(bid)].sort((a, b) => a.u - b.u || (a.id < b.id ? -1 : 1))) for (const i of c.dx?.[bid] || []) m.set(i, c); return m; });
// Chooses cards: [[number, card id or null], ...]. Returns how to undo it.
export async function setDex(bid, picks) {
  const ch = new Map(), was = new Map(), at = id => ch.get(id) || cards.get(id), set = (c, l) => { if (!was.has(c.id)) was.set(c.id, c.dx?.[bid] || []); ch.set(c.id, { ...c, dx: { ...c.dx, [bid]: l } }); }, holds = new Map();
  for (const c of cards.values()) for (const i of c.dx?.[bid] || []) holds.set(i, [...(holds.get(i) || []), c.id]);
  for (const [i, id] of picks) { for (const o of holds.get(i) || []) if (o !== id) set(at(o), at(o).dx[bid].filter(x => x !== i)); if (id && !at(id).dx?.[bid]?.includes(i)) set(at(id), [...(at(id).dx?.[bid] || []), i]); }
  const save = l => l.length && commit(l.map(c => [cards, c])); await save([...ch.values()]);
  return () => save([...was].map(([id, l]) => { const c = cards.get(id); return { ...c, dx: { ...c.dx, [bid]: l } }; }));
}
export const binder = id => { const b = binders.get(id); return b && !b.d ? b : null; };
export const history = () => [...events.values()].filter(e => !e.d).sort((a, b) => b.at - a.at);

export const BY = { 'Name': (a, b) => a.n.localeCompare(b.n), 'Set and number': (a, b) => (a.sn || '').localeCompare(b.sn || '') || (parseInt(a.no) || 0) - (parseInt(b.no) || 0), 'Value, highest first': (a, b) => (price(b) || 0) - (price(a) || 0), 'Oldest first': (a, b) => a.at - b.at };
// Doubles are copies of one card. They can share a pocket.
export const sameKey = c => c.cid && c.cid + (c.lang && !c.cid.includes('~') ? '|' + c.lang : '') || `${c.n}|${c.sn}|${c.no}`.toLowerCase();
const twinKey = c => sameKey(c) + '|' + (c.v || '');
// Pocket -> the cards really in it, top card first. If two devices put different cards in one pocket
// while apart, the first keeps it and the other waits in the loose pile.
export const pockets = bid => once('p' + bid, () => {
  const m = new Map(), b = binder(bid), max = b ? b.pages * pocketsOf(b) : 0;
  for (const c of alive().filter(c => c.b === bid && c.s != null).sort((a, z) => a.u - z.u || (a.id < z.id ? -1 : 1))) { if (c.s >= max) continue; const l = m.get(c.s); if (!l) m.set(c.s, [c]); else if (sameKey(l[0]) === sameKey(c)) l.push(c); }
  for (const l of m.values()) l.sort((a, z) => a.at - z.at || (a.id < z.id ? -1 : 1)); return m;
});
// Pocket -> cards as shown. A sorted binder is only a view: the real pockets stay saved underneath,
// so switching back to your own order puts everything where it was.
export const stacks = bid => once('s' + bid, () => {
  const b = binder(bid), m = pockets(bid); if (!b?.order || b.want || !BY[b.order]) return m;
  return new Map([...m.values()].sort((x, y) => BY[b.order](x[0], y[0]) || BY.Name(x[0], y[0]) || BY['Set and number'](x[0], y[0]) || x[0].at - y[0].at).map((l, i) => [i, l]));
});
export const layout = bid => new Map([...stacks(bid)].map(([s, l]) => [s, l[0]]));
export const inBinder = bid => [...pockets(bid).values()].flat();
const spots = bid => once('w' + bid, () => { const m = new Map(); for (const [s, l] of stacks(bid)) for (const c of l) m.set(c.id, s); return m; });
export function loose() {
  const seated = new Set(); for (const b of binderList()) for (const c of inBinder(b.id)) seated.add(c.id);
  return alive().filter(c => !seated.has(c.id)).sort((a, b) => b.at - a.at);
}
export function ghosts(bid) { const m = new Map(); if (binder(bid)?.order) return m; for (const c of gone()) if (c.b === bid && c.s != null && !m.has(c.s) && !c.out.hide) m.set(c.s, c); return m; }
export const pocketsOf = b => b.grid[0] * b.grid[1];
export const where = c => { const b = binder(c.b), s = b && spots(b.id).get(c.id); return s != null ? `${b.n}, page ${Math.floor(s / pocketsOf(b)) + 1}, pocket ${s % pocketsOf(b) + 1}` : 'Loose cards'; };
// Hands out pockets for one or more cards going into a binder, remembering the ones it gave.
export function seater(bid) {
  const b = binder(bid), gave = new Map(); if (!b) return () => null;
  const l = pockets(bid), g = new Map(gone().filter(c => c.b === bid && c.s != null && !c.out.hide).map(c => [c.s, c])), size = b.pages * pocketsOf(b), stack = b.want || b.stack !== false;
  const free = s => !l.has(s) && !gave.has(s), fits = (s, c) => s < size && (free(s) || stack && sameKey((l.get(s) || [gave.get(s)])[0]) === sameKey(c));
  return (c, prefer) => {
    const take = s => { if (!gave.has(s)) gave.set(s, c); return s; }; if (prefer != null && fits(prefer, c)) return take(prefer);
    if (b.want) { const i = b.want.findIndex(w => w[0] === c.cid); return i < 0 || !fits(i, c) ? null : take(i); }
    if (stack) { for (const [s, x] of l) if (x.some(y => twinKey(y) === twinKey(c))) return s; for (const [s, x] of gave) if (twinKey(x) === twinKey(c)) return s; }
    // Leave pockets that a traded card came from alone while there is other room.
    for (const skip of [true, false]) for (let i = 0; i < size; i++) if (free(i) && !(skip && g.has(i))) return take(i);
    return null;
  };
}

export async function add(infos, bid, slot) {
  const seat = seater(bid), made = infos.map((x, i) => { const s = seat(x, i === 0 ? slot : null); return { ...x, id: uid(), at: Date.now(), st: 'in', b: s == null ? '' : bid, s }; });
  await commit([...made.map(c => [cards, c]), event('add', made.map(c => c.id))]); return made;
}
export async function takeOut(ids, why, more = {}) {
  const at = Date.now();
  await commit([...ids.map(i => [cards, { ...cards.get(i), st: 'out', out: { why, at, ...more } }]), event('out', ids, { why, ...more })]);
}
export async function putBack(ids) {
  const seats = new Map();
  await commit([...ids.map(i => {
    const { out, ...c } = cards.get(i); if (!seats.has(c.b)) seats.set(c.b, seater(c.b)); const s = seats.get(c.b)(c, c.s); return [cards, { ...c, st: 'in', b: s == null ? '' : c.b, s }];
  }), event('back', ids)]);
}
export async function trade({ outIds, ins, who, note, bid }) {
  const id = uid(), at = Date.now(), seat = seater(bid);
  const made = ins.map(x => { const s = seat(x); return { ...x, id: uid(), at, st: 'in', b: s == null ? '' : bid, s, from: { who, trade: id } }; });
  await commit([...outIds.map(i => [cards, { ...cards.get(i), st: 'out', out: { why: 'Traded', at, who, trade: id } }]), ...made.map(c => [cards, c]), [events, { id, kind: 'trade', ids: outIds, got: made.map(c => c.id), who, note, at }]]);
}
// Deletes cards for good, as if they were never added: no faint picture in the pocket, and gone from the history.
// The record stays behind marked d, so other devices delete it too. Returns how to undo it.
export async function erase(ids) {
  const gone_ = new Set(ids), was = ids.map(i => [cards, cards.get(i)]), list = was.map(([m, c]) => [m, { ...c, d: 1 }]), keep = l => l?.filter(i => !gone_.has(i));
  for (const e of events.values()) { if (e.d || ![...(e.ids || []), ...(e.got || [])].some(i => gone_.has(i))) continue; const x = { ...e, ids: keep(e.ids), ...(e.got ? { got: keep(e.got) } : {}) }; was.push([events, e]); list.push([events, x.ids.length || x.got?.length || x.kind === 'check' ? x : { ...x, d: 1 }]); }
  await commit(list); return () => commit(was.map(([m, x]) => [m, { ...x }]));
}
// Undoes an entry in the history. The entry stays, marked as undone.
export async function undo(eid) {
  const e = events.get(eid); if (!e || e.undone) return;
  const list = [[events, { ...e, undone: Date.now() }]], used = new Map();
  const back = i => { const c = cards.get(i); if (!c || c.st !== 'out') return; if (!used.has(c.b)) used.set(c.b, seater(c.b)); const s = used.get(c.b)(c, c.s); const { out, ...r } = c; list.push([cards, { ...r, st: 'in', b: s == null ? '' : c.b, s }]); };
  const drop = i => { const c = cards.get(i); if (c) list.push([cards, { ...c, d: 1 }]); };
  if (e.kind === 'add') e.ids.forEach(drop);
  if (e.kind === 'out') e.ids.forEach(back);
  if (e.kind === 'trade') { e.got.forEach(drop); e.ids.forEach(back); }
  if (e.kind === 'back') for (const i of e.ids) { const c = cards.get(i); if (c?.st === 'in') list.push([cards, { ...c, st: 'out', out: { why: 'Removed', at: Date.now() } }]); }
  await commit(list);
}
export const canUndo = e => !e.undone && e.kind !== 'check';
export const edit = (id, ch) => commit([[cards, { ...cards.get(id), ...ch }]]);
// Moves cards (one, or a whole stack) to a pocket. What is there swaps places with them.
// Says false if it can't: part of a stack can't swap with a different card.
export async function move(ids, bid, s) {
  ids = [ids].flat(); const first = cards.get(ids[0]), list = ids.map(i => [cards, { ...cards.get(i), b: bid || '', s: bid ? s : null }]);
  const there = (bid && pockets(bid).get(s) || []).filter(c => !ids.includes(c.id));
  if (there.length && sameKey(there[0]) !== sameKey(first)) {
    const from = first.b && pockets(first.b).get(first.s), seated = from?.some(c => c.id === first.id); if (seated && from.some(c => !ids.includes(c.id))) return false;
    list.push(...there.map(c => [cards, { ...c, b: seated ? first.b : '', s: seated ? first.s : null }]));
  }
  await commit(list); return true;
}
// Puts cards into the next good pockets. Returns the ones that found no room.
export async function moveIn(ids, bid) {
  const seat = seater(bid), here = new Set(inBinder(bid).map(c => c.id)), stuck = [], list = [];
  for (const i of ids) { if (here.has(i)) continue; const c = cards.get(i), s = seat(c); s == null ? stuck.push(i) : list.push([cards, { ...c, b: bid, s }]); }
  if (list.length) await commit(list); return stuck;
}
// Doubles sitting in separate pockets: [[first, others...], ...]
export function apart(bid) { const m = new Map(); for (const [s, l] of [...pockets(bid)].sort((a, b) => a[0] - b[0])) { const k = twinKey(l[0]); m.set(k, [...(m.get(k) || []), [s, l]]); } return [...m.values()].filter(x => x.length > 1); }
// Brings doubles into one pocket, or spreads them out again. Returns how to undo it.
export async function gather(bid, on) {
  const list = [], b = binder(bid);
  if (on) for (const [[s], ...rest] of apart(bid)) for (const [, l] of rest) for (const c of l) list.push([cards, { ...c, s }]);
  const was = inBinder(bid).map(c => [c.id, c.s]); await commit([[binders, { ...b, stack: on }], ...list]);
  if (!on) { const seat = seater(bid), l = []; for (const x of [...pockets(bid).values()]) for (const c of x.slice(1)) { const s = seat(c); if (s != null) l.push([cards, { ...c, s }]); } if (l.length) await commit(l); }
  return () => commit([[binders, { ...binder(bid), stack: !on }], ...was.filter(([i, s]) => cards.get(i)?.st === 'in' && cards.get(i).b === bid && cards.get(i).s !== s).map(([i, s]) => [cards, { ...cards.get(i), s }])]);
}
export async function saveBinder(b) {
  const it = b.id ? b : { ...b, id: uid(), o: Date.now(), at: Date.now() }, old = binders.get(it.id), list = [[binders, it]];
  // Different pocket pages: keep the cards in the same order without gaps opening past the end.
  if (old && !it.want && it.pages * pocketsOf(it) < old.pages * pocketsOf(old)) {
    const max = it.pages * pocketsOf(it), l = new Map(pockets(it.id)); let free = 0;
    for (const [s, x] of [...l].sort((a, z) => a[0] - z[0])) if (s >= max) { while (l.has(free)) free++; if (free < max) { l.set(free, x); for (const c of x) list.push([cards, { ...c, s: free }]); } }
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
// Makes a binder match the real one, all in one save. moves and have: [ids, pocket]; made: [info, pocket].
export async function matchBinder(bid, { out = [], moves = [], have = [], made = [], full = true }) {
  const at = Date.now(), b = binder(bid), ch = new Map(), now_ = id => ch.get(id) || cards.get(id), set = (id, x) => ch.set(id, { ...now_(id), ...x }), log = [], size = b.pages * pocketsOf(b), stack = b.want || b.stack !== false;
  for (const i of out) set(i, { st: 'out', out: { why: 'Missing', at } });
  const on = s => [...new Set([...inBinder(bid).map(c => c.id), ...ch.keys()])].map(now_).filter(c => c.st === 'in' && c.b === bid && c.s === s);
  const from = new Map(moves.map(([ids]) => [ids[0], cards.get(ids[0]).s]));
  // Lift every moving card first, so cards that traded places don't bump each other.
  for (const [ids] of moves) for (const i of ids) set(i, { s: null });
  for (const [ids, s] of moves) { for (const c of on(s)) if (sameKey(c) !== sameKey(now_(ids[0]))) set(c.id, { s: null, was: from.get(ids[0]) }); for (const i of ids) set(i, { s }); }
  const taken = new Map(); for (let s = 0; s < size; s++) { const l = on(s); if (l.length) taken.set(s, l[0]); }
  const ghost = new Set(gone().filter(c => c.b === bid && c.s != null && !c.out.hide).map(c => c.s)), fits = (s, c) => s != null && s < size && (!taken.has(s) || stack && sameKey(taken.get(s)) === sameKey(c));
  const seat = (c, prefer) => { let s = null; if (b.want) { const i = b.want.findIndex(w => w[0] === c.cid); s = i >= 0 && fits(i, c) ? i : null; } else if (fits(prefer, c)) s = prefer; else for (const skip of [true, false]) for (let i = 0; s == null && i < size; i++) if (!taken.has(i) && !(skip && ghost.has(i))) s = i; if (s != null && !taken.has(s)) taken.set(s, c); return s; };
  // A card that was bumped takes the place the moved one left.
  for (const [i, c] of [...ch]) if (c.was != null) { const { was, ...x } = c, s = seat(x, was); ch.set(i, { ...x, b: s == null ? '' : bid, s }); }
  const back = []; for (const [i, s0] of have) { const { out: o, ...c } = now_(i), s = seat(c, b.order ? null : s0); if (c.st === 'out') back.push(i); ch.set(i, { ...c, st: 'in', b: s == null ? '' : bid, s }); }
  const add = made.map(([x, s0]) => { const s = seat(x, b.order ? null : s0); return { ...x, id: uid(), at, st: 'in', b: s == null ? '' : bid, s }; });
  if (out.length) log.push(event('out', out, { why: 'Missing' })); if (back.length) log.push(event('back', back)); if (add.length) log.push(event('add', add.map(c => c.id)));
  if (full) log.push([binders, { ...b, chk: at }], event('check', out, { b: bid }));
  await commit([...[...ch.values()].map(c => [cards, c]), ...add.map(c => [cards, c]), ...log]); return add;
}
// Every copy of a hand-added card learns together, and from then on they share an id.
export async function teachOwn(id, fp) {
  const c = cards.get(id), k = sameKey(c), cid = c.cid || 'my-' + uid(), all = [...new Set([...(c.fp || '').split(','), fp].filter(Boolean))].slice(-3).join();
  await commit([...cards.values()].filter(x => !x.d && sameKey(x) === k).map(x => [cards, { ...x, cid, fp: all }])); return cid;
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
