# Cardfolio
Trading card collection web app (PWA) for a family, mostly Pokémon cards. Live camera scanning, binders you swipe through, custom covers. Each person syncs to their own Google Drive. Built the same way as Kobinnia (`C:\dev\kobinnia`).

## Layout
- `app/`: the whole site. Plain ES modules, no build step. `Code.gs.txt` is the Google Apps Script that runs in each owner's account.
- `app/data/`: card list and fingerprints, made by `tools/`. Never edit by hand.
- `tests/`: browser tests with a fake camera, fake Drive and fake price data.
- `tools/`: `fetch.py` downloads card pictures to a work folder, `fetch_more.py` fills gaps from a second source, `build_index.py` makes `app/data` from them. `prices.py` runs daily on GitHub (`prices.yml`) and fills the `prices` branch.
- `notes/`: Obsidian vault with the project notes.

## After every change
1. Run the tests: `sh tests/run.sh <venv with playwright>`. They run at the same time and use the installed Chrome. Node is not installed on this PC, but `pip install playwright` in a venv includes one. For looks, `tests/shots.cjs <folder>` saves screenshots.
2. If any file in `app/` changed, bump `VERSION` in `app/sw.js`. If `app/data` changed, bump `DATA` too.
3. Add an entry to `notes/Log.md`, and to `notes/Decisions.md` for a real decision.
4. Commit and push, so nothing is lost.

Never commit card pictures, a connection code, a script key or a web app URL: the repo is public.

## Data rules
- Docs: `b_all` binders, `c_0`..`c_f` cards by first letter of id, `h_YYYY-MM` history, `a_*` pictures. All but pictures are `{ items: {} }`, and merging keeps the newest of each item by `u`.
- A physical card is one record. Taking it out sets `st: 'out'` and keeps its binder `b` and pocket `s`. `d: 1` is for undoing an add and for Delete (`erase()`), never for a card that really left.
- Pockets never shift. Only making a binder smaller, or the owner choosing to gather or spread doubles, may move cards they did not touch.
- A pocket can hold several copies of one card. `pockets()` is what is saved, `stacks()` is what is shown. `order` on a binder only changes `stacks()`: never write shown positions back to `s`.
- A Pokédex is a binder with `dex: 1` and no pockets. Cards carry `dx: { binder id: [numbers] }`. Use `binderList()` for places a card can go and `shelfList()` for everything on the shelf. `from` on it limits which binders count: read cards with `dexPool()` and `dexCards()`, not `dx` itself. New copies of a card must not copy `dx`. New generation: `tools/dex_names.py`, and the region in `dex.js`.
- Use `seater()` to pick pockets for cards going into a binder.
- Two devices can fill one pocket while apart. `layout()` seats the earliest and `loose()` shows the other.
- Covers save patterns, stickers and fonts by name on a 600 x 840 board. Never rename, remove or visibly change a released one.
- Changing `features()` in `match.js` means rebuilding `app/data`. Whenever the projection is rebuilt, raise `v` in `build_index.py`: devices then relearn new sets. Cards people taught (`mine` in kv) keep the 528 numbers and survive a new projection, but not a change to `features()`. The same goes for `fp` on cards added by hand (ids starting `my-`, see `own.js`).
- `app/data/ja.*` and `zh.*` use the same projection: run `tools/fetch_foreign.py` and `tools/build_foreign.py` after every `build_index.py`. `tools/promos.json` holds cards no list has, as numbers made by `features()`. With `lang: en` it holds another look of a US card, such as another foil, and that card then has several rows in `codes.bin`.
- Foreign card ids start with the language (`ja~SV2a-006`). A US id with `lang` set means "closest US card".
- `cat.auto` means the text on the card decides the language (`tongue.js`). Rows with the same picture are a `cat.family()`. `cat.lang` is then ''.
- Japanese pictures marked `x/...` come from `tools/fetch_ja_more.py`. Names: run `prices.py <out> <work>/tcg` before `build_foreign.py`, which reads the names it writes, and check the "disagree" line it prints.
- Prices on foreign cards come only from the daily list. Negative means asking price. A special print is saved as the version `v`, by the name in the list.
- The `prices` branch also holds `days/`, the last 7 lists, made by `tools/week.py`. It is the only copy: never force-push that branch by hand.
- Use `net.on()`, never `navigator.onLine`, so offline mode holds.
- New pictures only: `build_index.py <folder> codes` keeps the projection, so `v` stays and the foreign lists need no rebuild.
- `cat.rows` changes when the language does. Never keep row numbers around: compare `cat.gen`.
- Changing `Code.gs.txt` means every owner must paste and redeploy it by hand, so avoid it.
