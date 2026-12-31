#!/usr/bin/env python3
# SmolInv – sammelt alle übersetzbaren Texte aus src/app.js nach i18n/_keys.json.
# Copyright (C) 2026 semock001 – AGPL-3.0, see LICENSE
# Schlüssel = deutscher Originaltext. Dynamische Texte werden zu Mustern mit {0}, {1}, …
import re, json, pathlib
SRC = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'app.js'
s = SRC.read_text(encoding='utf-8')
strings, patterns = set(), set()
LETTER = re.compile(r'[A-Za-zÄÖÜäöüß]{2,}')
CODEISH = re.compile(r'^(https?:|[#./]|[a-z]+[A-Z]\w*$|[\w-]+\.(js|json|png|svg|html)$)|[=;{}\[\]\\]|=>|&&|\|\||\w\(|^\(|\)$(?<!\w\))')
def norm(x): return re.sub(r'\s+', ' ', x).strip()
def add_text(x):
    x = norm(x)
    plain = re.sub(r'\$\{[^{}]*(\{[^{}]*\}[^{}]*)*\}', '', x)
    if not x or not LETTER.search(plain) or CODEISH.search(plain): return
    if '${' in x:
        n = [0]
        def sub(m): r = '{%d}' % n[0]; n[0] += 1; return r
        pat = re.sub(r'\$\{[^{}]*(\{[^{}]*\}[^{}]*)*\}', sub, x)
        static = re.sub(r'\{\d+\}', '', pat)
        if LETTER.search(static) and '$' not in pat: patterns.add(pat)
    else: strings.add(x)
# 1. ausdrückliche t('…')-Aufrufe
for m in re.finditer(r"\bt\((['\"`])((?:\\.|(?!\1).)*)\1", s): strings.add(m.group(2).replace("\\'", "'"))
# 2. Text zwischen HTML-Tags (auch mit ${…} → Muster)
for m in re.finditer(r'>([^<>`]+?)<', s):
    seg = m.group(1)
    if '${t(' in seg: continue
    add_text(seg)
# 3. übersetzbare Attribute
for m in re.finditer(r'(?:placeholder|title|aria-label)="([^"$]+)"', s): add_text(m.group(1))
# 4. Zeichenketten mit natürlicher Sprache (Leerzeichen oder Umlaut, beginnt mit Buchstabe/Emoji)
for m in re.finditer(r"'((?:\\'|[^'\n])*)'|\"((?:\\\"|[^\"\n])*)\"", s):
    x = (m.group(1) if m.group(1) is not None else m.group(2)).replace("\\'", "'")
    if ('<' in x and '>' in x) or not x: continue
    if re.search(r'[äöüÄÖÜß]', x) or (' ' in x.strip() and re.match(r'^[\W\d]*[A-ZÄÖÜa-zäöü]', x)): add_text(x)
    elif re.match(r'^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß]*(-[A-ZÄÖÜa-zäöü][a-zäöüß]+)*$', x) and len(x) > 2 and re.search(r'[a-zäöüß]{2}', x) and not re.match(r'^[A-Z][a-z]+[A-Z]', x) and x not in ('SmolInv-Backup', 'Content-Type', 'ZXing'): add_text(x)
# 5. Template-Literale ohne HTML (z. B. toast(`${n} Gegenstände …`))
for m in re.finditer(r'`([^`<>]*)`', s): add_text(m.group(1))
# 6. Werte fester Listen (Status, Rollen, Ortstypen, Standard-Kategorien)
for block in ['const STATUS = {', 'const ROLES = {', 'const LOC_TYPES = [', 'const DEFAULT_CATS = {']:
    i = s.find(block); j = s.find('};' if block.endswith('{') else '];', i)
    for m in re.finditer(r"'([^']+)'", s[i:j]): x = m.group(1); (strings.add(x) if not re.match(r'^[a-z]+$', x) or block != 'const STATUS = {' else None)
    if block == 'const STATUS = {':
        for m in re.finditer(r":\s*'([^']+)'", s[i:j]): strings.add(m.group(1))
for x in ['neu', 'gut', 'gebraucht', 'defekt', 'privat', 'sonstiges', 'persönlich', 'geteilt', 'Spielwiese']: strings.add(x)
# Intro: Titel, Texte und Knöpfe als Ganzes
i = s.find('const INTRO = ['); j = s.find('];\nfunction startIntro', i)
blk = s[i:j].replace('${GUIDE_URL}', 'https://github.com/semock001/SmolInv/blob/main/ANLEITUNG.md')
for m in re.finditer(r"\b(t|x): (['`])((?:\\.|(?!\2)[\s\S])*)\2", blk): strings.add(m.group(3).replace("\\'", "'"))
for m in re.finditer(r"btn: \['([^']+)'", blk): strings.add(m.group(1))
strings = {x for x in strings if not x.startswith('{') or LETTER.search(x)}
NOISE = re.compile(r'^(DESCRIPTION|DTSTAMP|SUMMARY|UID|URL|BEGIN|END|PRODID|TRIGGER|ACTION|VERSION|METHOD|CALSCALE):|\.(ics|csv|json|png|js)$|px$|^(ai-box|badge|btn|chip|status|display|top|bottom|padding)\b|^Write |^(Bearer|Upload|Download) |^(application|image|text)/|^(anthropic|gemini|openai|claude|gpt)|^Reply only|^Länge: |^(Me|Yo|Moi|Eu)$|Schlagwörter: Produktart')
strings = {x for x in strings if not NOISE.search(x)}
patterns = {x for x in patterns if not NOISE.search(x)}
out = {'strings': sorted(strings), 'patterns': sorted(patterns)}
dst = SRC.parent.parent / 'i18n' / '_keys.json'
dst.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'{len(strings)} Texte, {len(patterns)} Muster → {dst}')
