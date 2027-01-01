// Whole binder pages: filling an empty binder, and finding what is different.
const { run, ok, binder, add, pic } = require('./lib.cjs');
const L = ['base1-4', 'swsh3-136', 'base1-58', 'base1-2', 'base1-15', 'base1-7', 'base1-10', 'base1-16', 'base1-1'], M = ['base1-3', 'base1-5', 'base1-6', 'base1-8', 'base1-9', 'base1-11', 'base1-12', 'base1-13', 'base1-14'];
// Draws a page of cards in sleeves where the guide is, held a little crooked.
const show = (p, cids) => p.evaluate(async l => {
  const im = await Promise.all(l.map(async u => { if (!u) return null; const i = new Image(); i.crossOrigin = 'anonymous'; i.src = u; await i.decode(); return i; })); let t = 0;
  window.draw = x => { const v = document.querySelector('.cam video')?.getBoundingClientRect(), g = document.querySelector('.sheetguide')?.getBoundingClientRect(); if (!g?.width) return; t++; const k = Math.max(v.width / 960, v.height / 1280), W = g.width / k * .95 * (window.zoom || 1), H = W * 279 / 201;
    x.save(); x.translate(480 + (g.x + g.width / 2 - v.x - v.width / 2) / k + Math.sin(t / 9) * 7, 640 + (g.y + g.height / 2 - v.y - v.height / 2) / k + Math.cos(t / 7) * 7); x.transform(1, 0, window.skew || 0, 1, 0, 0); x.rotate((window.turn || 0) + .015 + Math.sin(t / 12) * .012); x.fillStyle = '#22242a'; x.fillRect(-W / 2 - 25, -H / 2 - 25, W + 50, H + 50);
    im.forEach((i, n) => { const w = W / 3 * 63 / 67, h = w * 88 / 63, X = (n % 3 - 1) * W / 3 - w / 2, Y = ((n / 3 | 0) - 1) * H / 3 - h / 2; if (i) x.drawImage(i, X, Y, w, h); x.fillStyle = 'rgba(235,235,245,.13)'; x.fillRect(X, Y, w, h); }); const s = x.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2); s.addColorStop(.45, 'rgba(255,255,255,0)'); s.addColorStop(.5, 'rgba(255,255,255,.35)'); s.addColorStop(.55, 'rgba(255,255,255,0)'); x.fillStyle = s; x.fillRect(-W / 2, -H / 2, W, H); x.restore(); };
}, cids.map(c => c && pic(c)));
const state = p => p.$$eval('.sheetguide button', l => l.map(b => b.dataset.st)), settle = (p, want) => p.waitForFunction(w => [...document.querySelectorAll('.sheetguide button')].map(b => b.dataset.st).join() === w, want.join(), { timeout: 30000 }).catch(async () => ok(false, 'pockets read as expected', [want.join(), (await state(p)).join()]));
const inside = (p, id) => p.evaluate(async id => { const i = await import('./inv.js'); return [...i.pockets(id)].sort((a, b) => a[0] - b[0]).map(([s, l]) => s + ':' + l[0].cid + (l.length > 1 ? 'x' + l.length : '')).join(' '); }, id);
const openAt = async (p, id, n = 'B') => { await p.reload(); await p.waitForSelector('body[data-ready]'); await p.click(`[aria-label="Open ${n}"]`); await p.click('.bookbar >> text=Scan into this binder'); await p.click('text=Whole pages at once'); };
const shot = (p, f) => process.argv[2] && p.screenshot({ path: process.argv[2] + '/' + f });
run('pages', async s => {
  const fill = async () => {
    const p = await s.device(), id = await binder(p, 'B'); await openAt(p, id); await show(p, L.map((c, i) => i === 4 ? null : c)); const t = Date.now(); await settle(p, L.map((_, i) => i === 4 ? 'none' : 'new')); console.log('     read in', Date.now() - t, 'ms'); await shot(p, 'p1.png');
    await p.click('.found button >> text=Next page'); await p.waitForTimeout(2500); ok((await state(p)).every(x => x === 'unread'), 'the old page is not read as the next one', await state(p)); await shot(p, 'p1b.png');
    await show(p, M); await settle(p, M.map(() => 'new')); ok(await inside(p, id) === '', 'nothing is saved before agreeing'); await p.click('.found button >> text=Finish'); await p.waitForSelector('text=Cards on these pages'); await shot(p, 'p2.png'); await p.click('text=Add 17'); await p.waitForSelector('dialog.scan', { state: 'detached' });
    const w = [...L, ...M].map((c, i) => i === 4 ? '' : i + ':' + c).filter(Boolean).join(' '), g = await inside(p, id); ok(g === w, 'two pages land in the same pockets', [g, w]);
  };
  const differ = async () => {
    const p = await s.device(), id = await binder(p, 'B'); await add(p, [...L, ...M], id); await p.evaluate(async () => { const i = await import('./inv.js'), k = await import('./catalog.js'); await i.add([{ ...k.info(k.byId.get('base1-44')), v: 'Normal' }]); await i.add([{ cid: '', n: 'Legends', sn: 'Topps', no: '1', img: '', v: 'Normal' }]); });
    // Charizard gone, Furret and pocket 3 swapped, Bulbasaur (a loose card) where Venusaur was.
    const real = [null, L[2], L[1], ...L.slice(3)]; real[4] = 'base1-44'; await openAt(p, id); await show(p, real); await settle(p, ['miss', 'swap', 'swap', 'there', 'swap', 'there', 'there', 'there', 'there']); await shot(p, 'p3.png'); await p.click('.found button >> text=Finish'); await p.waitForSelector('text=What is different'); await shot(p, 'p4.png');
    const t = await p.textContent('dialog.sheet[open]'); ok(/Not in the binder \(2\)/.test(t) && /different pocket \(2\)/.test(t) && /not in the app \(1\)/.test(t), 'missing, moved and new cards are told apart', t); ok(/1 page with cards was not shown/.test(t), 'pages not shown are left alone'); ok(/From loose cards/.test(t), 'a card that was loose is recognized as the same one');
    await p.click('text=/^Add 1, take out 2, move 2$/'); await p.waitForSelector('dialog.scan', { state: 'detached' }); const w = [1, 2, 3, 4, 5, 6, 7, 8].map(i => i + ':' + real[i]).join(' ') + ' ' + M.map((c, i) => 9 + i + ':' + c).join(' '), g = await inside(p, id); ok(g === w, 'the binder matches afterwards', [g, w]);
    const n = await p.evaluate(async () => { const i = await import('./inv.js'); return [i.alive().length, i.gone().map(c => c.out.why).join(), i.loose().length]; }); ok(n.join() === '18,Missing,Missing,1', 'nothing is lost or counted twice', n);
    await openAt(p, id); await show(p, real); await settle(p, ['none', ...Array(8).fill('there')]); await p.click('.found button >> text=Finish'); await p.waitForSelector('text=Everything matches'); ok(true, 'a second look finds nothing to change');
  };
  const wrong = async () => {
    const p = await s.device(), id = await binder(p, 'B'); await add(p, [...L, ...M], id); await p.evaluate(async id => { const i = await import('./inv.js'); await i.add([{ cid: '', n: 'Carddass Onix', sn: 'Bandai', no: '95', img: '', v: 'Normal' }], id, 18); }, id); await openAt(p, id); await show(p, M); await p.click('text=Go to page 2', { timeout: 30000 }); await settle(p, M.map(() => 'there')); ok(true, 'the wrong page is noticed');
    await p.click('.found button >> text=Next page'); await show(p, ['base1-46', ...Array(8).fill(null)]); await p.waitForSelector('.sheetguide [data-st=swap]'); await p.click('.found button >> text=Finish'); await p.waitForSelector('dialog.sheet[open]'); const t = await p.textContent('dialog.sheet[open]'); ok(/Carddass Onix/.test(t), 'a different card over a hand-added one is reported', t); ok(!/base|Charizard/.test(t), 'page 1 is not judged', t);
  };
  const rules = async () => {
    const p = await s.device(); const r = await p.evaluate(async () => {
      const { compare } = await import('./compare.js'), c = x => [{ cid: x, n: x }], o = x => ({ st: 'other', card: { cid: x, n: x } }), T = { st: 'there' }, E = { st: 'empty' }, U = { st: 'unread' }, go = (seen, st) => { const r = compare({ seen: new Map(seen), stacks: new Map(st), k: 2 }); return ['missing', 'unread', 'moved', 'extra'].map(k => r[k].length).join(''); };
      return { through: go([[0, [o('B'), T]], [1, [T, E]]], [[0, c('A')], [1, c('X')], [2, c('B')]]), glare: go([[0, [T, o('B')]], [1, [T, U]]], [[0, c('A')], [2, c('C')], [3, c('B')]]), unseen: go([[0, [T, U]]], [[0, c('A')], [1, c('X')], [2, c('B')]]), swap: go([[0, [o('B'), o('A')]]], [[0, c('A')], [1, c('B')]]), later: go([[0, [T, o('B')]]], [[0, c('A')], [2, c('B')]]) };
    });
    ok(r.through === '1000', 'a card seen through a clear page is not new', r); ok(r.glare === '0100', 'nor moved, when glare hides its own pocket', r); ok(r.unseen === '0100', 'an unreadable card is never called missing', r); ok(r.swap === '0020', 'two swapped cards are moves', r); ok(r.later === '0000', 'a card from a page not shown yet is not new', r);
  };
  // Held too far away and crooked, as real hands do.
  const crooked = async (zoom, turn, skew) => { const p = await s.device(), id = await binder(p, 'B'); await openAt(p, id); await p.evaluate(a => { [window.zoom, window.turn, window.skew] = a; }, [zoom, turn, skew]); await show(p, L); await settle(p, L.map(() => 'new')); const g = (await p.$$eval('.sheetguide button', l => l.map(b => b.dataset.n))).join(); ok(g === 'Charizard,Furret,Pikachu,Blastoise,Venusaur,Hitmonchan,Mewtwo,Zapdos,Alakazam', `read at size ${zoom}, turned ${turn}`, g); };
  const saving = async () => {
    const p = await s.device(), set = await binder(p, 'Set', { want: [['base1-1', 'A', '1', 1], ['base1-2', 'B', '2', 1], ['base1-3', 'C', '3', 1]], pages: 1 }), own = await binder(p, 'Own'), [a, b, c] = await add(p, ['base1-1', 'base1-2', 'base1-3'], own);
    await p.evaluate(async ([set, own, a, c]) => { const i = await import('./inv.js'), k = await import('./catalog.js'), x = n => ({ ...k.info(k.byId.get(n)), v: 'Normal' }); await i.matchBinder(set, { made: [[x('base1-3'), 0], [x('base1-9'), 1]] }); await i.matchBinder(own, { moves: [[[a], 2]], full: false }); }, [set, own, a, c]);
    ok(await inside(p, set) === '2:base1-3', 'a set binder keeps each card in its own pocket', await inside(p, set)); ok(await inside(p, own) === '0:base1-3 1:base1-2 2:base1-1', 'a moved card trades places with the one there', await inside(p, own));
    const t = await p.evaluate(async own => { const i = await import('./inv.js'); return [i.loose().length, !!i.binder(own).chk]; }, own); ok(t.join() === '1,false', 'a card with no room stays as loose, and a part check is not a full one', t);
  };
  await Promise.all([fill(), differ(), wrong(), rules(), saving(), crooked(.8, 0, 0)]); await crooked(.9, -.06, .05);
});
