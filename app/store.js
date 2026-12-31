// On-device storage (IndexedDB). Everything is saved here first; Drive is second.
// Docs: b_all = binders, c_0..c_f = cards (by first letter of their id), h_YYYY-MM = history, a_* = pictures.
import { merge } from './merge.js';
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('cardfolio', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'name' }).createIndex('dirty', 'dirty'); r.result.createObjectStore('kv'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode); let out;
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('storage'));
    fn(t.objectStore(store), v => out = v);
  });
}
export const bus = new EventTarget();
const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
export const get = name => tx('docs', 'readonly', (s, ret) => { s.get(name).onsuccess = e => ret(e.target.result?.data); });
export const loadAll = () => tx('docs', 'readonly', (s, ret) => { s.getAll(IDBKeyRange.bound('b_', 'h_\uffff')).onsuccess = e => ret(e.target.result); });
export const names = () => tx('docs', 'readonly', (s, ret) => { s.getAllKeys().onsuccess = e => ret(e.target.result); });
export const kvGet = k => tx('kv', 'readonly', (s, ret) => { s.get(k).onsuccess = e => ret(e.target.result); });
export const kvSet = (k, v) => tx('kv', 'readwrite', s => { s.put(v, k); });
export async function saveMany(docs) {
  await tx('docs', 'readwrite', s => {
    for (const [name, data] of docs) s.get(name).onsuccess = e => { const r = e.target.result; s.put({ name, data: merge(name, r?.data, data), rev: r?.rev || 0, ver: (r?.ver || 0) + 1, dirty: 1 }); };
  });
  emit('local');
}
export async function dirty() {
  // Names sort pictures first, so a cover never reaches another device before its photo.
  const rows = await tx('docs', 'readonly', (s, ret) => { s.index('dirty').getAll(1, 40).onsuccess = e => ret(e.target.result); });
  const out = []; let size = 0;
  for (const r of rows) { const n = JSON.stringify(r.data).length; if (out.length && (size + n > 3e6 || out.length >= 10)) break; out.push(r); size += n; }
  return { batch: out, more: rows.length > out.length };
}
export const pushed = (name, rev, ver) => tx('docs', 'readwrite', s => { s.get(name).onsuccess = e => { const r = e.target.result; r.rev = rev; if (r.ver === ver) r.dirty = 0; s.put(r); }; });
export async function applyRemote(name, data, rev) {
  await tx('docs', 'readwrite', s => { s.get(name).onsuccess = e => { const r = e.target.result; s.put({ name, data: merge(name, r?.data, data), rev, ver: (r?.ver || 0) + 1, dirty: r?.dirty || 0 }); }; });
  emit('remote', { name, data });
}
// The Drive folder was replaced: forget what was sent and offer everything again.
export const resetRevs = () => tx('docs', 'readwrite', s => { s.openCursor().onsuccess = e => { const c = e.target.result; if (c) { c.update({ ...c.value, rev: 0, dirty: 1 }); c.continue(); } }; });
