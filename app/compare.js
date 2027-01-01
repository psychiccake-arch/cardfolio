// Turns what the camera saw on real binder pages into a list of differences. Changes nothing itself.
//   seen: Map page -> [{ st: 'there' | 'other' | 'empty' | 'unread', card }]   card: what was seen, for 'other'
//   stacks: Map pocket -> cards the app has there     k: pockets on a page
export const looked = l => !!l?.some(c => c && c.st !== 'unread');
export function compare({ seen, stacks, k, move = true }) {
  const missing = [], unread = [], moved = [], extra = [], blank = [], waiting = [], home = new Map(); let there = 0;
  for (const [s, l] of stacks) { const c = l[0].cid; if (c) home.set(c, [...(home.get(c) || []), s]); }
  const at = s => { const l = seen.get(Math.floor(s / k)); return looked(l) ? l[s % k] || { st: 'unread' } : null; };
  for (const [s, l] of stacks) { const x = at(s); if (!x) continue; if (x.st === 'there') there += l.length; else waiting.push({ s, l, x }); }
  for (const [p, cells] of [...seen].sort((a, b) => a[0] - b[0])) { if (!looked(cells)) continue; cells.forEach((x, i) => {
    const s = p * k + i; if (x?.st === 'unread' && !stacks.has(s) && x.busy) blank.push({ s, maybe: x.maybe || [] }); if (x?.st !== 'other') return;
    // Clear pages: an empty pocket shows the card from the sheet behind it.
    const homes = home.get(x.card.cid) || [], through = homes.some(h => h === s + k || h === s + 2 * k), w = waiting.findIndex(w => w.l[0].cid === x.card.cid && !(through && w.x.st === 'unread'));
    if (w >= 0) { const [m] = waiting.splice(w, 1); there += m.l.length; if (move) moved.push({ s, from: m.s, l: m.l }); return; }
    if (through || homes.some(h => !at(h))) return;
    extra.push({ s, card: x.card, near: x.near || [] });
  }); }
  for (const w of waiting) (w.x.st === 'unread' ? unread : missing).push({ s: w.s, l: w.l, instead: w.x.card, maybe: w.x.maybe });
  return { there, missing, unread, moved, extra, blank };
}
