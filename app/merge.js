// Conflict-free merging. Every item carries its own edit time `u`, so two devices
// can both change things while apart and nothing is lost.
let last = 0;
export const now = (after = 0) => (last = Math.max(Date.now(), last + 1, after + 1));
export const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
const newer = (a, b) => !a ? b : !b ? a : a.u !== b.u ? (a.u > b.u ? a : b) : JSON.stringify(a) >= JSON.stringify(b) ? a : b;
export function merge(name, a, b) {
  if (!a) return b;
  if (!b || name[0] === 'a') return a; // pictures never change
  const items = { ...a.items };
  for (const id in b.items) items[id] = newer(items[id], b.items[id]);
  return { items };
}
