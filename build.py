# SmolInv – Build-Skript. Copyright (C) 2026 semock001 – AGPL-3.0, see LICENSE
import pathlib
s=pathlib.Path('src'); d=pathlib.Path('.')
qr=pathlib.Path('tools/qrcode.js').read_text()
html=f'''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#281f3c"><title>SmolInv</title>
<link rel="manifest" href="manifest.json"><link rel="icon" type="image/png" href="favicon-64.png"><link rel="apple-touch-icon" href="icon-180.png">
<style>{(s/'style.css').read_text()}</style></head>
<body><p style="padding:20px">Lädt …</p>
<script>{qr}</script>
<script>{(s/'config.js').read_text()}</script>
<script>{(s/'app.js').read_text()}</script>
</body></html>'''
(d/'index.html').write_text(html)
for f in ['manifest.json','sw.js']: (d/f).write_text((s/f).read_text())
for f in ['icon-512.png','icon-192.png','icon-180.png','icon-maskable-512.png','icon-maskable-192.png','favicon-64.png']: (d/f).write_bytes((s/f).read_bytes())
print('ok', len(html))
