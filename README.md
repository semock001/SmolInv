# SmolInv – Inventar-App (Prototyp)

<img src="icon-192.png" width="96" alt="SmolInv-Symbol: Pixel-Goblin auf Schatzkiste">

Foto rein, KI schlägt Name, Beschreibung, Schlagwörter, Kategorie und Standort vor. Verleihen per WhatsApp/QR/Kalendertermin, Verkaufen, Erinnerungen, Freigaben je Standort, Google-Drive-Sicherung.

**App:** https://semock001.github.io/SmolInv/ → in Chrome auf Android öffnen → Menü ⋮ → „App installieren“.

Details zu Funktionen, Drive-Einrichtung und KI-Schlüsseln: [ANLEITUNG.md](ANLEITUNG.md)

## Aufbau
- `src/` – Quellcode (app.js, style.css, manifest, Service Worker, Icon)
- `build.py` – baut `index.html` (eine Datei, inkl. QR-Bibliothek aus `tools/`) und kopiert die übrigen Dateien ins Hauptverzeichnis
- Hauptverzeichnis – die ausgelieferte App (GitHub Pages)

Bauen: `python3 build.py`

Daten bleiben ausschließlich auf dem Gerät (IndexedDB) bzw. in der eigenen Google-Drive-Sicherung.
