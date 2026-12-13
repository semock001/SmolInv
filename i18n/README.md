# Übersetzungen / Translations

SmolInv ist auf Deutsch geschrieben; jede weitere Sprache ist eine JSON-Datei in diesem Ordner.
SmolInv is written in German; every other language is one JSON file in this folder.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `languages.json` | Liste der Sprachen, die in den Einstellungen erscheinen |
| `en.json`, … | Übersetzung je Sprache |
| `_keys.json` | Alle zu übersetzenden Texte, automatisch erzeugt von `tools/i18n_extract.py` – nicht von Hand ändern |

Aufbau einer Sprachdatei:

```json
{
 "_meta": { "code": "it", "name": "Italiano", "english": "Italian", "locale": "it-IT", "dir": "ltr", "translators": ["dein-name"] },
 "strings":  { "Speichern": "Enregistrer", "…": "…" },
 "patterns": { "{0} Einträge{1}": "{0} entrées{1}" }
}
```

- **Schlüssel** ist immer der deutsche Originaltext, **Wert** die Übersetzung.
- `{0}`, `{1}` … sind Platzhalter (Namen, Zahlen, Datum). Sie müssen in der Übersetzung genau so vorkommen, die Reihenfolge darf sich ändern.
- HTML-Tags wie `<b>…</b>` oder `<br>` bleiben erhalten, nur der Text dazwischen wird übersetzt.
- `english` ist der englische Name der Sprache – damit weiß die KI, in welcher Sprache sie Namen und Beschreibungen schreiben soll.
- `dir` ist `rtl` für Arabisch, Hebräisch, Urdu, Persisch, sonst `ltr`.
- Kategorie-Namen und Status-Werte werden intern deutsch gespeichert und nur in der Anzeige übersetzt. Bitte im Text nicht umstellen.

## Neue Sprache hinzufügen (ohne Programmierkenntnisse)

1. `en.json` kopieren und als `<code>.json` speichern, z. B. `fr.json` (Sprachcode nach ISO 639-1).
2. `_meta` anpassen und alle Werte unter `strings` und `patterns` übersetzen. Unklar, was gemeint ist? Der Schlüssel ist der deutsche Text, der englische Wert hilft beim Verständnis.
3. Einen Eintrag in `languages.json` ergänzen: `{"code": "it", "name": "Italiano", "english": "Italian", "locale": "it-IT", "dir": "ltr"}`.
4. Prüfen: `python3 tools/i18n_check.py fr` – zeigt fehlende Texte und falsche Platzhalter.
5. Pull Request auf GitHub öffnen. Nach dem Zusammenführen ist die Sprache sofort in der App wählbar – ein Neubau der App ist nicht nötig.

## Für Entwickler

Neue sichtbare Texte einfach auf Deutsch in den Code schreiben. Texte, die die App verlassen (Nachrichten, Kalendertermine) oder Platzhalter enthalten, mit `t('Text {0}', wert)` schreiben. Danach:

```bash
python3 tools/i18n_extract.py   # _keys.json aktualisieren
python3 tools/i18n_check.py     # fehlende Übersetzungen je Sprache anzeigen
```

Elemente mit Nutzerdaten, die nie übersetzt werden dürfen, bekommen das Attribut `data-nt`.

Mit deiner Übersetzung stimmst du zu, dass sie unter der Lizenz des Projekts (AGPL-3.0) veröffentlicht wird.

## Vorhandene Sprachen

| Code | Sprache | Status |
| --- | --- | --- |
| de | Deutsch | Quelltext |
| en | English | vollständig |
| es | Español | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| fr | Français | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| pt | Português (Brasil) | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| id | Bahasa Indonesia | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| zh | 简体中文 | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| hi | हिन्दी | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| bn | বাংলা | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |
| sr-Latn | Srpski (latinica) | vollständig, KI-übersetzt, Prüfung durch Muttersprachler gesucht |

Korrekturen an einer bestehenden Sprache: einfach die Werte in der Datei ändern und einen Pull Request stellen.

## Schrift-Varianten

Sprachen mit mehreren Schriften bekommen den Schriftcode im Dateinamen, z. B. `sr-Latn.json` (Serbisch, lateinisch). Eine kyrillische Fassung käme als `sr-Cyrl.json` dazu. Die App wählt bei „System“ zuerst den genauen Treffer (`sr-Latn-RS` → `sr-Latn`), sonst die Hauptsprache und zuletzt die erste Variante dieser Sprache (`sr-RS` → `sr-Latn`).
