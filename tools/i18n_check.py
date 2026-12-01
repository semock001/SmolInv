#!/usr/bin/env python3
# SmolInv – prüft Sprachdateien auf fehlende und veraltete Übersetzungen.
# Copyright (C) 2026 semock001 – AGPL-3.0, see LICENSE
# Aufruf: python3 tools/i18n_extract.py && python3 tools/i18n_check.py [Sprachcode …]
import json, sys, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent / 'i18n'
keys = json.loads((root / '_keys.json').read_text(encoding='utf-8'))
langs = json.loads((root / 'languages.json').read_text(encoding='utf-8'))
codes = sys.argv[1:] or [l['code'] for l in langs if l['code'] != 'de']
ok = True
for code in codes:
    f = root / f'{code}.json'
    if not f.exists(): print(f'[{code}] Datei fehlt: {f.name}'); ok = False; continue
    d = json.loads(f.read_text(encoding='utf-8'))
    tr = {**d.get('strings', {}), **d.get('patterns', {})}
    missing = [k for k in keys['strings'] + keys['patterns'] if k not in tr]
    obsolete = [k for k in tr if k not in keys['strings'] and k not in keys['patterns']]
    badph = [k for k, v in tr.items() if sorted(re.findall(r'\{\d+\}', k)) != sorted(re.findall(r'\{\d+\}', v))]
    total = len(keys['strings']) + len(keys['patterns'])
    print(f'[{code}] {total - len(missing)}/{total} übersetzt ({100 * (total - len(missing)) // total} %), {len(obsolete)} veraltet, {len(badph)} mit falschen Platzhaltern')
    for k in missing: print('  fehlt:', k[:120].replace('\n', ' '))
    for k in badph: print('  Platzhalter prüfen:', k[:120].replace('\n', ' '))
    if code not in [l['code'] for l in langs]: print(f'  Hinweis: {code} fehlt noch in i18n/languages.json')
    ok = ok and not missing and not badph
sys.exit(0 if ok else 1)
