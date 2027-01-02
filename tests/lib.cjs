// Test helpers: serves the app, runs the real Drive script against a fake Drive, and fakes the camera and card database.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { chromium } = require(process.env.PW || 'playwright');
const APP = path.join(__dirname, '../app'), CACHE = path.join(os.tmpdir(), 'cardfolio-test'); fs.mkdirSync(CACHE, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
function fakeDrive(key) {
  const files = new Map(), props = {}; let n = 0;
  const mkFile = (name, text, folder) => { const f = { id: 'f' + ++n, name, text, folder, trashed: false }; files.set(f.id, f); return api(f); };
  const api = f => ({ getId: () => f.id, getName: () => f.name, isTrashed: () => f.trashed || (f.folder && files.get(f.folder).trashed), setContent: t => { f.text = t; }, getBlob: () => ({ getDataAsString: () => f.text }),
    createFile: (name, text) => mkFile(name, text, f.id), getFiles: () => { const l = [...files.values()].filter(x => x.folder === f.id && !x.trashed); return { hasNext: () => l.length > 0, next: () => api(l.shift()) }; } });
  const by = id => { if (!files.has(id)) throw Error('not found'); return api(files.get(id)); };
  const ctx = vm.createContext({ DriveApp: { createFolder: name => mkFile(name), getFolderById: by, getFileById: by }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { getUuid: () => 'e' + Math.random() }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: s => ({ setMimeType: () => s }) } });
  vm.runInContext(fs.readFileSync(path.join(APP, 'Code.gs.txt'), 'utf8').replace('__KEY__', key), ctx);
  return { files, post: body => ctx.doPost({ postData: { contents: body } }) };
}
const pics = {};
async function picture(url) { // real card pictures, kept between runs
  const f = path.join(CACHE, url.replace(/\W+/g, '_')); if (!fs.existsSync(f)) { const r = await (pics[url] ||= fetch(url).then(async r => r.ok ? Buffer.from(await r.arrayBuffer()) : null)); if (!r) return null; fs.writeFileSync(f, r); } return fs.readFileSync(f);
}
// The pretend camera: a card held over a striped table, drifting and tilting like a hand would.
const camera = () => {
  let img = null; const c = document.createElement('canvas'); c.width = 960; c.height = 1280; const x = c.getContext('2d'); let t = 0;
  window.hold = async u => { if (!u) return img = null; const i = new Image(); i.crossOrigin = 'anonymous'; i.src = u; await i.decode(); img = i; };
  setInterval(() => { t++; x.fillStyle = '#6b5844'; x.fillRect(0, 0, 960, 1280); x.fillStyle = '#5a4937'; for (let i = 0; i < 1280; i += 70) x.fillRect(0, i, 960, 26); if (window.draw) return window.draw(x); if (!img) return; const f = window.camFit || { x: 480, y: 678, w: 600 };
    x.save(); x.translate(f.x + Math.sin(t / 9) * 9, f.y + Math.cos(t / 7) * 8); x.rotate(.035 + Math.sin(t / 11) * .02); x.drawImage(img, -f.w / 2, -f.w * 88 / 126, f.w, f.w * 88 / 63); const g = x.createLinearGradient(-200, -300, 200, 200); g.addColorStop(.42, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.4)'); g.addColorStop(.58, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-f.w / 2, -f.w * 88 / 126, f.w, f.w * 88 / 63); x.fillStyle = 'rgba(30,20,60,.18)'; x.fillRect(-f.w / 2, -f.w * 88 / 126, f.w, f.w * 88 / 63); if (window.haze) { x.fillStyle = `rgba(235,235,240,${window.haze})`; x.fillRect(-f.w / 2, -f.w * 88 / 126, f.w, f.w * 88 / 63); } x.restore(); }, 40);
  navigator.mediaDevices.getUserMedia = async () => { if (window.noCam) throw new DOMException('no', window.noCam); return c.captureStream(25); };
};
async function start() {
  const srv = { drive: null, posts: 0, errors: [] };
  const s = http.createServer((q, r) => {
    if (q.url === '/exec') { let b = ''; q.on('data', d => b += d); q.on('end', () => { srv.posts++; r.setHeader('Access-Control-Allow-Origin', '*'); r.end(srv.drive.post(b)); }); return; }
    const f = path.join(APP, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
  });
  await new Promise(k => s.listen(0, '127.0.0.1', k)); srv.url = `http://localhost:${s.address().port}`; srv.close = () => { s.closeAllConnections(); return new Promise(k => s.close(k)); };
  const browser = srv.browser = await chromium.launch({ channel: 'chrome' });
  srv.device = async (o = {}) => {
    const c = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(10000);
    await c.route(/^https:\/\/(assets\.tcgdex\.net|images\.pokemontcg\.io|images\.scrydex\.com|wsrv\.nl)\//, async r => { const b = await picture(r.request().url()); b ? r.fulfill({ body: b, contentType: /webp($|&)/.test(r.request().url()) ? 'image/webp' : 'image/png', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }); });
    await c.route('https://raw.githubusercontent.com/**', r => srv.book ? r.fulfill({ json: srv.book, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }));
    await c.route('https://api.tcgdex.net/**', r => r.fulfill({ json: /\/sets$/.test(r.request().url()) ? srv.sets || [] : /\/sets\/A9/.test(r.request().url()) ? { id: 'A9', serie: { id: 'tcgp' }, cards: [] } : /\/sets\//.test(r.request().url()) ? srv.set : { variants: { normal: true, reverse: true }, rarity: 'Rare', pricing: { tcgplayer: { normal: { marketPrice: 2.5 }, 'reverse-holofoil': { marketPrice: 4 } } } }, headers: { 'access-control-allow-origin': '*' } }));
    await c.addInitScript(camera); p.on('pageerror', e => srv.errors.push(String(e.stack || e))); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && srv.errors.push(m.text())); await open(p, srv.url); return p;
  };
  srv.end = async () => { await browser.close(); await srv.close(); };
  return srv;
}
const open = async (p, url) => { await p.goto(url + '/'); await p.waitForSelector('body[data-ready]'); };
const binder = async (p, name = 'Main', o = {}) => p.evaluate(async ([n, o]) => (await import('./inv.js')).saveBinder({ n, col: '#2f6fd0', col2: '#ffffff', pat: 'Rays', font: 'Nunito', grid: [3, 3], pages: 4, pg: '#23262e', cv: { items: [] }, ...o }), [name, o]);
const add = (p, cids, bid) => p.evaluate(async ([c, b]) => { const i = await import('./inv.js'), k = await import('./catalog.js'); await k.ready(); return (await i.add(c.map(x => ({ ...k.info(k.byId.get(x)), v: 'Normal' })), b)).map(x => x.id); }, [cids, bid]);
const pic = cid => { const [s, no] = [cid.slice(0, cid.lastIndexOf('-')), cid.slice(cid.lastIndexOf('-') + 1)]; const j = pic.j ||= JSON.parse(fs.readFileSync(APP + '/data/cards.json', 'utf8')); return `https://assets.tcgdex.net/en/${j.sets.find(x => x[0] === s)[2]}/${s}/${no}/low.webp`; };
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' :: ' + JSON.stringify(x))); if (!c) fails++; };
const run = async (name, fn) => { const s = await start(); try { await fn(s); } catch (e) { ok(false, name + ' crashed: ' + e.stack.slice(0, 900)); } ok(!s.errors.length, 'no page errors', s.errors.slice(0, 4)); await s.end(); console.log(name + (fails ? ': FAILED' : ': passed')); process.exit(fails ? 1 : 0); };
module.exports = { run, ok, open, binder, add, pic, fakeDrive, picture };
