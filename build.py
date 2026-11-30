import pathlib
s=pathlib.Path('src'); d=pathlib.Path('.')
qr=pathlib.Path('tools/qrcode.js').read_text()
html=f'''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#1f6f5c"><title>Inventar</title>
<link rel="manifest" href="manifest.json"><link rel="icon" href="icon.svg">
<style>{(s/'style.css').read_text()}</style></head>
<body><p style="padding:20px">Lädt …</p>
<script>{qr}</script>
<script>{(s/'app.js').read_text()}</script>
</body></html>'''
(d/'index.html').write_text(html)
for f in ['manifest.json','sw.js','icon.svg']: (d/f).write_text((s/f).read_text())
print('ok', len(html))
