# Inventar – Prototyp 0.1 (Android, PWA)

## Was drin ist
- Erfassen per Foto (Serienmodus „Speichern & nächstes Foto“), mehrere Fotos je Gegenstand
- KI: on-device (Barcode/EAN, grobe englische Bildbegriffe), optional Cloud-KI (Claude, Gemini oder OpenAI) mit eigenem API-Schlüssel für deutsche Namen, Beschreibung, Schlagwörter, Kategorie und Zeitwert
- Standortbaum (Ort › Raum › Möbel › Kiste), GPS-Zuordnung, QR-Etiketten für Orte und Gegenstände
- Freigaben je Standort: persönlich / geteilt / Spielwiese, Mitglieder mit Rolle, Vererbung an Unterorte, abweichender Besitzer je Gegenstand
- Liste und Galerie, Volltextsuche, Filter (Status, Kategorie, Ort inkl. Unterorte, persönlich/geteilt), Sortierung
- Verleihen (Person aus Kontakten oder frei angelegt), Rückgabe, Verschieben, Verkaufen (mit KI-Anzeigentext), verschenkt/entsorgt, Papierkorb (30 Tage)
- Übergabe an andere: WhatsApp-Text mit App-Link, QR-Code zum Scannen, Kalendertermin (.ics) für Empfänger ohne App, Bestätigung und Rückgabemeldung zurück
- Erinnerungen mit frei wählbarem Betreff und Wiederholung, Übersicht „Termine“, Export in den Kalender
- Sicherung: Datei (inkl. Fotos) speichern oder teilen, Google-Drive-Sicherung (automatisch beim Öffnen, wenn älter als 24 h), CSV-Export, Einspielen

## Auf dem Android-Handy nutzen
Die App braucht eine HTTPS-Adresse (für Kamera, GPS, Installation und Offline-Betrieb):
1. Die Dateien dieses Ordners (index.html, manifest.json, sw.js, icon.svg) auf einen HTTPS-Webspace legen, z. B. kostenlos über GitHub Pages, Netlify Drop oder Cloudflare Pages.
2. Die Adresse in Chrome auf dem Handy öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
3. Unter „Mehr“ deinen Namen eintragen, optional die Cloud-KI koppeln.

Wichtig: Alle Daten liegen nur auf dem Handy, im Speicher dieser Web-App. Vor einer Neuinstallation von Chrome oder dem Löschen von Website-Daten immer zuerst sichern.

## Google-Drive-Sicherung einrichten (einmalig, ca. 10 Minuten)
1. https://console.cloud.google.com → neues Projekt anlegen.
2. „APIs & Dienste“ → „Bibliothek“ → „Google Drive API“ aktivieren.
3. „OAuth-Zustimmungsbildschirm“: Typ „Extern“, App-Name eintragen und dich selbst als Testnutzer hinzufügen.
4. „Anmeldedaten“ → „OAuth-Client-ID“ → Typ „Webanwendung“ → unter „Autorisierte JavaScript-Quellen“ die Adresse der App eintragen (z. B. https://deinname.github.io).
5. Die Client-ID in der App unter „Mehr → Google OAuth Client-ID“ eintragen.
Die Sicherungen landen im Drive-Ordner „Inventar-Backup“. Die App behält die letzten 10 Sicherungen.

## Cloud-KI
- Anthropic: API-Schlüssel von console.anthropic.com, Standardmodell claude-sonnet-5-5
- Google Gemini: Schlüssel von aistudio.google.com, Standardmodell gemini-2.5-flash
- OpenAI: Schlüssel von platform.openai.com, Standardmodell gpt-4o-mini
Der Schlüssel bleibt auf dem Gerät und wird nicht mit gesichert.

## Grenzen des Prototyps
- Die On-Device-Erkennung (MobileNet) liefert nur grobe englische Begriffe; die native Version nutzt dafür ML Kit.
- Geteilte Standorte werden angezeigt und verwaltet, aber noch nicht zwischen Geräten synchronisiert.
- Übergabe-Links öffnen die App nur, wenn Sender und Empfänger dieselbe Adresse nutzen.
- Kontakte aus dem Telefonbuch: nur in Chrome auf Android (Contact Picker).
