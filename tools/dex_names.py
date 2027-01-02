"""Makes app/dexnames.js, every Pokémon in Pokédex order. Usage: python tools/dex_names.py <work folder>
Run it when a new generation comes out, after fetch_foreign.py, and add the region in app/dex.js."""
import csv, json, os, sys
n = {int(r['pokemon_species_id']): r['name'] for r in csv.DictReader(open(sys.argv[1] + '/ja/species.csv', encoding='utf8')) if r['local_language_id'] == '9'}
assert sorted(n) == list(range(1, len(n) + 1)), 'numbers are missing'
open(os.path.dirname(os.path.abspath(__file__)) + '/../app/dexnames.js', 'w', encoding='utf8', newline='\n').write("// Every Pokémon in Pokédex order, made by tools/dex_names.py.\nexport default " + json.dumps('|'.join(n[i] for i in sorted(n)), ensure_ascii=False) + ".split('|');\n"); print(len(n))
