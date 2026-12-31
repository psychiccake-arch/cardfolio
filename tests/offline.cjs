const { ok, run, binder, add, open } = require('./lib.cjs');
run('offline', async s => {
  const c = await s.browser.newContext({ viewport: { width: 412, height: 860 } }), p = await c.newPage(); await p.goto(s.url + '/?sw'); await p.waitForSelector('body[data-ready]'); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('body[data-ready]');
  const missing = await p.evaluate(async () => { const all = [...performance.getEntriesByType('resource')].map(r => r.name).filter(n => n.startsWith(location.origin) && !n.endsWith('/sw.js')); const out = []; for (const n of all) if (!await caches.match(n, { ignoreSearch: true })) out.push(n); return out; }); ok(!missing.length, 'every file is kept for offline', missing);
  await s.close(); await p.goto(s.url + '/?sw'); await p.waitForSelector('body[data-ready]'); const b = await binder(p); await add(p, ['base1-4'], b); await p.waitForSelector('.shelf article >> nth=1'); ok(true, 'opens, searches and saves with no internet');
  ok(await p.evaluate(async () => { const m = await import('./camera.js'); await m.boot(); return true; }), 'the scanner can start with no internet');
  s.close = async () => {};
});
