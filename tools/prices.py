"""Makes prices.json: TCGplayer prices for US and Japanese cards, by our card ids. Runs once a day in .github/workflows/prices.yml.
Usage: python -I tools/prices.py <out file> [folder to keep downloads in]
The prices come from tcgcsv.com, which asks for one visit a day, a pause between requests, and never straight from an app."""
import collections, json, os, re, sys, time, unicodedata, urllib.request
OUT = sys.argv[1]; KEEP = sys.argv[2] if len(sys.argv) > 2 else ''; HERE = os.path.dirname(os.path.abspath(__file__)); DATA = HERE + '/../app/data/'
def get(path):
    f = KEEP and os.path.join(KEEP, path.strip('/').replace('/', '_') + '.json')
    if f and os.path.exists(f): return json.load(open(f, encoding='utf8'))['results']
    for k in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request('https://tcgcsv.com/tcgplayer/' + path, headers={'User-Agent': 'card-index/1.0'}), timeout=40).read(); time.sleep(.1)
            if f: open(f, 'wb').write(b)
            return json.loads(b)['results']
        except Exception as e: err = e; time.sleep(3 * (k + 1))
    raise err
def groups(cat):
    for g in get(f'{cat}/groups'): yield g, get(f"{cat}/{g['groupId']}/products"), get(f"{cat}/{g['groupId']}/prices")
KIND = {'Normal': 0, 'Unlimited': 0, 'Reverse Holofoil': 1, 'Holofoil': 2, 'Unlimited Holofoil': 2, '1st Edition': 3, '1st Edition Holofoil': 3}  # same order as VERSIONS in catalog.js
SPECIAL = {2282, 2374, 1840, 1938, 22880, 1663}  # cards that look like a normal one but carry a stamp or another border or back
LOOSE = {(2374, 'ancientmew'): ('miscp', '001')}  # cards kept among all sorts of things, which no set matches
# Sets whose names in the list are too garbled to recognize. Cards are still checked by number.
KNOWN = {'Base Expansion Pack': 'E1', 'The Town on No Map': 'E2', 'Wind from the Sea': 'E3', 'Split Earth': 'E4', 'Mysterious Mountains': 'E5', 'Gold, Silver, to a New World...': 'neo1', 'Crossing the Ruins...': 'neo2', 'Awakening Legends': 'neo3', 'Darkness, and to Light...': 'neo4', 'Pokemon VS': 'VS1', 'Pokemon Web': 'web1',
  'Flight of Legends': 'PCG1', 'Clash of the Blue Sky': 'PCG2', 'Rocket Gang Strikes Back': 'PCG3', 'Golden Sky, Silvery Ocean': 'PCG4', 'Mirage Forest': 'PCG5', 'Holon Research Tower': 'PCG6', 'Holon Phantom': 'PCG7', 'Miracle Crystal': 'PCG8', 'Offense and Defense of the Furthest Ends': 'PCG9', 'SV9: Battle Partners': 'SV9', 'SV9a: Heat Wave Arena': 'SV9a', "Leaders' Stadium": 'PMCG5', 'Challenge from the Darkness': 'PMCG6', 'CoroCoro Promotional Cards': 'promo-old', 'Southern Island': 'si'}
def number(x):
    m = re.match(r'([A-Za-z]*)0*(\d+)([A-Za-z]*)', str(x).split('/')[0].strip()); return (m[1] + m[2] + m[3]).upper() if m else str(x).upper()
def key(x):
    x = unicodedata.normalize('NFD', re.sub(r'\(.*?\)|\[.*?\]| - .*$', '', x).replace('☆', ' star').replace('♂', ' m').replace('♀', ' f').replace('δ', '').replace('’', "'")); return re.sub(r'[^a-z0-9]', '', x.lower())
same = lambda a, b: bool(a and b) and (a == b or min(len(a), len(b)) > 3 and (a.startswith(b) or b.startswith(a)))
def label(name):
    l = [x for x in re.findall(r'\((.*?)\)', name) if not re.fullmatch(r'[#\d/ ]+|Delta Species|Secret|Full Art|[MF]', x)]; return l[-1] if l else ''
def read(cat):
    for g, products, prices in groups(cat):
        p = collections.defaultdict(dict)
        for r in prices:
            k = KIND.get(r['subTypeName'])
            # A market price comes from sales. Without one, the middle asking price is kept as a negative number.
            v = r['marketPrice'] or -(r['midPrice'] or r['lowPrice'] or 0)
            if k is not None and v and not (k in p[r['productId']] and r['subTypeName'].startswith('Unl')): p[r['productId']][k] = round(v, 2)
        l = []
        for x in products:
            e = {y['name']: y['value'] for y in x['extendedData']}
            if x['productId'] in p and ('Number' in e or 'Rarity' in e or 'HP' in e or 'Card Type' in e) and 'Code Card' not in x['name']: l.append((e.get('Number', ''), x['name'], p[x['productId']]))
        yield g, l
def match(cat, sets, out, more):
    """Finds which of our sets each group is, by comparing numbers and names, and copies the prices over."""
    S = []
    for s in sets:
        num, nam = {}, collections.defaultdict(list)
        for c in s[6]: num.setdefault(number(c[0]), (c[0], key(c[1]), c[1].isascii())); nam[key(c[1])].append(c[0])
        S.append((s, num, {k: v[0] for k, v in nam.items() if len(v) == 1 and k}))
    plan, special, lost = [], [], []
    for g, l in read(cat):
        if g['groupId'] in SPECIAL: special.append((g, l)); continue
        if len(l) < 1: continue
        plain = [x for x in l if x[0]]; byno = len(plain) > len(l) / 2; l = plain if byno else l; hit = []; count = collections.Counter(key(x[1]) for x in l if not label(x[1]))
        for s, num, nam in S:
            if byno: n = {number(x[0]) for x in l if same(num.get(number(x[0]), ('', ''))[1], key(x[1]))}; of = len({number(x[0]) for x in l})
            else: n = {k for k in count if count[k] == 1 and k in nam}; of = len(count)
            if len(n) >= min(3, len(s[6])) and len(n) >= .55 * min(of, max(8, len(s[6]))): hit.append((len(n), s, num, nam))
            elif KNOWN.get(g['name']) == s[0]: hit.append((max(len(n), 1), s, num, nam)); told.append((s[0], f'{len(n)} names agree of', sum(a.isascii() and bool(a) for a in ([v[1] for v in num.values()] if byno else nam)), 'listed', of))
        if not hit: lost.append((g['name'], len(l))); continue
        top = max(h[0] for h in hit); plan += [(h[0], -g['groupId'], g, l, byno, count, *h[1:]) for h in hit if h[0] > top * .6 or KNOWN.get(g['name']) == h[1][0]]
    for _, _, g, l, byno, count, s, num, nam in sorted(plan, key=lambda x: (x[0], x[1]), reverse=True):
        o = out.setdefault(s[0], {}); names.setdefault('*', {}).setdefault(s[0], re.sub(r'^[\w+-]+: ', '', g['name']))
        for no, name, p in sorted(l, key=lambda x: bool(label(x[1]))):
            if byno and number(no) not in num and len(l) >= 20 and re.match(r'\d+(/|$)', no): names.setdefault(s[0], {}).setdefault('+' + number(no), re.sub(r' - [\w/-]*\d[\w/-]*$', '', re.sub(r' \((?!Delta).*\)', '', name)).strip())
            if byno: c = num.get(number(no)); c = c and (c[0] if not c[1] or not c[2] or same(c[1], key(name)) else None)
            else: c = nam.get(key(name)) if count[key(name)] == 1 or label(name) else None
            if not c: continue
            n = names.setdefault(s[0], {}); n.setdefault(c, re.sub(r' - [\w/-]*\d[\w/-]*$', '', re.sub(r' \((?!Delta).*\)', '', name)).strip())
            a = [p.get(k, 0) for k in range(4)]
            while a and not a[-1]: a.pop()
            if c not in o: o[c] = a; taken.add((s[0], c, g['groupId']))
            elif label(name) and (s[0], c, g['groupId']) in taken: more.setdefault(s[0], {}).setdefault(c, {}).setdefault(label(name), max(p.values(), key=abs))
    full = collections.defaultdict(list)
    for s, num, _ in S:
        for k, (c, n, _) in num.items(): full[(k, s[4])].append((s[0], c, n))
    for g, l in special:
        for no, name, p in l:
            to = LOOSE.get((g['groupId'], key(name)))
            if to and to[0] in {s[0] for s in sets}:
                if label(name): more.setdefault(to[0], {}).setdefault(to[1], {})[label(name)] = max(p.values(), key=abs)
                else: out.setdefault(to[0], {})[to[1]] = [p.get(k, 0) for k in range(max(p) + 1)]
                continue
            if '/' not in no and g['groupId'] != 1663: continue
            tot = number(no.split('/')[1]) if '/' in no else '102'
            for s, c, n in full.get((number(no), int(tot) if tot.isdigit() else 0), []):
                if not same(n, key(name)): continue
                y = re.search(r'- (\d{4}) \((.*?)\)', name); t = {2282: f'World Championship {y[1]}, {y[2]}' if y else '', 1663: 'Shadowless', 22880: 'Play! Pokémon Prize Pack'}.get(g['groupId']) or label(name) or g['name']
                if g['groupId'] == 1663 and s != 'base1': continue
                more.setdefault(s, {}).setdefault(c, {}).setdefault(t, max(p.values(), key=abs))
    return lost
taken, told, names = set(), [], {}
if __name__ == '__main__':
    t = time.time(); out, more, lost = {}, {}, {}
    # Only the Japanese names are wanted, and they come last. US and Japanese sets share ids such as xy10.
    for cat, f, pre in ((3, 'cards', ''), (85, 'ja', 'ja~')):
        o, m = {}, {}; names.clear(); sets = json.load(open(DATA + f + '.json', encoding='utf8'))['sets']; lost[f] = match(cat, sets, o, m)
        n = sum(len(x) for x in o.values()); total = sum(len(s[6]) for s in sets); print(f, 'priced', n, 'of', total, 'special', sum(len(c) for x in m.values() for c in x.values()), 'groups not matched', len(lost[f]))
        if n < total * (.5 if f == 'cards' else .3): sys.exit('Too few prices. Something changed, so yesterday\'s file stays.')
        out.update({pre + k: v for k, v in o.items() if v}); more.update({pre + k: v for k, v in m.items()})
        if KEEP: json.dump({'lost': lost[f], 'none': [(s[0], s[1], len(s[6]), len(o.get(s[0], {}))) for s in sets if len(o.get(s[0], {})) < len(s[6]) * .6]}, open(os.path.join(KEEP, f'report_{f}.json'), 'w', encoding='utf8'), ensure_ascii=False)
    if KEEP: json.dump(names, open(os.path.join(KEEP, 'names.json'), 'w', encoding='utf8'), ensure_ascii=False); print(told)
    json.dump({'at': int(time.time() * 1000), 'p': out, 'x': more}, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(OUT), 'bytes', round(time.time() - t), 's')
