// Bump VERSION whenever any app file changes, and DATA whenever app/data changes, so devices pick up the update.
const VERSION = 'cardfolio-15', DATA = 'cfdata-6', PICS = 'cfpics';
const FILES = ['./', 'style.css', 'main.js', 'ui.js', 'store.js', 'net.js', 'inv.js', 'merge.js', 'sync.js', 'catalog.js', 'match.js', 'scanworker.js', 'camera.js', 'grade.js', 'grader.js', 'compare.js', 'grid.js', 'pagereader.js', 'tongue.js', 'pages.js', 'label.js', 'own.js', 'covers.js', 'studio.js', 'book.js', 'sheets.js', 'scan.js', 'dex.js', 'dexnames.js', 'Code.gs.txt', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png', ...['nunito-400', 'nunito-700', 'caveat-500', 'patrick-hand-400', 'lora-400', 'pacifico-400'].map(f => `fonts/${f}.woff2`)];
const BIG = ['data/cards.json', 'data/proj.bin', 'data/codes.bin', 'data/ja.json', 'data/ja.bin', 'data/zh.json', 'data/zh.bin'];
const fresh = l => l.map(f => new Request(f, { cache: 'reload' }));
self.addEventListener('install', e => e.waitUntil(Promise.all([caches.open(VERSION).then(c => c.addAll(fresh(FILES))), caches.has(DATA).then(async h => { const c = await caches.open(DATA); if (!h || (await c.keys()).length < BIG.length) await c.addAll(fresh(BIG)); })])));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(cardfolio-|cfdata-)/.test(n) && n !== VERSION && n !== DATA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET') return;
  // The label reader is big, so it is only fetched when a graded card is first seen, and then kept.
  if (u.startsWith(self.registration.scope + 'ocr/')) return e.respondWith((async () => { const c = await caches.open('cfocr-1'), h = await c.match(u); if (h) return h; const r = await fetch(e.request); if (r.ok) c.put(u, r.clone()).catch(() => {}); return r; })());
  if (u.startsWith(self.registration.scope)) return e.respondWith((async () => await (await caches.open(VERSION)).match(e.request, { ignoreSearch: true }) || await (await caches.open(DATA)).match(e.request, { ignoreSearch: true }) || fetch(e.request))());
  // Card pictures are kept once seen, so binders still show offline.
  if (/^https:\/\/(assets\.tcgdex\.net\/.*\/low\.webp|images\.pokemontcg\.io\/(?!.*_hires).*\.png|images\.scrydex\.com\/.*\/small|wsrv\.nl\/\?url=raw\.githubusercontent\.com\/PokeAPI\/.*)$/.test(u)) e.respondWith((async () => { const c = await caches.open(PICS), h = await c.match(u); if (h) return h; const r = await fetch(e.request); if (r.ok) c.put(u, r.clone()).catch(() => {}); return r; })());
});
