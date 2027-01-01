"""Downloads the Japanese and Traditional Chinese lists and the pictures that exist. Usage: python -I tools/fetch_foreign.py <work folder>"""
import json, os, sys, urllib.request, urllib.parse, concurrent.futures as F
W = sys.argv[1]; API = 'https://api.tcgdex.net/v2/'; os.makedirs(W + '/ja', exist_ok=True); os.makedirs(W + '/img', exist_ok=True)
def get(u):
    for _ in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'card-index/1'}), timeout=30).read()
        except Exception as e: err = e
    print('failed', u, err); return None
def save(p, b):
    if b: open(p + '.t', 'wb').write(b); os.replace(p + '.t', p)
sp = W + '/ja/species.csv'
if not os.path.exists(sp): save(sp, get('https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv'))
for l in ('ja', 'zh-tw'):
    ids = json.loads(get(API + l + '/sets'))
    with F.ThreadPoolExecutor(8) as p: sets = list(p.map(lambda s: json.loads(get(API + l + '/sets/' + urllib.parse.quote(s['id'])) or '{}'), ids))
    sets = [s for s in sets if s.get('cards')]; json.dump(sets, open(f'{W}/ja/sets_{l}.json', 'w', encoding='utf8'), ensure_ascii=False)
    def one(c):
        f = f"{W}/img/{l}~{c['id']}.webp"
        if not os.path.exists(f): save(f, get(c['image'] + '/low.webp'))
    pics = [c for s in sets for c in s['cards'] if c.get('image')]
    with F.ThreadPoolExecutor(8) as p: list(p.map(one, pics))
    print(l, len(sets), 'sets', sum(len(s['cards']) for s in sets), 'cards', len(pics), 'pictures')
