# SmolInv – Anleitung (Android, PWA)

## Was drin ist
- Erfassen per Foto (📷), über den +-Knopf außerdem: Serienmodus (viele Fotos jetzt, Daten später – einzeln oder alle nacheinander mit KI ergänzen), Bilder aus der Galerie (eins oder mehrere), Anlegen ohne Bild
- Bilder je Gegenstand ergänzen, löschen und als Hauptbild festlegen; Gegenstände ohne Bild zeigen einen „No image“-Platzhalter
- Einführung beim ersten Start (abschaltbar), jederzeit unter „Mehr → Einführung starten“
- KI: on-device (Barcode/EAN, grobe englische Bildbegriffe), optional Cloud-KI (Claude, Gemini oder OpenAI) mit eigenem API-Schlüssel für deutsche Namen, Beschreibung, Schlagwörter, Kategorie und Zeitwert
- Standortbaum (Ort › Raum › Möbel › Kiste), GPS-Zuordnung, QR-Etiketten für Orte und Gegenstände
- Freigaben je Standort: persönlich / geteilt / Spielwiese, Mitglieder mit Rolle, Vererbung an Unterorte, abweichender Besitzer je Gegenstand
- Liste und Galerie, Volltextsuche, Filter (Status, Kategorie, Ort inkl. Unterorte, persönlich/geteilt), Sortierung
- Verleihen (Person aus Kontakten oder frei angelegt), Rückgabe, Verschieben, Verkaufen (mit KI-Anzeigentext), verschenkt/entsorgt, Papierkorb (30 Tage)
- Übergabe an andere: WhatsApp-Text mit App-Link, QR-Code zum Scannen, Kalendertermin (.ics) für Empfänger ohne App, Bestätigung und Rückgabemeldung zurück
- Erinnerungen mit frei wählbarem Betreff und Wiederholung, Übersicht „Termine“, Export in den Kalender
- Sicherung: Google Drive oder Dropbox (automatisch beim Öffnen, wenn älter als 24 h, Wiederherstellen aus der Cloud), Sicherungsdatei, CSV-Export
- Sprachen Deutsch, Englisch, Spanisch, Französisch, Portugiesisch, Indonesisch, Chinesisch, Hindi, Bengalisch, Serbisch (erweiterbar), Zeitformat, Zeitzone, Währung

## Auf dem Android-Handy nutzen
Die App braucht eine HTTPS-Adresse (für Kamera, GPS, Installation und Offline-Betrieb):
1. Die Dateien dieses Ordners (index.html, manifest.json, sw.js, icon.svg) auf einen HTTPS-Webspace legen, z. B. kostenlos über GitHub Pages, Netlify Drop oder Cloudflare Pages.
2. Die Adresse in Chrome auf dem Handy öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
3. Unter „Mehr“ deinen Namen eintragen, optional die Cloud-KI koppeln.

Wichtig: Alle Daten liegen nur auf dem Handy, im Speicher dieser Web-App. Vor einer Neuinstallation von Chrome oder dem Löschen von Website-Daten immer zuerst sichern.

## Sicherung (Google Drive oder Dropbox)
Unter **Mehr → Sicherung** das Sicherungsziel wählen und **Verbinden** tippen:
- **Google Drive:** Google-Anmeldung bestätigen. Die Sicherungen liegen im Drive-Ordner „SmolInv-Backup“. Die App sieht nur Dateien, die sie selbst angelegt hat.
- **Dropbox:** Nach „Zulassen“ zeigt Dropbox einen Zugangscode; diesen in SmolInv einfügen. Die Sicherungen liegen im Ordner „Apps/SmolInv“.
- Mit „Automatisch sichern“ sichert die App beim Öffnen, wenn die letzte Sicherung älter als 24 Stunden ist (Dropbox ohne Rückfrage, Google nach einem Tipp auf „Jetzt sichern“).
- Es bleiben die letzten 10 Sicherungen erhalten. KI-Schlüssel und Anmeldedaten werden nie mitgesichert.
- **Wiederherstellen:** „Aus der Cloud wiederherstellen“ zeigt alle Sicherungen, neueste zuerst.

## Für Betreiber: App-Kennungen einrichten (einmalig)
Damit Nutzer nur noch „Verbinden“ tippen müssen, braucht die veröffentlichte App je Dienst eine öffentliche Kennung. Sie wird in `src/config.js` eingetragen (keine Geheimnisse, kein App-Secret).

**Google Drive (ca. 10 Minuten)**
1. https://console.cloud.google.com → neues Projekt „SmolInv“.
2. „APIs & Dienste → Bibliothek“ → **Google Drive API** aktivieren.
3. „Google Auth Platform“ bzw. „OAuth-Zustimmungsbildschirm“: Typ **Extern**, App-Name, Support-E-Mail, Logo, Link zur Datenschutzerklärung; Bereich nur `…/auth/drive.file`.
4. „Clients“ → **OAuth-Client-ID** → Typ **Webanwendung** → „Autorisierte JavaScript-Quellen“: `https://semock001.github.io`.
5. Client-ID in `src/config.js` bei `googleClientId` eintragen.
6. Solange die App im Status „Testing“ ist: nur eingetragene Testnutzer, Anmeldung läuft nach 7 Tagen ab. Für alle Nutzer: „App veröffentlichen“ und Markenprüfung durchlaufen.

**Dropbox (ca. 5 Minuten)**
1. https://www.dropbox.com/developers/apps → **Create app**.
2. **Scoped access**, Zugriffsart **App folder**, Name z. B. „SmolInv“.
3. Reiter **Permissions**: `files.content.write` und `files.content.read` aktivieren, „Submit“.
4. Reiter **Settings**: den **App key** kopieren (das App-Secret wird nicht gebraucht). Bei „Allow public clients (Implicit Grant & PKCE)“ **Allow** wählen.
5. App-Key in `src/config.js` bei `dropboxAppKey` eintragen.
6. Neue Dropbox-Apps sind im Entwicklungsstatus auf eine begrenzte Nutzerzahl beschränkt; für mehr Nutzer in der App-Konsole „Apply for production“.

Zum Testen ohne Code-Änderung lassen sich beide Kennungen auch unter „Mehr → Sicherung → Eigene App-Kennungen“ eintragen.

## Sprache, Zeitformat, Zeitzone, Währung
Unter **Mehr → Sprache & Region**. „System“ übernimmt die Einstellung des Handys. Solange unter „Mein Name“ nichts eingetragen ist, erscheinst du in der gewählten Sprache als „Ich“, „Me“, „Yo“, „Moi“ bzw. „Eu“. Weitere Sprachen lassen sich über den Ordner `i18n/` ergänzen (siehe `i18n/README.md`).

## Cloud-KI (kostenlos mit Google Gemini)
1. https://aistudio.google.com/apikey öffnen und mit dem Google-Konto anmelden.
2. „Get API key“ → „Create API key“ und den Schlüssel kopieren.
3. In SmolInv: Mehr → KI-Erkennung → Anbieter „Google Gemini“, Schlüssel einfügen.
4. Modell leer lassen (Standard: gemini-3.5-flash-lite) und „Verbindung testen“ tippen.
Im kostenlosen Tarif gilt ein Tageslimit, und Google darf die Daten zur Produktverbesserung nutzen.

Weitere Anbieter:
- Anthropic: API-Schlüssel von console.anthropic.com, Standardmodell claude-sonnet-5-5
- OpenAI: Schlüssel von platform.openai.com, Standardmodell gpt-4o-mini
Der Schlüssel bleibt auf dem Gerät und wird nicht mit gesichert.

### Beschreibungsstil und eigene Anweisungen
Unter **Mehr → KI-Erkennung**:
- **Beschreibungsstil:** Standard (2–3 Sätze, 5–10 Schlagwörter), Kurz & knapp (1 Satz, 3–5 Schlagwörter) oder Ausführlich (4–6 Sätze mit technischen Daten und Zubehör, 8–12 Schlagwörter).
- **Eigene Anweisungen:** bis zu 500 Zeichen, die zusätzlich an die KI gehen, z. B. „Werkzeug immer mit Spannung und Akkutyp nennen“ oder „Bücher mit Autor und ISBN“. Antwortformat, Feldnamen und Kategorienliste bleiben fest, damit die Felder weiter richtig befüllt werden.
Beides wird mit gesichert, der API-Schlüssel nicht.

## Grenzen des Prototyps
- Die On-Device-Erkennung (MobileNet) liefert nur grobe englische Begriffe; die native Version nutzt dafür ML Kit.
- Geteilte Standorte werden angezeigt und verwaltet, aber noch nicht zwischen Geräten synchronisiert.
- Übergabe-Links öffnen die App nur, wenn Sender und Empfänger dieselbe Adresse nutzen.
- Kontakte aus dem Telefonbuch: nur in Chrome auf Android (Contact Picker).
