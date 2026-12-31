# SmolInv – Inventar-App (Prototyp)

<img src="icon-192.png" width="96" alt="SmolInv-Symbol: Pixel-Goblin auf Schatzkiste">

Foto rein, KI schlägt Name, Beschreibung, Schlagwörter, Kategorie und Standort vor. Verleihen per WhatsApp/QR/Kalendertermin, Verkaufen, Erinnerungen, Freigaben je Standort, Google-Drive-Sicherung.

**App:** https://semock001.github.io/SmolInv/ → in Chrome auf Android öffnen → Menü ⋮ → „App installieren“.

Details zu Funktionen, Drive-Einrichtung und KI-Schlüsseln: [ANLEITUNG.md](ANLEITUNG.md)

## Übersetzen

SmolInv gibt es auf Deutsch, Englisch, Spanisch, Französisch, Portugiesisch (Brasilien), Indonesisch, Chinesisch (vereinfacht), Hindi, Bengalisch und Serbisch (lateinische Schrift). Alle Sprachen außer Deutsch und Englisch sind KI-übersetzt und noch nicht von Muttersprachlern geprüft – Korrekturen sind willkommen. Neue Sprachen kann jeder als JSON-Datei beitragen – Anleitung in [i18n/README.md](i18n/README.md).

## Aufbau
- `src/` – Quellcode (app.js, config.js, style.css, manifest, Service Worker, Icons)
- `i18n/` – Sprachdateien
- `tools/` – Build-Hilfen: Symbol, Übersetzungs-Werkzeuge
- `build.py` – baut `index.html` (eine Datei, inkl. QR-Bibliothek aus `tools/`) und kopiert die übrigen Dateien ins Hauptverzeichnis
- Hauptverzeichnis – die ausgelieferte App (GitHub Pages)

Bauen: `python3 build.py`

Daten bleiben ausschließlich auf dem Gerät (IndexedDB) bzw. in der eigenen Google-Drive-Sicherung.

## Lizenz

Copyright © 2026 semock001

SmolInv ist freie Software unter der [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). Du darfst sie nutzen, verändern und weitergeben, solange abgeleitete Versionen – auch wenn sie nur als Web-App bereitgestellt werden – ebenfalls unter der AGPL-3.0 mit Quellcode zugänglich bleiben. Die Software wird ohne Gewährleistung bereitgestellt.

Name, Logo und App-Symbol (Goblin auf Schatzkiste) gehören zum Projekt; bitte nicht so verwenden, dass der Eindruck einer offiziellen SmolInv-Version entsteht.

Eingebundene Fremdkomponenten und ihre Lizenzen: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)

## Impressum und Datenschutz

- [Impressum](https://semock001.github.io/SmolInv/impressum.html)
- [Datenschutzerklärung](https://semock001.github.io/SmolInv/datenschutz.html)
