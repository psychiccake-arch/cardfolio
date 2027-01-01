"""Fills gaps in TCGdex from the Pokemon TCG API's public card list. Usage: python tools/fetch_more.py <work folder>
Run after fetch.py. Saves pictures beside the others, and extra.json: card id -> picture address."""
import hashlib, collections, json, os, sys, re, time, unicodedata, urllib.request, concurrent.futures as cf
S = sys.argv[1]; RAW = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/'
MAP = {'swsh4.5sv': 'swsh45sv', 'sm7.5': 'sm75', 'sm3.5': 'sm35', 'swsh12.5gg': 'swsh12pt5gg', '30th-c': 'me55c', 'cel25cc': 'cel25c', 'hgssp': 'hsp', 'tk-ex-latia': 'tk1a', 'tk-ex-latio': 'tk1b', 'tk-ex-p': 'tk2a', 'tk-ex-m': 'tk2b', 'exu': 'ex10', 'ex5.5': 'ex5', 'sve': 'sve'}
def get(u, n=4):
    for i in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'card-index/1'}), timeout=30).read()
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            time.sleep(1.5 * (i + 1))
flat = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower())); num = lambda s: re.sub(r'(?<![0-9])0+(?=\d)', '', s.lower())
have = {s['id'] for s in json.loads(get(RAW + 'sets/en.json'))}
miss = {}
for c in json.load(open(S + '/all.json', encoding='utf8')):
    if not c.get('image'): miss.setdefault(c['id'][:-len(c['localId']) - 1], []).append(c)
def sid(k):
    m = re.match(r'20(\d\d)', k); k2 = MAP.get(k, 'mcd' + m[1] if m else k); return k2 if k2 in have else None
extra = {}; lost = {}
for k, l in miss.items():
    if not sid(k): lost[k] = len(l); continue
    raw = json.loads(get(RAW + f'cards/en/{sid(k)}.json')); them = {num(c['number']): c for c in raw}
    names = {}
    for c in raw: names.setdefault(flat(c['name']), []).append(c)
    for c in l:
        t = them.get(num(c['localId'])); a, b = flat(c['name']), flat(t['name']) if t else ''
        # Classic Collections are numbered differently in the two lists, so a name used once also counts.
        if not (t and (a in b or b in a)) and len(names.get(a, [])) == 1 and sum(flat(x['name']) == a for x in l) == 1: t = names[a][0]; b = a
        if t and (a in b or b in a) and t.get('images', {}).get('small'): extra[c['id']] = t['images']['small']
        else: lost[k] = lost.get(k, 0) + 1
def one(kv):
    p = S + '/img/' + kv[0].replace('%', '_').replace('?', '_').replace('!', '_x') + '.webp'
    if os.path.exists(p): return kv[0]
    b = get(kv[1]); 
    if not b or len(b) < 3000: return None
    open(p + '.t', 'wb').write(b); os.replace(p + '.t', p); return kv[0]
# Promo sets the list above does not have. Scrydex numbers them the same way as TCGdex, and answers one
# and the same stand-in picture for cards it has none of, so a picture seen twice is thrown away.
more = {c['id']: f"https://images.scrydex.com/pokemon/{k}-{num(c['localId'])}/small" for k in ('mep', 'svp', 'mee', 'sve', 'swshp', 'miscp') for c in miss.get(k, []) if c['id'] not in extra}
with cf.ThreadPoolExecutor(8) as x: got = dict(zip(more, x.map(get, more.values())))
seen = collections.Counter(hashlib.md5(b).hexdigest() for b in got.values() if b); blank = {h for h, n in seen.items() if n > 1} | {hashlib.md5(get('https://images.scrydex.com/pokemon/mep-99999/small') or b'').hexdigest()}
extra.update({i: more[i] for i, b in got.items() if b and hashlib.md5(b).hexdigest() not in blank}); print('promos', len(extra), 'after', sum(1 for i in more if i in extra), 'of', len(more))
with cf.ThreadPoolExecutor(12) as x: ok = set(x.map(one, extra.items()))
json.dump({k: v for k, v in extra.items() if k in ok}, open(S + '/extra.json', 'w'))
print('found', len(ok - {None}), 'of', sum(map(len, miss.values())), 'hosts', {v.split('/')[2] for v in extra.values()}, 'still missing', lost, list(extra.items())[:2])
