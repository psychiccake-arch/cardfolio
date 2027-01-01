// The cover studio: draw on a binder cover and add words, stickers, photos and card art.
import { el, btn, icon, sheet, toast, swatches } from './ui.js';
import { paintCover, drawStroke, box, STICKERS, FONTS, PENS, CW, CH, PATTERNS, coverCanvas } from './covers.js';
import { savePhoto } from './inv.js';
export const COLORS = ['#1f2a44', '#2f6fd0', '#1f9e8f', '#3c9a4b', '#f2b84b', '#ef7d32', '#d8443c', '#d9609b', '#7d55c7', '#7a4a2b', '#ffffff', '#15181f'];
const copy = o => structuredClone(o);

// Shrinks a picture from the camera roll before it is kept.
export async function shrink(file, max = 900) {
  const u = URL.createObjectURL(file), i = new Image(); i.src = u; try { await i.decode(); } catch { URL.revokeObjectURL(u); throw new Error("That file isn't a picture this device can open."); }
  const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
  c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return { data: c.toDataURL('image/jpeg', .84), r: c.height / c.width };
}
export const askPhoto = () => new Promise(ok => { const i = el('input', { type: 'file', accept: 'image/*', hidden: true }); i.onchange = () => { i.remove(); ok(i.files[0] || null); }; i.oncancel = () => { i.remove(); ok(null); }; document.body.append(i); i.click(); });

export function studio(start, { pickCard, done }) {
  const b = copy(start); b.cv = { ...(b.cv || {}), items: copy(b.cv?.items || []) };
  let tool = 'move', pen = 'pen', color = '#f2b84b', width = 12, sel = -1, live = null, undo = [], redo = [], busy = false, again = false;
  const cv = el('canvas', { width: CW, height: CH }), top = el('canvas', { width: CW, height: CH }), board = el('div', { class: 'board', role: 'img', 'aria-label': 'Binder cover' }, cv, top), opts = el('div', { class: 'opts' }), rowEl = el('div', { class: 'toolrow' }), x = top.getContext('2d');
  const items = () => b.cv.items, S = () => items()[sel];
  const paint = async () => { if (busy) return again = true; busy = true; do { again = false; await paintCover(cv, b, CW); } while (again); busy = false; };
  const marks = () => { x.clearRect(0, 0, CW, CH); if (live) return drawStroke(x, live.k === 'rub' ? { ...live, k: 'marker', c: '#ffffff' } : live); const it = S(); if (!it) return; const [w, h] = box(it); x.save(); x.translate(it.x, it.y); x.rotate(it.a || 0); x.lineWidth = 3; x.strokeStyle = '#fff'; x.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); x.setLineDash([9, 7]); x.strokeStyle = '#1f2a44'; x.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); x.setLineDash([]); x.fillStyle = '#f2b84b'; x.beginPath(); x.arc(w / 2 + 6, h / 2 + 6, 17, 0, 7); x.fill(); x.stroke(); x.restore(); };
  const show = () => { paint(); marks(); }, keep = () => { undo.push(JSON.stringify([b.col, b.col2, b.pat, b.font, b.cv])); if (undo.length > 60) undo.shift(); redo = []; };
  const step = (from, to) => { if (!from.length) return; to.push(JSON.stringify([b.col, b.col2, b.pat, b.font, b.cv])); [b.col, b.col2, b.pat, b.font, b.cv] = JSON.parse(from.pop()); sel = -1; show(); ui(); };
  const add = it => { keep(); items().push({ x: CW / 2, y: CH / 2 + 60, a: 0, ...it }); sel = items().length - 1; tool = 'move'; show(); ui(); };
  let colorKept = 0; const recolor = (f, more) => { if (!more || Date.now() - colorKept > 1500) keep(); colorKept = Date.now(); f(); show(); if (!more) ui(); };

  const words = it => {
    const t = el('textarea', { rows: 2, value: it?.s || '', 'aria-label': 'Words' }), f = el('select', { 'aria-label': 'Font' }, FONTS.map(n => el('option', { value: n, selected: n === (it?.f || 'Pacifico'), style: `font-family:"${n}"` }, n)));
    const d = sheet(it ? 'Change words' : 'Add words', t, f, el('footer', {}, btn(it ? 'Save' : 'Add', () => { const s = t.value.trim(); d.close(); if (!s) return; if (it) { keep(); it.s = s; it.f = f.value; show(); } else add({ t: 'x', s, f: f.value, c: color, o: '', z: 90 }); }, { class: 'primary' }))); t.focus();
  };
  const stickers = () => { const d = sheet('Stickers', el('div', { class: 'stick' }, Object.keys(STICKERS).map(n => { const c = el('canvas', { width: 120, height: 120 }), y = c.getContext('2d'); y.translate(60, 60); STICKERS[n](y); y.fillStyle = color; y.fill(); return el('button', { type: 'button', 'aria-label': n, onclick: () => { d.close(); add({ t: 'e', n, c: color, w: 150 }); } }, c); }))); };
  const photoIn = async () => { const f = await askPhoto(); if (f) await place(f); };
  // Something copied from a web page or another app.
  const place = async f => { try { const s = await shrink(f); add({ t: 'i', ph: await savePhoto(s.data), w: 320, r: s.r }); } catch (e) { toast(e.message); } };
  const pasteIn = async () => {
    let l; try { l = await navigator.clipboard.read(); } catch { return toast('This browser did not allow pasting. Save the picture to your device, then tap Photo.'); }
    for (const i of l) { const t = i.types.find(t => t.startsWith('image/')); if (t) return place(await i.getType(t)); } toast('No picture is copied. On a web page, hold a picture, tap Copy image, then come back.');
  };
  const cover = it => { keep(); it.w = Math.ceil(Math.max(CW, CH / it.r)) + 2; it.x = CW / 2; it.y = CH / 2; it.a = 0; items().unshift(...items().splice(sel, 1)); sel = 0; show(); ui(); };
  const cardIn = async () => { const c = await pickCard(); if (c) add({ t: 'i', cid: c.cid, img: c.img, w: 270, r: 88 / 63 }); };
  const background = () => {
    const body = el('div', {}), fill = () => body.replaceChildren(el('h3', {}, 'Pattern'), el('div', { class: 'pats' }, Object.keys(PATTERNS).map(n => el('button', { type: 'button', 'aria-pressed': String(b.pat === n), onclick: () => { keep(); b.pat = n; show(); fill(); } }, coverCanvas({ ...b, pat: n, cv: {} }, 90, { plain: true }), el('span', {}, n)))),
      el('h3', {}, 'Cover color'), swatches(COLORS, b.col, (c, more) => recolor(() => { b.col = c; if (!more) fill(); }, more), true), el('h3', {}, 'Pattern color'), swatches(COLORS, b.col2, (c, more) => recolor(() => { b.col2 = c; if (!more) fill(); }, more), true),
      el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: !b.cv.noname, disabled: !b.n, onchange: e => { keep(); b.cv.noname = !e.target.checked; show(); } }), b.n ? 'Show the binder name label' : 'Show the binder name label (give it a name first)'));
    fill(); sheet('Background', body);
  };
  function ui() {
    const T = (id, name, ic, f) => btn(name, () => { if (f) return f(); tool = id; sel = -1; marks(); ui(); }, { icon: ic, text: true, on: f ? null : tool === id });
    rowEl.replaceChildren(T('move', 'Move', 'select'), T('draw', 'Draw', 'pen'), T('', 'Words', 'text', () => words()), T('', 'Stickers', 'sticker', stickers), T('', 'Card art', 'cards', cardIn), T('', 'Photo', 'photo', photoIn), T('', 'Paste', 'paste', pasteIn), T('', 'Background', 'paint', background));
    const it = S(), o = [];
    if (tool === 'draw') o.push(el('div', { class: 'seg' }, Object.entries(PENS).map(([k, n]) => btn(n, () => { pen = k; ui(); }, { on: pen === k }))), el('label', { class: 'size' }, 'Size', el('input', { type: 'range', min: 3, max: 70, value: width, oninput: e => width = +e.target.value })), pen !== 'rub' && swatches(COLORS, color, (c, more) => { color = c; if (!more) ui(); }, true));
    else if (it) {
      o.push(el('div', { class: 'seg' }, it.t === 'x' && btn('Edit words', () => words(it)), it.t === 'i' && btn('Fill the cover', () => cover(it)), it.t === 'x' && btn('Outline', () => { keep(); it.o = it.o ? '' : it.c === '#ffffff' ? '#15181f' : '#ffffff'; show(); ui(); }, { on: !!it.o }), btn('To front', () => { keep(); items().push(...items().splice(sel, 1)); sel = items().length - 1; show(); }), btn('To back', () => { keep(); items().unshift(...items().splice(sel, 1)); sel = 0; show(); }), btn('Copy', () => { const { x: px, y: py, ...r } = copy(it); add({ ...r, x: px + 40, y: py + 40 }); }), btn('Delete', () => { keep(); items().splice(sel, 1); sel = -1; show(); ui(); }, { class: 'danger' })));
      if (it.t !== 'i') o.push(swatches(COLORS, it.c, (c, more) => recolor(() => { it.c = color = c; }, more), true));
    } else o.push(el('p', { class: 'hint' }, 'Tap something on the cover to move it. Drag its yellow dot to resize and turn it.'));
    opts.replaceChildren(...o.filter(Boolean)); U.disabled = !undo.length; R.disabled = !redo.length;
  }
  const at = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH]; };
  const local = (it, p) => { const c = Math.cos(-it.a || 0), s = Math.sin(-it.a || 0), a = p[0] - it.x, d = p[1] - it.y; return [a * c - d * s, a * s + d * c]; };
  const hit = p => { for (let i = items().length - 1; i >= 0; i--) { const it = items()[i]; if (it.t === 's') continue; const [w, h] = box(it), [a, d] = local(it, p); if (Math.abs(a) < Math.max(w, 50) / 2 + 8 && Math.abs(d) < Math.max(h, 50) / 2 + 8) return i; } return -1; };
  const down = new Map(); let g = null;
  const sizeOf = it => it.t === 'x' ? 'z' : 'w';
  board.onpointerdown = e => {
    e.preventDefault(); board.setPointerCapture(e.pointerId); const p = at(e); down.set(e.pointerId, p);
    if (tool === 'draw') { if (down.size > 1) return; live = { t: 's', k: pen, c: color, w: width, p: p.map(Math.round) }; marks(); return; }
    if (down.size === 2 && S()) { const [q, r] = [...down.values()]; g = { k: 'pinch', d: Math.hypot(q[0] - r[0], q[1] - r[1]), a: Math.atan2(r[1] - q[1], r[0] - q[0]), o: copy(S()), kept: g?.kept }; return; }
    if (down.size > 1) return;
    if (S()) { const it = S(), [w, h] = box(it), [a, d] = local(it, p); if (Math.hypot(a - w / 2 - 6, d - h / 2 - 6) < 38) { g = { k: 'turn', o: copy(it), d: Math.hypot(p[0] - it.x, p[1] - it.y), a: Math.atan2(p[1] - it.y, p[0] - it.x) }; return; } }
    sel = hit(p); g = S() ? { k: 'move', p, o: copy(S()) } : null; marks(); ui();
  };
  board.onpointermove = e => {
    if (!down.has(e.pointerId)) return; const p = at(e); down.set(e.pointerId, p);
    if (live) { if (!e.isPrimary) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [a, d] = at(q).map(Math.round), l = live.p; if (Math.hypot(a - l.at(-2), d - l.at(-1)) >= 4) l.push(a, d); } return marks(); }
    const it = S(); if (!g || !it) return;
    if (g.k === 'move' && !g.kept && Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) < 5) return;
    if (!g.kept) { keep(); g.kept = true; }
    if (g.k === 'move') { it.x = Math.round(Math.max(0, Math.min(CW, g.o.x + p[0] - g.p[0]))); it.y = Math.round(Math.max(0, Math.min(CH, g.o.y + p[1] - g.p[1]))); }
    else { let d, a; if (g.k === 'turn') { d = Math.hypot(p[0] - it.x, p[1] - it.y); a = Math.atan2(p[1] - it.y, p[0] - it.x); } else { const [q, r] = [...down.values()]; if (!r) return; d = Math.hypot(q[0] - r[0], q[1] - r[1]); a = Math.atan2(r[1] - q[1], r[0] - q[0]); }
      const k = sizeOf(it); it[k] = Math.round(Math.max(24, Math.min(1300, g.o[k] * d / (g.d || 1)))); let t = (g.o.a || 0) + a - g.a; const near = Math.round(t / (Math.PI / 4)) * Math.PI / 4; it.a = +(Math.abs(t - near) < .06 ? near : t).toFixed(3); }
    show();
  };
  board.onpointerup = board.onpointercancel = e => { down.delete(e.pointerId); if (live && !down.size) { keep(); items().push(live); live = null; paint().then(marks); ui(); } if (!down.size) { g = null; if (tool === 'move') ui(); } else if (g?.k === 'pinch') g = { kept: g.kept, k: 'none' }; };
  const U = btn('Undo', () => step(undo, redo), { icon: 'undo', class: 'flat' }), R = btn('Redo', () => step(redo, undo), { icon: 'redo', class: 'flat' });
  const close = () => { d.close(); };
  const d = el('dialog', { class: 'studio' }, el('header', {}, btn('Cancel', () => { if (!undo.length) return close(); const q = sheet('Leave without saving?', el('p', {}, 'The changes to this cover will be lost.'), el('footer', {}, btn('Leave', () => { q.close(); close(); }, { class: 'danger' }), btn('Keep designing', () => q.close(), { class: 'primary' }))); }, { class: 'flat' }), el('div', { class: 'grow' }), U, R, btn('Done', () => { close(); done(b); }, { class: 'primary' })), el('div', { class: 'boardwrap' }, board), opts, rowEl);
  d.addEventListener('cancel', e => e.preventDefault()); d.addEventListener('close', () => { removeEventListener('paste', onPaste); d.remove(); });
  const onPaste = e => { const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); place(f); } }; addEventListener('paste', onPaste); document.body.append(d); d.showModal(); ui(); show(); return d;
}
