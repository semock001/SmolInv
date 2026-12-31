/*!
 * SmolInv – Inventar-App
 * Copyright (C) 2026 semock001
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the
 * GNU Affero General Public License as published by the Free Software Foundation, version 3.
 * This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
 * without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU Affero General Public License for more details: https://www.gnu.org/licenses/agpl-3.0
 * Source code: https://github.com/semock001/SmolInv
 * Third-party components: see THIRD_PARTY_LICENSES.md
 */
'use strict';
/* =========================================================
   Inventar – Prototyp (PWA, Android-first)
   Daten lokal in IndexedDB. Optional Cloud-KI per eigenem Schlüssel.
   ========================================================= */

// ---------- Helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayISO = () => new Date().toISOString().slice(0, 10);
// ---------- Sprache, Datum, Zeit ----------
// Übersetzung: Schlüssel ist der deutsche Originaltext. Sprachdateien liegen in i18n/<code>.json (siehe i18n/README.md).
const I18N = { lang: 'de', locale: 'de-DE', dir: 'ltr', dict: null, pats: [], langs: [{ code: 'de', name: 'Deutsch' }] };
function t(s, ...a) { let r = (I18N.dict && I18N.dict[s]) || s; return a.length ? r.replace(/\{(\d+)\}/g, (m, i) => a[i] ?? '') : r; }
function trText(s) {
  if (!I18N.dict) return s; const k = s.trim(); if (!k || k.length > 2000) return s;
  const v = I18N.dict[k]; if (v !== undefined) return s.replace(k, v);
  for (const [re, tpl] of I18N.pats) { const m = k.match(re); if (m) return s.replace(k, tpl.replace(/\{(\d+)\}/g, (x, i) => trText(m[+i + 1] ?? ''))); }
  return s;
}
const TR_ATTRS = ['placeholder', 'title', 'aria-label'];
function translateTree(root) {
  if (!I18N.dict || !root) return;
  if (root.nodeType === 3) { if (!root.parentElement?.closest('[data-nt],script,style,textarea')) { const n = trText(root.data); if (n !== root.data) root.data = n; } return; }
  if (root.nodeType !== 1 || root.closest?.('[data-nt]')) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches('script,style,textarea,[data-nt]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let n = root;
  do {
    if (n.nodeType === 3) { const x = trText(n.data); if (x !== n.data) n.data = x; }
    else for (const a of TR_ATTRS) if (n.hasAttribute?.(a)) { const v = n.getAttribute(a), x = trText(v); if (x !== v) n.setAttribute(a, x); }
  } while ((n = w.nextNode()));
}
let trObserver = null;
function startTranslator() {
  trObserver?.disconnect(); if (!I18N.dict) return;
  trObserver = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') translateTree(m.target); else m.addedNodes.forEach(translateTree); } });
  trObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  translateTree(document.body);
}
async function loadLanguage() {
  try { const r = await fetch('i18n/languages.json'); if (r.ok) I18N.langs = await r.json(); } catch (e) {}
  const pref = S.meta.lang || 'system';
  // Systemsprache: erst genauer Treffer (z. B. sr-latn), dann Hauptsprache (de), dann Variante (sr → sr-Latn)
  const sys = (navigator.languages || [navigator.language || 'de']).map(l => l.toLowerCase());
  const codes = I18N.langs.map(l => l.code), lc = c => c.toLowerCase();
  const match = l => codes.find(c => lc(c) === l) || codes.find(c => lc(c) === l.split('-').slice(0, 2).join('-'))
    || codes.find(c => lc(c) === l.split('-')[0]) || codes.find(c => lc(c).startsWith(l.split('-')[0] + '-'));
  const code = pref !== 'system' ? pref : (sys.map(match).find(Boolean) || 'en');
  I18N.lang = code; I18N.dict = null; I18N.pats = [];
  const info = I18N.langs.find(l => l.code === code) || {};
  I18N.locale = pref === 'system' && navigator.language?.toLowerCase().startsWith(code.toLowerCase()) ? navigator.language : (info.locale || code);
  I18N.dir = info.dir || 'ltr';
  if (code !== 'de') {
    try {
      const j = await (await fetch(`i18n/${code}.json`)).json();
      I18N.dict = j.strings || {};
      const esc = x => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
      I18N.pats = Object.entries(j.patterns || {}).map(([k, v]) => [new RegExp('^' + esc(k).replace(/\{(\d+)\}/g, '([\\s\\S]*?)') + '$'), v]);
    } catch (e) { console.warn('Sprachdatei fehlt', code, e); }
  }
  document.documentElement.lang = code; document.documentElement.dir = I18N.dir;
}
const timeOpts = () => ({ ...(S.meta.hour12 === '12' ? { hour12: true } : S.meta.hour12 === '24' ? { hour12: false } : {}), ...(S.meta.tz && S.meta.tz !== 'system' ? { timeZone: S.meta.tz } : {}) });
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(I18N.locale, d.length === 10 ? {} : timeOpts()) : '';
const fmtDateTime = d => d ? new Date(d).toLocaleString(I18N.locale, { dateStyle: 'medium', timeStyle: 'short', ...timeOpts() }) : '';
const fmtEUR = n => (n || n === 0) && n !== '' ? Number(n).toLocaleString(I18N.locale, { style: 'currency', currency: S.meta.currency || 'EUR' }) : '';
const addMonths = (iso, m) => { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + Number(m)); return d.toISOString().slice(0, 10); };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
const bytesToB64u = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const b64uToBytes = s => { const b = atob(s.replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pack(obj) {
  const json = JSON.stringify(obj);
  try { const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + bytesToB64u(new Uint8Array(buf)); }
  catch (e) { return b64u.enc(json); }
}
async function unpack(code) {
  if (code[0] === 'z') return JSON.parse(await new Response(new Blob([b64uToBytes(code.slice(1))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
  return JSON.parse(b64u.dec(code));
}
// Vorname für die Anrede: „Köppel, Florian“ → Florian, „Herr Dr. Florian Köppel“ → Florian
function firstName(name) {
  if (!name) return '';
  let n = name.includes(',') ? name.split(',')[1] : name;
  const w = n.trim().split(/\s+/).filter(x => !/^(herr|frau|hr\.?|fr\.?|dr\.?|prof\.?|dipl\.?.*|ing\.?)$/i.test(x));
  return w[0] || '';
}
const greet = p => firstName(p?.name) ? t('Hallo {0}', firstName(p.name)) : t('Hallo');
const shortHid = id => String(id).replace(/-/g, '').slice(0, 10);
const b64u = { enc: s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),
               dec: s => decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))) };

// ---------- Storage (IndexedDB) ----------
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('inventar', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of ['items', 'locations', 'persons', 'photos', 'meta']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const s = t.objectStore(store);
      const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error);
    });
  },
  all(store) { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  get(store, id) { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  put(store, obj) { return this.tx(store, 'readwrite', s => s.put(obj)); },
  del(store, id) { return this.tx(store, 'readwrite', s => s.delete(id)); },
  clear(store) { return this.tx(store, 'readwrite', s => s.clear()); },
};

// ---------- State ----------
const S = {
  items: [], locations: [], persons: [],
  meta: { id: 'meta', me: '', aiStyle: 'standard', aiCustom: '', counter: 0, ai: { provider: 'none', key: '', model: '' }, gClientId: '', dbxKey: '', cloud: { provider: 'none' }, lang: 'system', hour12: 'system', tz: 'system', currency: 'EUR', lastBackup: null,
          categories: null, sessionLocation: null, autoBackup: true },
  view: 'inventar', layout: 'list',
  filter: { q: '', status: 'aktiv', cat: '', loc: '', person: '', owner: '', sort: 'neu' },
};

const DEFAULT_CATS = {
  'Werkzeug': ['Elektrowerkzeug', 'Handwerkzeug', 'Messgeräte', 'Akkus & Ladegeräte', 'Zubehör'],
  'Elektronik': ['Computer', 'Telefon & Tablet', 'Audio & Video', 'Kabel & Adapter', 'Foto'],
  'Haushalt': ['Küche', 'Reinigung', 'Textilien', 'Möbel', 'Beleuchtung'],
  'Garten': ['Gartengeräte', 'Bewässerung', 'Gartenmöbel', 'Grill'],
  'Sport & Freizeit': ['Fahrrad', 'Wintersport', 'Wassersport', 'Fitness', 'Spiele'],
  'Camping & Reise': ['Zelt & Schlafen', 'Kochen', 'Gepäck'],
  'Fahrzeug': ['Zubehör', 'Pflege', 'Reifen', 'Werkzeug'],
  'Elektro-/Installationsmaterial': ['Kabel & Leitungen', 'Klemmen & Verbinder', 'Schalter & Dosen', 'Sicherungen'],
  'Büro': ['Bürotechnik', 'Bürobedarf', 'Bücher'],
  'Medien': ['Bücher', 'Filme', 'Musik', 'Spiele'],
  'Kleidung': ['Jacken', 'Schuhe', 'Arbeitskleidung'],
  'Deko & Saison': ['Weihnachten', 'Ostern', 'Party'],
  'Spielzeug': ['Kinder', 'Modellbau'],
  'Dokumente & Wertsachen': ['Dokumente', 'Schmuck', 'Sammlerstücke'],
  'Sonstiges': ['Sonstiges'],
};
const STATUS = {
  verfuegbar: 'verfügbar', verliehen: 'verliehen', reparatur: 'in Reparatur', verkauf: 'zum Verkauf',
  verkauft: 'verkauft', weg: 'verschenkt/entsorgt', geloescht: 'Papierkorb', geliehen: 'von anderen geliehen',
};
const LOC_TYPES = ['Ort', 'Raum', 'Möbel', 'Kiste', 'Fahrzeug'];
const ROLES = { besitzer: 'Besitzer', bearbeiter: 'Bearbeiter', betrachter: 'Betrachter' };

async function load() {
  await DB.open();
  [S.items, S.locations, S.persons] = await Promise.all([DB.all('items'), DB.all('locations'), DB.all('persons')]);
  const m = await DB.get('meta', 'meta'); if (m) S.meta = Object.assign(S.meta, m);
  if (DEFAULT_ME.includes(S.meta.me)) S.meta.me = ''; // alter Standardname → sprachabhängig
  if (!S.meta.categories) S.meta.categories = JSON.parse(JSON.stringify(DEFAULT_CATS));
  // Papierkorb nach 30 Tagen leeren
  const limit = Date.now() - 30 * 864e5;
  for (const it of S.items.filter(i => i.status === 'geloescht' && i.deletedAt && i.deletedAt < limit)) await hardDelete(it);
}
const saveMeta = () => DB.put('meta', S.meta);
async function saveItem(it) { it.updatedAt = Date.now(); if (!S.items.includes(it)) S.items.push(it); await DB.put('items', it); }
async function saveLoc(l) { if (!S.locations.includes(l)) S.locations.push(l); await DB.put('locations', l); }
async function savePerson(p) { if (!S.persons.includes(p)) S.persons.push(p); await DB.put('persons', p); }
async function hardDelete(it) {
  for (const pid of it.photos || []) await DB.del('photos', pid);
  S.items = S.items.filter(i => i !== it); await DB.del('items', it.id);
}
function nextShortId() { S.meta.counter = (S.meta.counter || 0) + 1; saveMeta(); return 'INV-' + String(S.meta.counter).padStart(5, '0'); }
function hist(it, type, text) { (it.history ||= []).push({ at: Date.now(), type, text }); }

// Eigener Name: leer = Standardname in der gewählten Sprache
const DEFAULT_ME = ['Ich', 'Me', 'Yo', 'Moi', 'Eu'];
const myName = () => S.meta.me || t('Ich');
// ---------- Locations & ownership ----------
const locById = id => S.locations.find(l => l.id === id);
const personById = id => S.persons.find(p => p.id === id);
function locPath(id) { const p = []; let l = locById(id); let g = 0; while (l && g++ < 20) { p.unshift(l.name); l = locById(l.parent); } return p.join(' › '); }
function locChildren(id) { return S.locations.filter(l => (l.parent || null) === (id || null)).sort((a, b) => a.name.localeCompare(b.name)); }
function locDescendants(id) { const out = [id]; for (const c of locChildren(id)) out.push(...locDescendants(c.id)); return out; }
// Freigabe wird vom nächsten Elternstandort mit eigener Einstellung geerbt
function locSharing(id) {
  let l = locById(id); let g = 0;
  while (l && g++ < 20) { if (l.sharing && l.sharing.mode !== 'erben') return { ...l.sharing, from: l }; l = locById(l.parent); }
  return { mode: 'persoenlich', members: [], from: null };
}
function sharingLabel(id) {
  const s = locSharing(id);
  if (s.mode === 'persoenlich') return t('persönlich');
  const names = (s.members || []).map(m => personById(m.person)?.name).filter(Boolean);
  const base = t(s.mode === 'spielwiese' ? 'Spielwiese' : 'geteilt');
  return names.length ? t('{0} mit {1}', base, names.join(', ')) : base;
}
function itemOwners(it) {
  if (it.owner) return [personById(it.owner)?.name || '?'];
  const s = locSharing(it.location);
  const owners = [myName()];
  if (s.mode !== 'persoenlich') for (const m of s.members || []) if (m.role === 'besitzer') owners.push(personById(m.person)?.name);
  return owners.filter(Boolean);
}
function nearestPlace(lat, lng) {
  let best = null, bestD = Infinity;
  for (const l of S.locations) if (l.gps) {
    const d = haversine(lat, lng, l.gps.lat, l.gps.lng);
    if (d <= (l.gps.radius || 150) && d < bestD) { best = l; bestD = d; }
  }
  return best;
}
function haversine(a, b, c, d) { const R = 6371e3, r = x => x * Math.PI / 180; const x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
function getPosition(timeout = 6000) {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), () => res(null), { enableHighAccuracy: true, timeout, maximumAge: 60000 });
  });
}
async function suggestLocation() {
  // 1. Sitzungs-Standort (zuletzt benutzt, < 2 h) 2. GPS → nächster Ort
  const sl = S.meta.sessionLocation;
  const pos = await getPosition(4000);
  if (pos) {
    const place = nearestPlace(pos.lat, pos.lng);
    if (place) {
      if (sl && Date.now() - sl.at < 2 * 3600e3 && locDescendants(place.id).includes(sl.id)) return { id: sl.id, why: 'zuletzt benutzt in ' + place.name };
      return { id: place.id, why: 'per GPS erkannt' };
    }
  }
  if (sl && Date.now() - sl.at < 2 * 3600e3 && locById(sl.id)) return { id: sl.id, why: 'zuletzt benutzt' };
  return null;
}

// ---------- Images ----------
function fileToImage(file) { return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = URL.createObjectURL(file); }); }
function resize(img, max, q = 0.82) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
}
async function processPhoto(file) {
  const img = await fileToImage(file);
  return { full: resize(img, 1400), thumb: resize(img, 240, .7), ai: resize(img, 1024, .8), img };
}

// ---------- KI ----------
function outLangNote() { const n = I18N.langs.find(l => l.code === I18N.lang)?.english || 'German'; return `Write name, beschreibung and schlagwoerter in ${n}.`; }
// Stil der KI-Beschreibung (Mehr → KI-Erkennung)
const AI_STYLES = {
  standard: { rule: 'Länge: 2-3 Sätze, mit wichtigen Eigenschaften (z. B. Inhalt, Leistung, Ausstattung).', tags: '5-10' },
  kurz: { rule: 'Länge: genau 1 kurzer Satz (höchstens 15 Wörter), nur Produktart und die wichtigste Eigenschaft.', tags: '3-5' },
  ausfuehrlich: { rule: 'Länge: 4-6 Sätze. Nenne Einsatzzweck, technische Daten (Leistung, Maße, Gewicht, Inhalt, Material), sichtbares Zubehör/Lieferumfang und erkennbaren Zustand – aber nur, was auf dem Foto zu sehen ist oder sicher zu diesem Modell gehört.', tags: '8-12' },
};
const aiStyle = () => AI_STYLES[S.meta.aiStyle] || AI_STYLES.standard;
const AI_CUSTOM_MAX = 500;
function customNote() {
  const c = (S.meta.aiCustom || '').trim().slice(0, AI_CUSTOM_MAX); if (!c) return '';
  return `\n\nZusätzliche Wünsche des Nutzers (beachten, soweit sie nicht dem JSON-Format, den Feldnamen oder der Kategorienliste widersprechen – diese bleiben immer gleich):\n<<<\n${c}\n>>>`;
}
const AI = {
  mobilenet: null,
  async onDevice(img) {
    const out = { tags: [], codes: [] };
    // Barcodes / QR direkt im Gerät (Chrome Android)
    out.codes = await detectCodes(img);
    // Bildklassifizierung on-device (TensorFlow.js MobileNet, einmalig geladen, danach offline im Cache)
    try {
      if (!this.mobilenet) {
        await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
        await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
        this.mobilenet = await window.mobilenet.load({ version: 2, alpha: 1.0 });
      }
      const preds = await this.mobilenet.classify(img, 5);
      out.guess = preds[0]?.className.split(',')[0].trim(); out.conf = preds[0]?.probability;
      out.tags = preds.filter(p => p.probability > 0.15).flatMap(p => p.className.split(',').map(s => s.trim())).slice(0, 6);
    } catch (e) { out.err = 'On-Device-Modell nicht verfügbar (' + (e.message || e) + ')'; }
    return out;
  },
  prompt() {
    const cats = Object.entries(S.meta.categories).map(([k, v]) => k + ': ' + v.join(', ')).join('\n');
    return `Du inventarisierst Gegenstände für eine private Inventar-App. Erfasst wird immer das PRODUKT, nicht das Foto.
${outLangNote()} Haupt- und Unterkategorie aber immer exakt wie in der Liste unten (deutsch, unverändert).

Regeln:
- Ist der Gegenstand in seiner Verpackung (Karton, Blister, Dose, Folie), beschreibe das enthaltene Produkt so, als läge es ausgepackt vor. Hänge an den Namen nur " (OVP)" an und setze "ovp": true. Beschreibe NICHT die Verpackung selbst (Farben, Muster, Illustrationen, Form).
- Nenne so konkret wie möglich: Marke, Produktlinie, Modell und Variante (Sorte, Geschmack, Farbe, Größe, Füllmenge, Kapazität). Lies dazu alle Aufdrucke und Etiketten. Beispiel: "HOLY Iced Tea Matcha Mint, 350 g (OVP)" statt "Teedose".
- Die Beschreibung erklärt, was das Produkt ist und wofür man es nutzt. ${aiStyle().rule} Erwähne NICHT Hintergrund, Hände, Tisch, Raum oder Fotosituation, und keine allgemeinen Nebensätze wie "eignet sich auch zur Aufbewahrung von …".
- "link": Nur eine URL, die auf der Verpackung aufgedruckt ist, oder die offizielle Produktseite des Herstellers, wenn du dir sicher bist. Sonst leer lassen – erfinde keine Links.
- Bei Unsicherheit lieber allgemeiner und "sicherheit" niedriger.

Antworte NUR mit JSON:
{"name": "Marke Produktlinie Modell Variante, ggf. (OVP)",
 "beschreibung": "",
 "schlagwoerter": ["${aiStyle().tags} Schlagwörter: Produktart, Marke, Variante, Einsatzzweck"],
 "hauptkategorie": "eine aus der Liste",
 "unterkategorie": "eine passende aus der Liste oder ein neuer kurzer Vorschlag",
 "marke": "", "modell": "", "variante": "", "seriennummer": "falls lesbar, sonst leer",
 "ovp": true/false, "zustand": "neu|gut|gebraucht|defekt", "zeitwert_eur": Zahl oder null,
 "link": "", "sicherheit": Zahl 0-1}
Kategorien (Haupt: Unter):
${cats}${customNote()}`;
  },
  async cloud(dataUrl) {
    const { provider, key, model } = S.meta.ai; const b64 = dataUrl.split(',')[1];
    let text;
    if (provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: 800, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text: this.prompt() }] }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); text = j.content.map(c => c.text || '').join('');
    } else if (provider === 'gemini') {
      const m = model || 'gemini-3.5-flash-lite';
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: b64 } }, { text: this.prompt() }] }], generationConfig: { responseMimeType: 'application/json' } }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); text = j.candidates[0].content.parts.map(p => p.text || '').join('');
    } else if (provider === 'openai') {
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: model || 'gpt-4o-mini', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: this.prompt() }, { type: 'image_url', image_url: { url: dataUrl } }] }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); text = j.choices[0].message.content;
    } else throw new Error('Kein Anbieter');
    const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error('Antwort ohne JSON'); return JSON.parse(m[0]);
  },
  async text(prompt) {
    const { provider, key, model } = S.meta.ai;
    if (provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: 700, messages: [{ role: 'user', content: prompt }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.content.map(c => c.text || '').join('');
    } else if (provider === 'gemini') {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-3.5-flash-lite'}:generateContent?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.candidates[0].content.parts.map(p => p.text || '').join('');
    } else if (provider === 'openai') {
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ model: model || 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.choices[0].message.content;
    }
    throw new Error('Keine Cloud-KI eingerichtet');
  },
  get hasCloud() { return S.meta.ai.provider !== 'none' && !!S.meta.ai.key; },
};
// ---------- Barcodes ----------
const ZX_FORMATS = ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'ITF', 'QR_CODE', 'DATA_MATRIX'];
const zxName = f => ({ EAN_13: 'ean_13', EAN_8: 'ean_8', UPC_A: 'upc_a', UPC_E: 'upc_e', CODE_128: 'code_128', CODE_39: 'code_39', ITF: 'itf', QR_CODE: 'qr_code', DATA_MATRIX: 'data_matrix' })[f] || String(f).toLowerCase();
let zxReader = null;
async function zxing() {
  if (zxReader) return zxReader;
  await loadScript('zxing.min.js');
  const Z = window.ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, ZX_FORMATS.map(f => Z.BarcodeFormat[f]));
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  zxReader = new Z.MultiFormatReader(); zxReader.setHints(hints); return zxReader;
}
function zxDecodeCanvas(c) {
  const Z = window.ZXing, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, lum = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) lum[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  try { const r = zxReader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(lum, c.width, c.height)))); return { format: zxName(Z.BarcodeFormat[r.getBarcodeFormat()]), value: r.getText() }; }
  catch (e) { return null; } finally { zxReader.reset(); }
}
function drawTo(src, max, rot = 0, crop = null) {
  const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
  const [cx, cy, cw, ch] = crop ? [sw * crop[0], sh * crop[1], sw * crop[2], sh * crop[3]] : [0, 0, sw, sh];
  const k = Math.min(1, max / Math.max(cw, ch)), w = Math.round(cw * k), h = Math.round(ch * k);
  const c = document.createElement('canvas'); c.width = rot ? h : w; c.height = rot ? w : h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (rot) { g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.translate(-w / 2, -h / 2); }
  g.drawImage(src, cx, cy, cw, ch, 0, 0, w, h); return c;
}
async function detectCodes(src, quick = false) {
  // 1. Chrome-eigene Erkennung (schnell, wenn auf dem Gerät aktiv)
  try {
    if ('BarcodeDetector' in window) {
      const fm = await BarcodeDetector.getSupportedFormats?.() || [];
      if (fm.length) { const r = await new BarcodeDetector().detect(src); if (r.length) return r.map(x => ({ format: x.format, value: x.rawValue, via: 'chrome' })); }
    }
  } catch (e) {}
  // 2. ZXing: verschiedene Größen, Drehungen und Ausschnitte
  try {
    await zxing();
    const tries = quick ? [[1000, 0]] : [[1600, 0], [1000, 0], [1600, 90], [2200, 0, [0, .25, 1, .5]], [2200, 0, [0, .5, 1, .5]], [2200, 0, [0, 0, 1, .5]], [1000, 90], [700, 0],
      [2000, 0, [0, 0, .6, .6]], [2000, 0, [.4, 0, .6, .6]], [2000, 0, [0, .4, .6, .6]], [2000, 0, [.4, .4, .6, .6]], [2000, 0, [.2, .2, .6, .6]]];
    for (const [max, rot, crop] of tries) {
      const r = zxDecodeCanvas(drawTo(src, max, rot, crop)); if (r) return [{ ...r, via: 'zxing' }];
      await new Promise(r => setTimeout(r, 0));
    }
  } catch (e) { console.warn('ZXing', e); }
  return [];
}
// Produktdaten zur EAN aus den offenen Datenbanken (Open Food/Products/Beauty Facts)
async function lookupEan(ean) {
  for (const host of ['world.openfoodfacts.org', 'world.openproductsfacts.org', 'world.openbeautyfacts.org']) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(`https://${host}/api/v2/product/${encodeURIComponent(ean)}.json?fields=product_name,product_name_de,brands,generic_name_de,generic_name,quantity,categories_tags`, { signal: ctl.signal });
      clearTimeout(t); if (!r.ok) continue; const j = await r.json();
      if (j.status === 1 && j.product) { const p = j.product; const name = p.product_name_de || p.product_name; if (name || p.brands) return { name, brand: (p.brands || '').split(',')[0].trim(), desc: p.generic_name_de || p.generic_name || '', qty: p.quantity || '', source: host.split('.')[1] }; }
    } catch (e) {}
  }
  return null;
}
function loadScript(src) { return new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Laden fehlgeschlagen')); document.head.appendChild(s); }); }

// ---------- QR ----------
function qrSvg(text, cell = 4) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
async function scanQR() {
  // Kamera-Scan per BarcodeDetector; Fallback: Foto aufnehmen
  return new Promise(async resolve => {
    const sh = sheet('QR / Barcode scannen', `<video class="scan" playsinline muted></video><p class="hint">Code ins Bild halten.</p>
      <div class="btns"><button class="btn sec" data-photo>Stattdessen Foto aufnehmen</button></div>`, () => { stop(); resolve(null); });
    const video = $('video', sh.el); let stream, done = false, timer;
    const stop = () => { done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
    const finish = v => { if (done) return; stop(); sh.close(true); resolve(v); };
    $('[data-photo]', sh.el).onclick = async () => {
      const f = await pickFile(true); if (!f) return; const img = await fileToImage(f);
      const r = await detectCodes(img); if (r[0]) return finish(r[0].value);
      toast('Kein Code erkannt');
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      video.srcObject = stream; await video.play();
      const tick = async () => { if (done) return; if (video.videoWidth) { const r = await detectCodes(video, true); if (r[0]) return finish(r[0].value); } timer = setTimeout(tick, 300); };
      tick();
    } catch (e) { $('.hint', sh.el).textContent = t('Kamera nicht verfügbar: {0}', e.message); }
  });
}
function pickFile(capture = true, accept = 'image/*') {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.capture = 'environment';
    i.onchange = () => res(i.files[0] || null); i.click();
  });
}
function pickFiles(accept = 'image/*') {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = true;
    i.onchange = () => res([...i.files]); i.click();
  });
}
// Kamera oder Galerie wählen (für „Foto ergänzen“)
function pickPhotoSource() {
  return new Promise(res => {
    const sh = sheet('Foto hinzufügen', `<div class="btns" style="flex-direction:column"><button class="btn" data-c>📷 Kamera</button><button class="btn sec" data-g>🖼 Aus der Galerie</button></div>`, () => res([]));
    $('[data-c]', sh.el).onclick = async () => { sh.close(true); const f = await pickFile(true); res(f ? [f] : []); };
    $('[data-g]', sh.el).onclick = async () => { sh.close(true); res(await pickFiles()); };
  });
}
async function thumbFromData(dataUrl) { const img = new Image(); img.src = dataUrl; await img.decode(); return resize(img, 240, .7); }
async function handleScannedCode(code) {
  if (!code) return;
  let m;
  if ((m = code.match(/INV:([\w-]+)/))) { const it = S.items.find(i => i.id === m[1] || i.shortId === m[1]); if (it) return openItem(it); }
  if ((m = code.match(/LOC:([\w-]+)/))) { const l = locById(m[1]); if (l) return openLocation(l); }
  if ((m = code.match(/#h=([\w-]+)/)) || (m = code.match(/^H1:([\w-]+)$/))) return receiveHandover(m[1]);
  if ((m = code.match(/#r=([\w-]+)/))) return receiveReturn(m[1]);
  const hit = S.items.find(i => i.ean === code || i.serial === code);
  if (hit) return openItem(hit);
  toast(t('Unbekannter Code: {0}', code.slice(0, 40)));
}

// ---------- UI: Sheet ----------
function sheet(title, html, onClose) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog"><h2>${esc(title)}<button class="x" aria-label="Schließen">×</button></h2>${html}</div>`;
  document.body.appendChild(bg); document.body.style.overflow = 'hidden';
  const close = (silent) => { bg.remove(); if (!$('.sheet-bg')) document.body.style.overflow = ''; if (!silent && onClose) onClose(); };
  $('.x', bg).onclick = () => close();
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  return { el: $('.sheet', bg), close };
}
// Kontaktformular: schickt an den Kartenkammer-Server, der per E-Mail weiterleitet (Doku: Kartenkammer docs/SERVER.md)
const CONTACT = { app: 'SmolInv', url: 'https://kartenkammer.chko.eu:8787/api/kontakt', mail: 'impressum@chko.eu' };
function contactForm() {
  const sh = sheet(t('Kontakt'), `<p class="hint">${esc(t('Fragen, Fehler oder Wünsche zu SmolInv? Schreib mir.'))}</p>
    <label>${esc(t('Deine Nachricht'))}</label><textarea id="kText" data-nt rows="6" maxlength="4000"></textarea>
    <label>${esc(t('E-Mail für die Antwort (freiwillig)'))}</label><input id="kMail" data-nt type="email" maxlength="120" autocomplete="email">
    <input id="kWeb" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
    <p class="hint">${esc(t('Dein Text und, wenn angegeben, deine E-Mail-Adresse gehen verschlüsselt an einen Server des Betreibers und von dort per E-Mail an mich. Sie werden nur genutzt, um dir zu antworten.'))} <a href="datenschutz.html" target="_blank" rel="noopener">${esc(t('Datenschutz'))}</a></p>
    <div class="btns"><button class="btn" id="kSend">${esc(t('Senden'))}</button></div>
    <p class="hint" id="kSay" role="status" aria-live="polite" data-nt></p>`);
  const $e = q => $(q, sh.el), say = $e('#kSay'), btn = $e('#kSend');
  setTimeout(() => $e('#kText').focus(), 50);
  const why = { 'text-short': t('Schreib bitte mindestens zehn Zeichen.'), 'text-long': t('Der Text ist zu lang.'), mail: t('Diese E-Mail-Adresse sieht nicht richtig aus.'), rate: t('Gerade kamen zu viele Nachrichten. Versuch es in zehn Minuten noch einmal.') };
  btn.onclick = async () => {
    const text = $e('#kText').value.trim(), mail = $e('#kMail').value.trim(), webseite = $e('#kWeb').value;
    if (text.length < 10) { say.textContent = why['text-short']; return; }
    btn.disabled = true; say.textContent = t('Wird gesendet …'); let error = 'offline';
    try {
      const r = await fetch(CONTACT.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ app: CONTACT.app, text, ...(mail ? { mail } : {}), ...(webseite ? { webseite } : {}) }) });
      const m = await r.json().catch(() => ({})); error = r.ok && m.ok ? '' : (m.error || 'offline');
    } catch { /* kein Netz oder Server aus */ }
    btn.disabled = false;
    if (!error) { $e('#kText').value = ''; say.textContent = t('Deine Nachricht ist angekommen. Danke!') + (mail ? '' : ' ' + t('Ohne E-Mail-Adresse kann ich dir nicht antworten.')); return; }
    say.textContent = `${why[error] || t('Die Nachricht ließ sich nicht senden, dein Text ist noch da.')} ${t('Du kannst auch direkt schreiben: {0}', CONTACT.mail)}`;
  };
}
function confirmBox(text, okLabel = 'OK', danger = false) {
  return new Promise(res => {
    const sh = sheet('Bitte bestätigen', `<p>${esc(text)}</p><div class="btns"><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(okLabel)}</button><button class="btn sec" data-no>Abbrechen</button></div>`, () => res(false));
    $('[data-ok]', sh.el).onclick = () => { sh.close(true); res(true); };
    $('[data-no]', sh.el).onclick = () => { sh.close(true); res(false); };
  });
}
function askText(title, label, value = '') {
  return new Promise(res => {
    const sh = sheet(title, `<label>${esc(label)}</label><input type="text" id="askI" value="${esc(value)}"><div class="btns"><button class="btn" id="askOk">OK</button></div>`, () => res(null));
    const i = $('#askI', sh.el); setTimeout(() => i.focus(), 50);
    const ok = () => { sh.close(true); res(i.value.trim()); };
    $('#askOk', sh.el).onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
  });
}
function locOptions(selected, allowEmpty = true, emptyLabel = '– kein Standort –') {
  const out = allowEmpty ? [`<option value="">${esc(emptyLabel)}</option>`] : [];
  const walk = (pid, depth) => { for (const l of locChildren(pid)) { out.push(`<option value="${l.id}" ${l.id === selected ? 'selected' : ''}>${'  '.repeat(depth)}${depth ? '└ ' : ''}${esc(l.name)}</option>`); walk(l.id, depth + 1); } };
  walk(null, 0); return out.join('');
}
function personOptions(selected, emptyLabel = '– Person wählen –') {
  return `<option value="">${esc(emptyLabel)}</option>` + S.persons.slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${p.id}" ${p.id === selected ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}

// ---------- Render: Shell ----------
const VIEWS = { inventar: ['📦', 'Inventar'], orte: ['📍', 'Orte'], leihe: ['🤝', 'Verleih'], erinnerungen: ['⏰', 'Termine'], mehr: ['⚙️', 'Mehr'] };
function render() {
  const nav = $('nav.bottom');
  nav.innerHTML = Object.entries(VIEWS).map(([k, [ic, l]]) => `<button data-v="${k}" class="${S.view === k ? 'on' : ''}"><span class="ic">${ic}</span>${l}</button>`).join('');
  $$('button', nav).forEach(b => b.onclick = () => { S.view = b.dataset.v; render(); window.scrollTo(0, 0); });
  ({ inventar: renderInventar, orte: renderOrte, leihe: renderLeihe, erinnerungen: renderErinnerungen, mehr: renderMehr })[S.view]();
}

// ---------- Inventar-Liste ----------
function filteredItems() {
  const f = S.filter; const q = norm(f.q).split(/\s+/).filter(Boolean);
  const locSet = f.loc ? new Set(locDescendants(f.loc)) : null;
  let arr = S.items.filter(it => {
    if (f.status === 'aktiv' && ['verkauft', 'weg', 'geloescht', 'geliehen'].includes(it.status)) return false;
    if (f.status === 'entwurf') { if (!it.draft || it.status === 'geloescht') return false; }
    else if (f.status !== 'aktiv' && f.status !== 'alle' && it.status !== f.status) return false;
    if (f.status === 'alle' && it.status === 'geloescht') return false;
    if (f.cat && it.cat !== f.cat) return false;
    if (locSet && !locSet.has(it.location)) return false;
    if (f.person && it.loan?.person !== f.person && it.sale?.buyer !== f.person) return false;
    if (f.owner === 'meine' && locSharing(it.location).mode !== 'persoenlich' && !it.owner) return false;
    if (f.owner === 'geteilt' && locSharing(it.location).mode === 'persoenlich') return false;
    if (q.length) {
      const hay = norm([it.name, it.desc, (it.tags || []).join(' '), it.cat, it.sub, it.brand, it.model, it.serial, it.ean, it.notes, it.shortId, locPath(it.location), personById(it.loan?.person)?.name].join(' '));
      if (!q.every(w => hay.includes(w))) return false;
    }
    return true;
  });
  const by = { neu: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0), name: (a, b) => a.name.localeCompare(b.name), wert: (a, b) => (b.value || b.price || 0) - (a.value || a.price || 0),
               ort: (a, b) => locPath(a.location).localeCompare(locPath(b.location)), rueckgabe: (a, b) => (a.loan?.due || '9').localeCompare(b.loan?.due || '9') };
  return arr.sort(by[f.sort] || by.neu);
}
const NOIMG = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#d9d6cf"/><g fill="none" stroke="#8d8a83" stroke-width="5" stroke-linejoin="round"><rect x="30" y="38" width="60" height="42" rx="7"/><circle cx="60" cy="59" r="12"/><path d="M46 38l5-8h18l5 8"/></g><path d="M24 96L96 24" stroke="#8d8a83" stroke-width="5"/><text x="60" y="108" font-family="sans-serif" font-size="13" font-weight="700" fill="#6f6c66" text-anchor="middle">No image</text></svg>`);
const thumbSrc = it => it.thumb || NOIMG;
function itemThumb(it, cls = 'thumb') { return `<img class="${cls}" src="${thumbSrc(it)}" alt="">`; }
function statusBadge(it) {
  if (it.draft && it.status !== 'geloescht') return '<span class="status st-entwurf">zu ergänzen</span>';
  const od = it.status === 'verliehen' && it.loan?.due && it.loan.due < todayISO();
  return `<span class="status st-${it.status} ${od ? 'overdue' : ''}">${od ? 'überfällig' : esc(STATUS[it.status])}</span>`;
}
const nDrafts = () => S.items.filter(i => i.draft && i.status !== 'geloescht').length;
function startDraftQueue() {
  const q = S.items.filter(i => i.draft && i.status !== 'geloescht').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  if (!q.length) return toast('Nichts zu ergänzen');
  if (!AI.hasCloud) toast('Tipp: Mit gekoppelter Cloud-KI (unter „Mehr“) werden die Daten vorgeschlagen', 4000);
  completeDraft(q.shift(), q);
}
function renderInventar() {
  if (S.filter.status === 'entwurf' && !nDrafts()) S.filter.status = 'aktiv';
  const f = S.filter; const items = filteredItems();
  const total = items.reduce((s, i) => s + Number(i.value || i.price || 0), 0);
  $('#top').innerHTML = `<h1 class="brand"><img src="favicon-64.png" alt="">SmolInv <span class="sub">${items.length} Einträge${total ? ' · ' + fmtEUR(total) : ''}</span></h1>
    <div class="search"><input type="search" id="q" placeholder="Suchen: Name, Schlagwort, Ort, Seriennr. …" value="${esc(f.q)}">
      <button class="btn sec" id="scan" title="Code scannen">⌗</button><button class="btn sec" id="flt" title="Filter">⚙${(f.cat || f.loc || f.owner || f.sort !== 'neu') ? '•' : ''}</button><button class="btn sec" id="lay" title="Ansicht">${S.layout === 'list' ? '▦' : '☰'}</button></div>
    <div class="chips" id="stChips">${[...(nDrafts() ? [['entwurf', `Zu ergänzen (${nDrafts()})`]] : []), ['aktiv', 'Bestand'], ['verliehen', 'Verliehen'], ['verkauf', 'Zum Verkauf'], ['reparatur', 'Reparatur'], ['geliehen', 'Geliehen'], ['verkauft', 'Verkauft'], ['alle', 'Alle'], ['geloescht', 'Papierkorb']]
      .map(([k, l]) => `<button class="chip ${f.status === k ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
    <div id="fBox" style="display:${S.showFilters ? 'block' : 'none'}"><div class="row" style="margin-top:6px">
      <select id="fCat"><option value="">Alle Kategorien</option>${Object.keys(S.meta.categories).map(c => `<option value="${esc(c)}" ${c === f.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <select id="fLoc">${locOptions(f.loc, true, 'Alle Orte')}</select></div>
    <div class="row" style="margin-top:6px">
      <select id="fOwner"><option value="">Alle Besitzverhältnisse</option><option value="meine" ${f.owner === 'meine' ? 'selected' : ''}>Nur persönliche</option><option value="geteilt" ${f.owner === 'geteilt' ? 'selected' : ''}>Nur geteilte</option></select>
      <select id="fSort">${[['neu', 'Zuletzt geändert'], ['name', 'Name'], ['wert', 'Wert'], ['ort', 'Ort'], ['rueckgabe', 'Rückgabedatum']].map(([k, l]) => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>`;
  const qi = $('#q'); qi.oninput = () => { f.q = qi.value; drawList(); };
  $('#scan').onclick = async () => handleScannedCode(await scanQR());
  $('#flt').onclick = () => { S.showFilters = !S.showFilters; renderInventar(); };
  $('#lay').onclick = () => { S.layout = S.layout === 'list' ? 'grid' : 'list'; renderInventar(); };
  $$('#stChips .chip').forEach(c => c.onclick = () => { f.status = c.dataset.st; renderInventar(); });
  $('#fCat').onchange = e => { f.cat = e.target.value; renderInventar(); };
  $('#fLoc').onchange = e => { f.loc = e.target.value; renderInventar(); };
  $('#fOwner').onchange = e => { f.owner = e.target.value; renderInventar(); };
  $('#fSort').onchange = e => { f.sort = e.target.value; renderInventar(); };
  drawList();
}
function drawList() {
  const items = filteredItems(); const m = $('main');
  if (!S.items.length) { m.innerHTML = `<div class="empty"><p style="font-size:42px;margin:0">📷</p><p>Noch nichts erfasst.<br>Tippe auf <b>📷</b> und fotografiere deinen ersten Gegenstand – oder auf <b>+</b> für Serienmodus, Galerie oder ohne Bild.</p><button class="btn sec" id="demo">Beispieldaten laden</button></div>`; $('#demo').onclick = loadDemo; return; }
  if (!items.length) { m.innerHTML = `<div class="empty">Keine Treffer.</div>`; return; }
  const due = S.backupDue ? `<div class="card" style="display:flex;gap:10px;align-items:center"><div style="flex:1">☁ Sicherung fällig (${esc(CLOUD_NAMES[S.meta.cloud?.provider] || '')})</div><button class="btn small" id="dueBtn">Jetzt sichern</button></div>` : '';
  const head = due + (S.filter.status === 'entwurf' ? `<div class="card" style="display:flex;gap:10px;align-items:center"><div style="flex:1">${items.length} Gegenstände warten auf ihre Daten.</div><button class="btn" id="dq">✨ Alle nacheinander ergänzen</button></div>` : '');
  if (S.layout === 'grid') {
    m.innerHTML = head + `<div class="grid">${items.map(it => `<div class="tile" data-id="${it.id}"><img src="${thumbSrc(it)}" alt=""><div class="t">${esc(it.name)}</div></div>`).join('')}</div>`;
  } else {
    m.innerHTML = head + `<div class="list">${items.map(it => `<div class="item" data-id="${it.id}">${itemThumb(it)}<div class="meta"><div class="name">${esc(it.name)}</div>
      <div class="info">${esc(locPath(it.location) || 'ohne Standort')}${it.status === 'verliehen' ? ' · ' + esc(it.loan?.due ? t('an {0} bis {1}', personById(it.loan?.person)?.name || '?', fmtDate(it.loan.due)) : t('an {0}', personById(it.loan?.person)?.name || '?')) : ''}${it.status === 'geliehen' ? ' · ' + esc(it.borrowedFrom?.due ? t('von {0} bis {1}', it.borrowedFrom?.name || '?', fmtDate(it.borrowedFrom.due)) : t('von {0}', it.borrowedFrom?.name || '?')) : ''}</div>
      <div class="info"><span>${esc(t(it.cat || ''))}</span>${it.sub ? ' › <span>' + esc(t(it.sub)) + '</span>' : ''}${locSharing(it.location).mode !== 'persoenlich' ? ' · <span data-nt>👥</span>' : ''}</div></div>${statusBadge(it)}</div>`).join('')}</div>`;
  }
  $$('[data-id]', m).forEach(el => el.onclick = () => openItem(S.items.find(i => i.id === el.dataset.id)));
  const dq = $('#dq', m); if (dq) dq.onclick = startDraftQueue;
  const db = $('#dueBtn', m); if (db) db.onclick = () => runBackup(true);
}

// ---------- Erfassen ----------
// Foto analysieren: füllt draft, liefert Hinweistext für das Formular
async function analyzePhoto(ph, draft) {
  let aiInfo = '';
  try {
    if (AI.hasCloud) {
      const r = await AI.cloud(ph.ai);
      Object.assign(draft, { name: r.name || '', desc: r.beschreibung || '', tags: r.schlagwoerter || [], cat: r.hauptkategorie || '', sub: r.unterkategorie || '',
        brand: r.marke || '', model: [r.modell, r.variante].filter(Boolean).join(' – '), serial: r.seriennummer || draft.serial || '', condition: r.ovp ? 'neu' : (r.zustand || ''), value: r.zeitwert_eur ?? '',
        link: /^https?:\/\//.test(r.link || '') ? r.link : '' });
      if (r.ovp && !draft.tags.includes('OVP')) draft.tags.push('OVP');
      aiInfo = `✨ Vorschlag von ${({ anthropic: 'Claude', gemini: 'Gemini', openai: 'OpenAI' })[S.meta.ai.provider]}${r.sicherheit != null ? ' · ' + t('Sicherheit {0} %', Math.round(r.sicherheit * 100)) : ''}`;
      const codes = await detectCodes(ph.img).catch(() => []);
      applyCodes(draft, codes); aiInfo += codeInfo(codes);
    } else throw new Error('nocloud');
  } catch (e) {
    const od = await AI.onDevice(ph.img);
    applyCodes(draft, od.codes);
    if (od.tags.length && !draft.name) { draft.name = cap(od.tags[0]); draft.tags = od.tags; }
    aiInfo = (e.message !== 'nocloud' ? `Cloud-KI fehlgeschlagen (${esc(e.message)}). ` : '') +
      (od.err ? esc(od.err) + '.' : od.tags.length ? `Bilderkennung (englisch, grob, ${Math.round(od.conf * 100)} %).` : `Bilderkennung unsicher${od.guess ? ` (Vermutung „${esc(od.guess)}“, ${Math.round(od.conf * 100)} %)` : ''}.`);
    if (e.message !== 'nocloud') aiInfo = '<span data-err></span>' + aiInfo;
    aiInfo += codeInfo(od.codes);
    if (draft.ean) {
      const pr = await lookupEan(draft.ean);
      if (pr) { draft.name = [pr.brand, pr.name].filter(Boolean).join(' ') + (pr.qty ? ' (' + pr.qty + ')' : ''); draft.brand = pr.brand; if (pr.desc) draft.desc = pr.desc; draft.tags = [...new Set([pr.brand, ...draft.tags].filter(Boolean))]; aiInfo += `<br>📦 Produkt gefunden (Open ${({ openfoodfacts: 'Food', openproductsfacts: 'Products', openbeautyfacts: 'Beauty' })[pr.source]} Facts).`; }
      else aiInfo += '<br>EAN nicht in den offenen Produktdatenbanken.';
    }
    if (!draft.name) aiInfo += '<br>Bitte Namen eintragen – oder Cloud-KI unter „Mehr“ koppeln.';
  }
  if (draft.cat && !S.meta.categories[draft.cat]) draft.cat = '';
  return aiInfo;
}
const newDraft = (prefill = {}) => Object.assign({ id: uid(), name: '', desc: '', tags: [], cat: '', sub: '', location: '', status: 'verfuegbar', _photos: [], reminders: [], history: [] }, prefill);

// Normale Aufnahme (Kamera) oder ein/mehrere Bilder als EIN Gegenstand
async function capture(prefill = {}, files = null) {
  if (!files) { const f = await pickFile(true); if (!f) return; files = [f]; }
  const sh = sheet('Neuer Gegenstand', `<div class="ai-box"><span class="spinner"></span> Foto wird analysiert …</div>`, null);
  const draft = newDraft(prefill);
  try { for (const f of files) draft._photos.push(await processPhoto(f)); } catch (e) { sh.el.innerHTML += `<p>Foto konnte nicht gelesen werden.</p>`; return; }
  const locP = suggestLocation();
  let aiInfo = await analyzePhoto(draft._photos[0], draft);
  const sug = await locP; if (sug && !draft.location) { draft.location = sug.id; aiInfo += `<br>📍 Standort ${esc(sug.why)}.`; }
  sh.close(true);
  itemForm(draft, aiInfo);
}

// Menü „Neu erfassen“ (+-Knopf)
function addMenu() {
  const pre = S.filter.loc && S.view === 'inventar' ? { location: S.filter.loc } : {};
  const sh = sheet('Neu erfassen', `<div class="btns" style="flex-direction:column">
    <button class="btn" data-m="foto">📷 Foto aufnehmen<br><small>KI schlägt die Daten sofort vor</small></button>
    <button class="btn sec" data-m="serie">📸 Serienmodus<br><small>Viele Fotos jetzt, Daten später ergänzen</small></button>
    <button class="btn sec" data-m="galerie">🖼 Aus der Galerie<br><small>Ein oder mehrere vorhandene Bilder</small></button>
    <button class="btn sec" data-m="ohne">✏️ Ohne Bild anlegen</button></div>`);
  $('[data-m=foto]', sh.el).onclick = () => { sh.close(true); capture(pre); };
  $('[data-m=serie]', sh.el).onclick = () => { sh.close(true); seriesMode(pre); };
  $('[data-m=galerie]', sh.el).onclick = async () => { sh.close(true); galleryAdd(pre); };
  $('[data-m=ohne]', sh.el).onclick = async () => { sh.close(true); const d = newDraft(pre); const sug = await suggestLocation(); if (sug && !d.location) d.location = sug.id; itemForm(d); };
}

// Gegenstand als Entwurf speichern (Serienmodus / mehrere Galerie-Bilder)
async function saveDraftFromPhoto(ph, prefill) {
  const it = newDraft(prefill); delete it._photos;
  it.draft = true; it.shortId = nextShortId(); it.name = t('Neuer Gegenstand {0}', it.shortId); it.createdAt = Date.now();
  const pid = uid(); await DB.put('photos', { id: pid, data: ph.full }); it.photos = [pid]; it.thumb = ph.thumb;
  try { applyCodes(it, await detectCodes(ph.img, true)); } catch (e) {}
  hist(it, 'erfasst', 'im Serienmodus fotografiert' + (it.location ? ' in ' + locPath(it.location) : ''));
  await saveItem(it); return it;
}

async function galleryAdd(prefill = {}) {
  const files = await pickFiles(); if (!files.length) return;
  if (files.length === 1) return capture(prefill, files);
  const sh = sheet(`${files.length} Bilder gewählt`, `<p>Wie sollen die Bilder angelegt werden?</p>
    <label>Standort für alle</label><select id="gLoc">${locOptions(prefill.location || S.meta.sessionLocation?.id || '')}</select>
    <div class="btns" style="flex-direction:column"><button class="btn" id="gMany">${files.length} einzelne Gegenstände<br><small>Daten später ergänzen</small></button>
    <button class="btn sec" id="gOne">Ein Gegenstand mit ${files.length} Bildern<br><small>KI wertet das erste Bild aus</small></button></div>`);
  $('#gOne', sh.el).onclick = () => { sh.close(true); capture({ ...prefill, location: $('#gLoc', sh.el).value }, files); };
  $('#gMany', sh.el).onclick = async () => {
    const loc = $('#gLoc', sh.el).value; sh.el.innerHTML = `<h2>Bilder werden gespeichert …</h2><p id="gProg">0 / ${files.length}</p>`;
    let n = 0; for (const f of files) { try { await saveDraftFromPhoto(await processPhoto(f), { ...prefill, location: loc }); } catch (e) {} $('#gProg', sh.el).textContent = ++n + ' / ' + files.length; }
    sh.close(true); S.view = 'inventar'; S.filter.status = 'entwurf'; render(); toast(`${n} Gegenstände angelegt – Daten jetzt oder später ergänzen`);
  };
}

function seriesMode(prefill = {}) {
  const taken = [];
  const sh = sheet('Serienmodus', `<p class="hint">Fotografiere Gegenstand für Gegenstand. Die Daten ergänzt du später – einzeln oder alle nacheinander mit der KI.</p>
    <label>Standort für die Serie</label><select id="sLoc">${locOptions(prefill.location || S.meta.sessionLocation?.id || '')}</select>
    <div class="photos" id="sStrip" style="margin-top:10px"></div><p id="sCnt" class="hint">Noch keine Fotos.</p>
    <div class="btns"><button class="btn" id="sShot" style="flex:1">📷 Foto</button><button class="btn sec" id="sGal">🖼</button><button class="btn sec" id="sDone">Fertig</button></div>`,
    () => finish());
  const finish = () => { if (taken.length) { S.view = 'inventar'; S.filter.status = 'entwurf'; render(); toast(`${taken.length} Fotos gespeichert – unter „Zu ergänzen“ weiterbearbeiten`); } };
  const add = async files => {
    for (const f of files) {
      const btn = $('#sShot', sh.el); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
      try { const it = await saveDraftFromPhoto(await processPhoto(f), { ...prefill, location: $('#sLoc', sh.el).value }); taken.push(it); $('#sStrip', sh.el).insertAdjacentHTML('afterbegin', `<img src="${it.thumb}" style="height:90px">`); }
      catch (e) { toast('Foto konnte nicht gelesen werden'); }
      btn.disabled = false; btn.textContent = '📷 Nächstes Foto';
    }
    $('#sCnt', sh.el).textContent = taken.length + (taken.length === 1 ? ' Gegenstand' : ' Gegenstände') + ' in dieser Serie';
    if ($('#sLoc', sh.el).value) { S.meta.sessionLocation = { id: $('#sLoc', sh.el).value, at: Date.now() }; saveMeta(); }
  };
  $('#sShot', sh.el).onclick = async () => { const f = await pickFile(true); if (f) add([f]); };
  $('#sGal', sh.el).onclick = async () => add(await pickFiles());
  $('#sDone', sh.el).onclick = () => { sh.close(true); finish(); };
}

// Entwurf mit KI ergänzen und Formular öffnen
async function completeDraft(it, queue = null) {
  const sh = sheet('Daten ergänzen', `<div class="ai-box"><span class="spinner"></span> Foto wird analysiert …</div>`, null);
  let aiInfo = ''; const orig = JSON.parse(JSON.stringify(it));
  const rec = it.photos?.[0] && await DB.get('photos', it.photos[0]);
  if (rec) {
    const img = new Image(); img.src = rec.data; await img.decode();
    const draft = { tags: [], serial: it.serial, ean: it.ean };
    aiInfo = await analyzePhoto({ img, ai: resize(img, 1024, .8) }, draft);
    for (const k of ['name', 'desc', 'tags', 'cat', 'sub', 'brand', 'model', 'serial', 'ean', 'condition', 'value', 'link']) if (draft[k] !== undefined && draft[k] !== '' && !(Array.isArray(draft[k]) && !draft[k].length)) it[k] = draft[k];
    if (!draft.name) it.name = '';
  }
  if (queue) aiInfo += `<br>Serie: noch ${queue.length} weitere zu ergänzen.`;
  sh.close(true);
  itemForm(it, aiInfo, queue, () => { for (const k of Object.keys(it)) delete it[k]; Object.assign(it, orig); render(); });
}
function codeInfo(codes) {
  if (!codes?.length) return '<br>Kein Barcode erkannt.';
  return '<br>▦ ' + codes.map(c => `${/^(ean|upc)/.test(c.format) ? 'EAN' : c.format === 'qr_code' ? 'QR' : 'Code'} ${esc(c.value)}`).join(', ') + ' erkannt.';
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function applyCodes(draft, codes) {
  for (const c of codes || []) {
    if (/^(ean|upc)/.test(c.format)) draft.ean = c.value;
    else if (/LOC:/.test(c.value)) { const m = c.value.match(/LOC:([\w-]+)/); if (locById(m[1])) draft.location = m[1]; }
    else if (!draft.serial && c.format !== 'qr_code') draft.serial = c.value;
  }
}

async function itemForm(it, aiInfo = '', queue = null, onCancel = null) {
  const isNew = !S.items.includes(it);
  const cats = S.meta.categories;
  // Bilder: neue (verarbeitet, noch nicht gespeichert) oder vorhandene aus der Datenbank
  const entries = isNew ? (it._photos || []).map(p => ({ full: p.full, thumb: p.thumb }))
    : (await Promise.all((it.photos || []).map(async id => { const r = await DB.get('photos', id); return r && { id, full: r.data }; }))).filter(Boolean);
  const origIds = (it.photos || []).slice();
  const sh = sheet(isNew ? 'Neuer Gegenstand' : it.draft ? 'Daten ergänzen' : 'Bearbeiten', `
    ${aiInfo ? `<div class="ai-box ${aiInfo.includes('data-err') ? 'err' : ''}">${aiInfo}</div>` : ''}
    <div class="photos" id="ph"></div>
    <label>Name</label><input type="text" id="fName" value="${esc(it.name)}">
    <label>Beschreibung</label><textarea id="fDesc">${esc(it.desc)}</textarea>
    <label>Schlagwörter (Komma-getrennt)</label><input type="text" id="fTags" value="${esc((it.tags || []).join(', '))}">
    <div class="row"><div><label>Hauptkategorie</label><select id="fCat2"><option value="">– wählen –</option>${Object.keys(cats).map(c => `<option value="${esc(c)}" ${c === it.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label>Unterkategorie</label><input type="text" id="fSub" list="subList" value="${esc(it.sub)}"><datalist id="subList"></datalist></div></div>
    <label>Standort</label><div class="row"><select id="fLoc2">${locOptions(it.location)}</select><button class="btn sec" style="flex:none" id="scanLoc" title="Kiste/Raum scannen">⌗</button></div>
    <details ${!isNew || it.ean || it.serial || it.brand ? 'open' : ''}><summary style="margin-top:12px;color:var(--muted)">Weitere Angaben</summary>
      <div class="row"><div><label>Marke</label><input type="text" id="fBrand" value="${esc(it.brand)}"></div><div><label>Modell</label><input type="text" id="fModel" value="${esc(it.model)}"></div></div>
      <div class="row"><div><label>Seriennummer</label><input type="text" id="fSerial" value="${esc(it.serial)}"></div><div><label>EAN</label><input type="text" id="fEan" value="${esc(it.ean)}"></div></div>
      <div class="row"><div><label>Menge</label><input type="number" id="fQty" value="${esc(it.qty || 1)}" min="0"></div><div><label>Zustand</label><select id="fCond">${['', 'neu', 'gut', 'gebraucht', 'defekt'].map(c => `<option value="${c}" ${c === it.condition ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div>
      <div class="row"><div><label>Kaufdatum</label><input type="date" id="fBuy" value="${esc(it.buyDate)}"></div><div><label>Kaufpreis €</label><input type="number" id="fPrice" step="0.01" value="${esc(it.price)}"></div></div>
      <div class="row"><div><label>Zeitwert €</label><input type="number" id="fValue" step="0.01" value="${esc(it.value)}"></div><div><label>Abweichender Besitzer</label><select id="fOwner2">${personOptions(it.owner, '– wie Standort –')}</select></div></div>
      <label>Weblink (Produktseite)</label><div class="row"><input type="url" id="fLink" value="${esc(it.link)}" placeholder="https://…"><button class="btn sec" style="flex:none" id="fWeb" title="Im Web suchen">🔎</button></div>
      <label>Notizen</label><textarea id="fNotes">${esc(it.notes)}</textarea>
    </details>
    <div class="btns"><button class="btn" id="save">${queue?.length ? 'Speichern & nächster' : 'Speichern'}</button>${isNew ? '<button class="btn sec" id="saveNext">Speichern & nächstes Foto</button>' : ''}${queue?.length ? '<button class="btn sec" id="skipQ">Überspringen</button>' : ''}</div>`, onCancel);
  // Bildleiste: tippen = Hauptbild, × = entfernen, + = ergänzen
  const drawPhotos = () => {
    $('#ph', sh.el).innerHTML = entries.map((e, i) => `<div class="pwrap"><img src="${e.thumb || e.full}" data-main="${i}" alt="">${i === 0 ? '<span class="pmain">Hauptbild</span>' : ''}<button class="pdel" data-del="${i}" aria-label="Bild entfernen">×</button></div>`).join('')
      + `<button class="add" id="addPh">+ Foto<br>${entries.length ? '(Typenschild, Bon)' : '(Kamera/Galerie)'}</button>`;
    $$('[data-del]', sh.el).forEach(b => b.onclick = async () => { if (await confirmBox('Dieses Bild entfernen?', 'Entfernen', true)) { entries.splice(+b.dataset.del, 1); drawPhotos(); } });
    $$('[data-main]', sh.el).forEach(im => im.onclick = () => { const i = +im.dataset.main; if (i > 0) { entries.unshift(entries.splice(i, 1)[0]); drawPhotos(); toast('Als Hauptbild gesetzt'); } });
    $('#addPh', sh.el).onclick = async () => {
      for (const f of await pickPhotoSource()) {
        const p = await processPhoto(f); entries.push({ full: p.full, thumb: p.thumb }); drawPhotos();
        try { const codes = await detectCodes(p.img); const tmp = { serial: $('#fSerial', sh.el).value }; applyCodes(tmp, codes); if (tmp.serial) $('#fSerial', sh.el).value = tmp.serial; if (tmp.ean) $('#fEan', sh.el).value = tmp.ean;
          if (codes.length) { $('details', sh.el).open = true; toast(t('Erkannt: {0}', codes.map(c => c.value).join(', '))); } } catch (e) {}
      }
    };
  };
  drawPhotos();
  $('#fWeb', sh.el).onclick = () => { const q = [$('#fName', sh.el).value, $('#fEan', sh.el).value].filter(Boolean).join(' ').replace(/\(OVP\)/, ''); if (q.trim()) window.open('https://www.google.com/search?q=' + encodeURIComponent(q), '_blank'); };
  const fillSubs = () => { $('#subList', sh.el).innerHTML = (cats[$('#fCat2', sh.el).value] || []).map(s => `<option value="${esc(s)}">`).join(''); };
  fillSubs(); $('#fCat2', sh.el).onchange = fillSubs;
  $('#scanLoc', sh.el).onclick = async () => { const c = await scanQR(); const m = c?.match(/LOC:([\w-]+)/); if (m && locById(m[1])) $('#fLoc2', sh.el).value = m[1]; else if (c) toast('Kein Standort-Code'); };
  const doSave = async () => {
    const v = id => $(id, sh.el).value.trim();
    if (!v('#fName')) { toast('Bitte einen Namen eingeben'); return false; }
    const oldLoc = it.location;
    if (!isNew && oldLoc !== v('#fLoc2') && !(await checkSharingMove(oldLoc, v('#fLoc2')))) return false;
    Object.assign(it, { name: v('#fName'), desc: v('#fDesc'), tags: v('#fTags').split(',').map(s => s.trim()).filter(Boolean), cat: v('#fCat2'), sub: v('#fSub'), location: v('#fLoc2'),
      brand: v('#fBrand'), model: v('#fModel'), serial: v('#fSerial'), ean: v('#fEan'), qty: Number(v('#fQty') || 1), condition: v('#fCond'), buyDate: v('#fBuy'),
      price: v('#fPrice'), value: v('#fValue'), owner: v('#fOwner2'), notes: v('#fNotes'), link: v('#fLink') });
    if (it.cat && it.sub && !cats[it.cat].includes(it.sub)) { cats[it.cat].push(it.sub); saveMeta(); }
    // Bilder speichern: neue anlegen, entfernte löschen, Reihenfolge übernehmen, Vorschaubild aus dem Hauptbild
    const ids = [];
    for (const e of entries) { if (!e.id) { e.id = uid(); await DB.put('photos', { id: e.id, data: e.full }); } ids.push(e.id); }
    for (const id of origIds) if (!ids.includes(id)) await DB.del('photos', id);
    const changedPhotos = ids.join() !== origIds.join();
    it.photos = ids; it.thumb = entries[0] ? (entries[0].thumb || await thumbFromData(entries[0].full)) : ''; delete it._photos;
    if (isNew) { it.shortId = nextShortId(); it.createdAt = Date.now(); hist(it, 'erfasst', 'erfasst' + (it.location ? ' in ' + locPath(it.location) : '') + (entries.length ? '' : ' (ohne Bild)')); }
    else if (it.draft) hist(it, 'ergaenzt', 'Daten ergänzt');
    else if (oldLoc !== it.location) hist(it, 'verschoben', `verschoben: ${locPath(oldLoc) || '–'} → ${locPath(it.location) || '–'}`);
    else hist(it, 'bearbeitet', changedPhotos ? 'Bilder geändert' : 'bearbeitet');
    delete it.draft;
    if (it.location) { S.meta.sessionLocation = { id: it.location, at: Date.now() }; saveMeta(); }
    await saveItem(it); return true;
  };
  const next = () => { const n = queue.shift(); if (n) completeDraft(n, queue); else { toast('Alle ergänzt'); S.filter.status = 'aktiv'; render(); } };
  $('#save', sh.el).onclick = async () => { if (await doSave()) { sh.close(true); toast('Gespeichert'); render(); if (queue) next(); else if (!isNew) openItem(it); } };
  const sn = $('#saveNext', sh.el); if (sn) sn.onclick = async () => { if (await doSave()) { sh.close(true); render(); capture(); } };
  const sk = $('#skipQ', sh.el); if (sk) sk.onclick = () => { sh.close(); next(); };
}
async function checkSharingMove(from, to) {
  const a = locSharing(from), b = locSharing(to);
  const key = s => s.mode + ':' + (s.members || []).map(m => m.person).sort().join(',');
  if (key(a) === key(b)) return true;
  return confirmBox(`Freigabe ändert sich: vorher „${sharingLabel(from)}“, danach „${sharingLabel(to)}“. Trotzdem verschieben?`, 'Verschieben');
}

// ---------- Detail ----------
async function openItem(it) {
  if (!it) return;
  const photos = await Promise.all((it.photos || []).map(id => DB.get('photos', id)));
  const loanP = personById(it.loan?.person);
  const sh = sheet(it.name, `
    <div class="photos">${photos.filter(Boolean).map(p => `<img src="${p.data}">`).join('') || `<img src="${NOIMG}" alt="Kein Bild">`}</div>
    <p>${statusBadge(it)} <span class="hint">${esc(it.shortId || '')}</span></p>
    ${it.desc ? `<p>${esc(it.desc)}</p>` : ''}
    <div>${(it.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <dl class="kv" style="margin-top:12px">
      <dt>Kategorie</dt><dd>${esc([it.cat, it.sub].filter(Boolean).join(' › ') || '–')}</dd>
      <dt>Standort</dt><dd>${esc(locPath(it.location) || '–')}</dd>
      <dt>Freigabe</dt><dd>${esc(it.owner ? 'gehört ' + (personById(it.owner)?.name || '?') : sharingLabel(it.location))}</dd>
      <dt>Besitzer</dt><dd>${esc(itemOwners(it).join(', '))}</dd>
      ${it.brand || it.model ? `<dt>Marke/Modell</dt><dd>${esc([it.brand, it.model].filter(Boolean).join(' '))}</dd>` : ''}
      ${it.serial ? `<dt>Seriennr.</dt><dd>${esc(it.serial)}</dd>` : ''}${it.ean ? `<dt>EAN</dt><dd>${esc(it.ean)}</dd>` : ''}
      ${it.qty > 1 ? `<dt>Menge</dt><dd>${it.qty}</dd>` : ''}${it.condition ? `<dt>Zustand</dt><dd>${esc(it.condition)}</dd>` : ''}
      ${it.price ? `<dt>Kaufpreis</dt><dd>${fmtEUR(it.price)}${it.buyDate ? ' am ' + fmtDate(it.buyDate) : ''}</dd>` : ''}${it.value ? `<dt>Zeitwert</dt><dd>${fmtEUR(it.value)}</dd>` : ''}
      ${it.status === 'verliehen' ? `<dt>Verliehen an</dt><dd>${esc(loanP?.name || '?')} ${esc(t('seit {0}', fmtDate(it.loan.since)))}${it.loan.due ? ', ' + esc(t('zurück bis {0}', fmtDate(it.loan.due))) : ''}${it.loan.confirmed ? ' ✔ ' + t('bestätigt') : ''}</dd>` : ''}
      ${it.status === 'geliehen' ? `<dt>Geliehen von</dt><dd>${esc(it.borrowedFrom?.name)}${it.borrowedFrom?.due ? ', ' + esc(t('zurück bis {0}', fmtDate(it.borrowedFrom.due))) : ''}</dd>` : ''}
      ${it.status === 'verkauft' ? `<dt>Verkauft</dt><dd>${fmtEUR(it.sale?.price)} <span>an</span> ${esc(personById(it.sale?.buyer)?.name || it.sale?.buyerName || '–')}, ${fmtDate(it.sale?.date)}</dd>` : ''}
      ${it.notes ? `<dt>Notizen</dt><dd>${esc(it.notes)}</dd>` : ''}
      <dt>Web</dt><dd>${/^https?:\/\//.test(it.link || '') ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40))}</a> · ` : ''}<a href="https://www.google.com/search?q=${encodeURIComponent([it.name.replace(/\(OVP\)/, ''), it.ean].filter(Boolean).join(' '))}" target="_blank" rel="noopener">Im Web suchen</a></dd>
    </dl>
    <div class="btns" id="acts"></div>
    <div class="section-title"><h3>Erinnerungen</h3><button class="btn sec small" id="addRem">+ Erinnerung</button></div>
    <div id="rems">${(it.reminders || []).length ? it.reminders.map(r => `<div class="card" style="padding:8px 10px">${esc(r.subject)} · <b class="${r.date < todayISO() ? 'overdue' : ''}">${fmtDate(r.date)}</b>${r.repeat ? ` · alle ${r.repeat} Mon.` : ''}</div>`).join('') : '<p class="hint">Keine. Z. B. Prüfung, Wartung, Garantie endet.</p>'}</div>
    <h3>Verlauf</h3><div class="hist">${(it.history || []).slice().reverse().map(h => `<div>${esc(fmtDateTime(h.at))} – <span data-nt>${esc(h.text)}</span></div>`).join('')}</div>`);
  const acts = $('#acts', sh.el);
  const A = (label, fn, cls = 'sec') => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = label; b.onclick = () => { sh.close(true); fn(); }; acts.appendChild(b); };
  if (it.status === 'geloescht') { A('Wiederherstellen', () => restoreItem(it), ''); A('Endgültig löschen', () => finalDelete(it), 'danger'); }
  else if (it.status === 'geliehen') { A('Zurückgegeben', () => returnBorrowed(it), ''); A('Bearbeiten', () => itemForm(it)); }
  else {
    if (it.draft) A('✨ Daten ergänzen', () => completeDraft(it), '');
    if (it.status === 'verliehen') { A('Zurück erhalten', () => returnItem(it), ''); A('Erinnerung senden', () => sendLoanReminder(it)); A('Übergabe erneut teilen', () => shareHandover(it, 'loan')); }
    else if (!['verkauft', 'weg'].includes(it.status)) { A('Verleihen', () => lendItem(it), ''); A('Verschieben', () => moveItem(it)); A('Verkaufen', () => sellItem(it)); }
    A('Bearbeiten / Bilder', () => itemForm(it)); A('QR-Etikett', () => printLabels([it]));
    if (it.status !== 'reparatur' && it.status === 'verfuegbar') A('In Reparatur', async () => { it.status = 'reparatur'; hist(it, 'status', 'in Reparatur'); await saveItem(it); render(); });
    if (it.status === 'reparatur') A('Repariert', async () => { it.status = 'verfuegbar'; hist(it, 'status', 'zurück aus Reparatur'); await saveItem(it); render(); });
    A(t('Verschenkt/entsorgt'), async () => { if (await confirmBox('Als verschenkt/entsorgt markieren?')) { it.status = 'weg'; hist(it, 'weg', 'verschenkt/entsorgt'); await saveItem(it); render(); } });
    A('Löschen', () => softDelete(it), 'danger');
  }
  $('#addRem', sh.el).onclick = () => { sh.close(true); reminderForm(it); };
}

// ---------- Aktionen ----------
async function softDelete(it) {
  if (!(await confirmBox(`„${it.name}“ in den Papierkorb legen? 30 Tage wiederherstellbar.`, 'In den Papierkorb', true))) return;
  it.prevStatus = it.status; it.status = 'geloescht'; it.deletedAt = Date.now(); hist(it, 'geloescht', 'in den Papierkorb'); await saveItem(it); render(); toast('Im Papierkorb');
}
async function restoreItem(it) { it.status = it.prevStatus || 'verfuegbar'; delete it.deletedAt; hist(it, 'wiederhergestellt', 'wiederhergestellt'); await saveItem(it); render(); toast('Wiederhergestellt'); }
async function finalDelete(it) { if (await confirmBox(`„${it.name}“ endgültig löschen? Das kann nicht rückgängig gemacht werden.`, 'Endgültig löschen', true)) { await hardDelete(it); render(); } }

function moveItem(it) {
  const sh = sheet('Verschieben', `<p>${esc(it.name)}<br><span class="hint">Aktuell: ${esc(locPath(it.location) || '–')}</span></p>
    <label>Neuer Standort</label><div class="row"><select id="mLoc">${locOptions(it.location)}</select><button class="btn sec" style="flex:none" id="mScan">⌗</button></div>
    <div class="btns"><button class="btn" id="mOk">Verschieben</button></div>`);
  $('#mScan', sh.el).onclick = async () => { const c = await scanQR(); const m = c?.match(/LOC:([\w-]+)/); if (m && locById(m[1])) $('#mLoc', sh.el).value = m[1]; };
  $('#mOk', sh.el).onclick = async () => {
    const to = $('#mLoc', sh.el).value; if (to === it.location) return sh.close(true);
    if (!(await checkSharingMove(it.location, to))) return;
    hist(it, 'verschoben', `verschoben: ${locPath(it.location) || '–'} → ${locPath(to) || '–'}`); it.location = to; await saveItem(it);
    S.meta.sessionLocation = { id: to, at: Date.now() }; saveMeta(); sh.close(true); render(); toast('Verschoben');
  };
}

async function pickOrCreatePerson(sel) {
  // Kontakt aus Telefonbuch (Contact Picker API, Chrome Android) oder frei anlegen
  if ('contacts' in navigator && 'select' in navigator.contacts) {
    try {
      const [c] = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: false });
      if (c) { const p = { id: uid(), name: c.name?.[0] || 'Kontakt', tel: (c.tel?.[0] || '').replace(/\s/g, ''), email: c.email?.[0] || '', fromContacts: true }; await savePerson(p); return p; }
      return null;
    } catch (e) {}
  }
  return personForm();
}
function personForm(p = null) {
  return new Promise(res => {
    const isNew = !p; p = p || { id: uid(), name: '', tel: '', email: '', note: '' };
    const sh = sheet(isNew ? 'Neue Person' : 'Person bearbeiten', `<label>Name</label><input type="text" id="pN" value="${esc(p.name)}">
      <label>${t('Telefon (für WhatsApp, mit Ländervorwahl z. B. +49…)')}</label><input type="text" id="pT" inputmode="tel" value="${esc(p.tel)}">
      <label>E-Mail</label><input type="text" id="pE" inputmode="email" value="${esc(p.email)}"><label>Notiz</label><input type="text" id="pNo" value="${esc(p.note)}">
      <div class="btns"><button class="btn" id="pOk">Speichern</button></div>`, () => res(null));
    $('#pOk', sh.el).onclick = async () => { p.name = $('#pN', sh.el).value.trim(); if (!p.name) return toast('Name fehlt'); p.tel = $('#pT', sh.el).value.replace(/\s/g, ''); p.email = $('#pE', sh.el).value.trim(); p.note = $('#pNo', sh.el).value.trim(); await savePerson(p); sh.close(true); res(p); };
  });
}

function lendItem(it) {
  const due = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const sh = sheet('Verleihen', `<p><b>${esc(it.name)}</b></p>
    <label>An</label><div class="row"><select id="lP">${personOptions('')}</select><button class="btn sec" style="flex:none" id="lNew">+ Person</button></div>
    <label>Rückgabe bis</label><input type="date" id="lDue" value="${due}">
    <label>Notiz / Bedingungen</label><input type="text" id="lNote" placeholder="z. B. mit Koffer und 2 Akkus">
    <label><input type="checkbox" id="lPhoto"> Übergabefoto (Zustand) aufnehmen</label>
    <div class="btns"><button class="btn" id="lOk">Verleihen & teilen</button></div>
    <p class="hint">Danach wählst du: Link für SmolInv, Kalendertermin (.ics) für Empfänger ohne App, oder QR-Code zum Scannen.</p>`);
  $('#lNew', sh.el).onclick = async () => { const p = await pickOrCreatePerson(); if (p) { $('#lP', sh.el).innerHTML = personOptions(p.id); } };
  $('#lOk', sh.el).onclick = async () => {
    const person = $('#lP', sh.el).value; if (!person) return toast('Bitte Person wählen');
    if ($('#lPhoto', sh.el).checked) { const f = await pickFile(true); if (f) { const p = await processPhoto(f); const pid = uid(); await DB.put('photos', { id: pid, data: p.full }); (it.photos ||= []).push(pid); } }
    it.loan = { id: uid(), person, since: todayISO(), due: $('#lDue', sh.el).value, note: $('#lNote', sh.el).value.trim(), prevLocation: it.location };
    it.status = 'verliehen'; hist(it, 'verliehen', `verliehen an ${personById(person).name}${it.loan.due ? ' bis ' + fmtDate(it.loan.due) : ''}`);
    await saveItem(it); sh.close(true); render(); shareHandover(it, 'loan');
  };
}
async function returnItem(it) {
  const sh = sheet('Zurück erhalten', `<p>${esc(it.name)} <span>von</span> ${esc(personById(it.loan?.person)?.name || '?')}</p>
    <label>Zurück an Standort</label><select id="rLoc">${locOptions(it.loan?.prevLocation || it.location)}</select>
    <label><input type="checkbox" id="rPhoto"> Rückgabefoto aufnehmen</label><div class="btns"><button class="btn" id="rOk">Bestätigen</button></div>`);
  $('#rOk', sh.el).onclick = async () => {
    if ($('#rPhoto', sh.el).checked) { const f = await pickFile(true); if (f) { const p = await processPhoto(f); const pid = uid(); await DB.put('photos', { id: pid, data: p.full }); it.photos.push(pid); } }
    hist(it, 'zurueck', `zurück von ${personById(it.loan?.person)?.name || '?'}`); (it.loans ||= []).push({ ...it.loan, returned: todayISO() });
    it.location = $('#rLoc', sh.el).value; it.status = 'verfuegbar'; delete it.loan; await saveItem(it); sh.close(true); render(); toast('Zurückgebucht');
  };
}
function sellItem(it) {
  const sh = sheet('Verkaufen', `<p><b>${esc(it.name)}</b></p>
    <div class="row"><div><label>Preis €</label><input type="number" step="0.01" id="sP" value="${esc(it.value || '')}"></div><div><label>Kanal</label><select id="sC"><option value="privat">privat</option><option value="Kleinanzeigen">Kleinanzeigen</option><option value="eBay">eBay</option><option value="Flohmarkt">Flohmarkt</option><option value="sonstiges">sonstiges</option></select></div></div>
    <label>Käufer</label><div class="row"><select id="sB">${personOptions('', '– unbekannt / später –')}</select><button class="btn sec" style="flex:none" id="sNew">+ Person</button></div>
    <div class="btns"><button class="btn sec" id="sAd">✨ Anzeigentext erstellen</button><button class="btn sec" id="sMark">Nur als „zum Verkauf“ markieren</button></div>
    <textarea id="sText" style="margin-top:8px;display:none"></textarea>
    <div class="btns"><button class="btn" id="sOk">Verkauft</button><button class="btn sec" id="sOkShare">Verkauft & Daten an Käufer übergeben</button></div>`);
  $('#sNew', sh.el).onclick = async () => { const p = await pickOrCreatePerson(); if (p) $('#sB', sh.el).innerHTML = personOptions(p.id, '– unbekannt / später –'); };
  $('#sAd', sh.el).onclick = async () => {
    const ta = $('#sText', sh.el); ta.style.display = 'block';
    const base = `${it.name}\n${it.desc || ''}\n${[it.brand, it.model].filter(Boolean).join(' ')}${it.condition ? '\n' + t('Zustand') + ': ' + t(it.condition) : ''}`;
    if (!AI.hasCloud) { ta.value = `${t('{0} zu verkaufen', it.name)}\n\n${it.desc || ''}\n${it.condition ? t('Zustand') + ': ' + t(it.condition) + '\n' : ''}${t('Preis')}: ${fmtEUR($('#sP', sh.el).value) || t('VB')}\n${t('Privatverkauf, keine Garantie oder Rücknahme.')}`; toast('Vorlage ohne KI – Cloud-KI unter „Mehr“ koppeln'); return; }
    ta.value = 'Wird erstellt …';
    try { ta.value = await AI.text(`Schreibe einen kurzen, ehrlichen Kleinanzeigen-Text (Titel + 4-6 Zeilen + Preisvorschlag in ${S.meta.currency || 'EUR'} basierend auf üblichen Gebrauchtpreisen) für:\n${base}\nAngegebener Preis: ${$('#sP', sh.el).value || 'keiner'}. Ohne Markdown. ${outLangNote()}`); }
    catch (e) { ta.value = t('Fehler: {0}', e.message); }
  };
  $('#sMark', sh.el).onclick = async () => { it.status = 'verkauf'; hist(it, 'status', 'zum Verkauf angeboten'); await saveItem(it); sh.close(true); render(); };
  const done = async share => {
    it.sale = { price: $('#sP', sh.el).value, buyer: $('#sB', sh.el).value, channel: $('#sC', sh.el).value, date: todayISO() };
    it.status = 'verkauft'; hist(it, 'verkauft', `verkauft${it.sale.price ? ' für ' + fmtEUR(it.sale.price) : ''}${it.sale.buyer ? ' an ' + personById(it.sale.buyer).name : ''} (${it.sale.channel})`);
    await saveItem(it); sh.close(true); render(); if (share) shareHandover(it, 'sale');
  };
  $('#sOk', sh.el).onclick = () => done(false); $('#sOkShare', sh.el).onclick = () => done(true);
}

// ---------- Übergabe (App-zu-App, WhatsApp, ICS) ----------
function appBase() { return location.href.split('#')[0]; }
function handoverPayload(it, type) {
  const cut = (x, n) => x && x.length > n ? x.slice(0, n - 1) + '…' : x;
  const p = { v: 2, t: type === 'loan' ? 'l' : 's', h: shortHid(type === 'loan' ? it.loan.id : uid()), f: myName(), n: it.name, c: it.cat, s: it.sub, b: it.brand, m: it.model, sn: it.serial };
  if (type === 'sale') { p.d = cut(it.desc, 400); p.g = it.tags; }
  if (type === 'loan') { p.due = it.loan.due; p.note = it.loan.note; }
  if (type === 'sale') { p.ean = it.ean; p.bd = it.buyDate; p.pr = it.sale?.price; }
  Object.keys(p).forEach(k => (p[k] === '' || p[k] == null || (Array.isArray(p[k]) && !p[k].length)) && delete p[k]);
  return p;
}
function makeICS({ uidStr, title, date, desc, url }) {
  const d = date.replace(/-/g, ''); const next = new Date(date + 'T12:00:00'); next.setDate(next.getDate() + 1); const d2 = next.toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const escI = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SmolInv//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${uidStr}@inventar`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`, `SUMMARY:${escI(title)}`, `DESCRIPTION:${escI(desc)}`, url ? `URL:${url}` : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI(title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
    .filter(Boolean).join('\r\n');
}
function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
async function shareFiles(files, text, title) {
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, text, title }); return true; } catch (e) { if (e.name === 'AbortError') return true; } }
  for (const f of files) download(f.name, f); return false;
}
function waLink(tel, text) { const n = (tel || '').replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^00/, '').replace(/^0/, '49'); return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; }
async function shareHandover(it, type) {
  if (!S.meta.me) { const n = await askText('Dein Name', 'Wie heißt du? (erscheint beim Empfänger)'); if (n) { S.meta.me = n; saveMeta(); } }
  const person = personById(type === 'loan' ? it.loan.person : it.sale?.buyer);
  const code = await pack(handoverPayload(it, type));
  const link = appBase() + '#h=' + code;
  const qrText = 'H1:' + code;
  const msg = type === 'loan'
    ? (it.loan.due ? t('{0}, ich leihe dir „{1}“ bis {2}.', greet(person), it.name, fmtDate(it.loan.due)) : t('{0}, ich leihe dir „{1}“.', greet(person), it.name)) + (it.loan.note ? ' (' + it.loan.note + ')' : '')
    : t('{0}, hier die Daten zu „{1}“ für dein Inventar.', greet(person), it.name);
  const sh = sheet(type === 'loan' ? 'Leihe teilen' : 'Daten an Käufer übergeben', `
    <p class="hint">Hat ${esc(person?.name || 'die Person')} SmolInv? Dann den Link senden – die App übernimmt alles. Sonst den Kalendertermin.</p>
    <div class="btns" style="flex-direction:column">
      <button class="btn" id="hWa">💬 WhatsApp: Text + App-Link</button>
      ${type === 'loan' ? '<button class="btn sec" id="hIcs">📅 Kalendertermin (.ics) teilen – ohne App</button>' : ''}
      <button class="btn sec" id="hShare">${t('↗ Über andere App teilen (Signal, SMS, Mail …)')}</button>
      <button class="btn sec" id="hQr">▦ QR-Code zeigen (persönliche Übergabe)</button>
      <button class="btn sec" id="hCopy">Link kopieren</button>
    </div><div id="hOut" style="text-align:center;margin-top:12px"></div>`);
  const fullText = `${msg}\n\n${t('In SmolInv übernehmen:')}\n${link}`;
  $('#hWa', sh.el).onclick = () => window.open(waLink(person?.tel, fullText), '_blank');
  $('#hShare', sh.el).onclick = async () => { if (navigator.share) { try { await navigator.share({ title: it.name, text: fullText }); } catch (e) {} } else { await navigator.clipboard?.writeText(fullText); toast('Text kopiert'); } };
  $('#hCopy', sh.el).onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link kopiert'); } catch (e) { $('#hOut', sh.el).innerHTML = `<textarea readonly>${esc(link)}</textarea>`; } };
  $('#hQr', sh.el).onclick = () => { $('#hOut', sh.el).innerHTML = `<div class="qr">${qrSvg(qrText)}</div><p class="hint">Mit SmolInv scannen (Suche → ⌗).</p>`; };
  const ib = $('#hIcs', sh.el);
  if (ib) ib.onclick = async () => {
    if (!it.loan.due) return toast('Kein Rückgabedatum gesetzt');
    const ics = makeICS({ uidStr: it.loan.id, title: t('Rückgabe: {0} an {1}', it.name, myName()), date: it.loan.due, desc: `${msg}\n${t('Geliehen am {0}.', fmtDate(it.loan.since))}${it.loan.note ? '\n' + it.loan.note : ''}` });
    const file = new File([ics], `Rueckgabe-${it.name.replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 30)}.ics`, { type: 'text/calendar' });
    const shared = await shareFiles([file], msg + ' – ' + t('Termin zur Rückgabe im Anhang.'), t('Rückgabe') + ' ' + it.name);
    if (!shared) { toast('.ics gespeichert – in WhatsApp als Datei anhängen'); }
  };
}
async function receiveHandover(code) {
  let p; try { p = await unpack(code); } catch (e) { return toast('Übergabe-Code ungültig'); }
  if (p.v === 2) p = { ...p, t: p.t === 'l' ? 'loan' : 'sale', hid: p.h, from: p.f };
  if (S.items.some(i => i.handoverId === p.hid)) { toast('Diese Übergabe ist schon angenommen'); return; }
  const isLoan = p.t === 'loan';
  const sh = sheet(isLoan ? 'Leihgabe annehmen' : 'Gegenstand übernehmen', `
    ${p.th ? `<img src="${p.th}" class="thumb" style="width:96px;height:96px">` : ''}
    <p><b>${esc(p.n)}</b> <span>von</span> <b>${esc(p.from)}</b>${isLoan && p.due ? ', ' + esc(t('zurück bis {0}', fmtDate(p.due))) : ''}</p>
    ${p.d ? `<p class="hint">${esc(p.d)}</p>` : ''}${p.note ? `<p>Hinweis: ${esc(p.note)}</p>` : ''}
    ${isLoan ? '' : `<label>Standort</label><select id="hLoc">${locOptions('')}</select>`}
    <div class="btns"><button class="btn" id="hAcc">${isLoan ? 'Annehmen' : 'In mein Inventar übernehmen'}</button><button class="btn sec" id="hNo">Ablehnen</button></div>
    ${isLoan ? '<p class="hint">Die Leihgabe erscheint unter „Geliehen“, nicht in deinem eigenen Bestand.</p>' : ''}`);
  $('#hNo', sh.el).onclick = () => sh.close(true);
  $('#hAcc', sh.el).onclick = async () => {
    const it = { id: uid(), shortId: nextShortId(), name: p.n, desc: p.d || '', tags: p.g || [], cat: S.meta.categories[p.c] ? p.c : '', sub: p.s || '', brand: p.b || '', model: p.m || '', serial: p.sn || '', ean: p.ean || '',
      thumb: p.th || '', photos: [], reminders: [], history: [], handoverId: p.hid, createdAt: Date.now() };
    if (isLoan) {
      it.status = 'geliehen'; it.borrowedFrom = { name: p.from, due: p.due, hid: p.hid }; hist(it, 'geliehen', `geliehen von ${p.from}`);
      if (p.due) it.reminders.push({ id: uid(), subject: `Rückgabe an ${p.from}`, date: p.due });
    } else { it.status = 'verfuegbar'; it.location = $('#hLoc', sh.el).value; it.price = p.pr || ''; it.buyDate = todayISO(); hist(it, 'erfasst', `gekauft von ${p.from}`); }
    await saveItem(it); sh.close(true); S.view = 'inventar'; S.filter.status = isLoan ? 'geliehen' : 'aktiv'; render();
    if (isLoan) offerConfirm(it); else toast('Übernommen');
  };
}
async function offerConfirm(it) {
  const link = appBase() + '#r=' + await pack({ h: it.borrowedFrom.hid, a: 'ok', by: myName() });
  const sh = sheet('Bestätigung senden?', `<p>Soll ${esc(it.borrowedFrom.name)} sehen, dass du „${esc(it.name)}“ erhalten hast?</p>
    <div class="btns"><button class="btn" id="cWa">💬 Per WhatsApp bestätigen</button><button class="btn sec" id="cNo">Später</button></div>`);
  $('#cWa', sh.el).onclick = () => { window.open(waLink('', t('Habe „{0}“ erhalten, danke!', it.name) + ' ' + link), '_blank'); sh.close(true); };
  $('#cNo', sh.el).onclick = () => sh.close(true);
}
async function returnBorrowed(it) {
  const link = appBase() + '#r=' + await pack({ h: it.borrowedFrom.hid, a: 'back', by: myName() });
  const sh = sheet('Zurückgegeben', `<p>„${esc(it.name)}“ an ${esc(it.borrowedFrom.name)} zurückgegeben?</p>
    <div class="btns"><button class="btn" id="bWa">💬 Rückgabe per WhatsApp melden</button><button class="btn sec" id="bOnly">Nur bei mir austragen</button></div>`);
  const finish = async () => { it.status = 'weg'; hist(it, 'zurueck', `zurückgegeben an ${it.borrowedFrom.name}`); it.reminders = []; await saveItem(it); sh.close(true); render(); };
  $('#bWa', sh.el).onclick = async () => { window.open(waLink('', t('Ich habe „{0}“ zurückgegeben – danke!', it.name) + ' ' + link), '_blank'); await finish(); };
  $('#bOnly', sh.el).onclick = finish;
}
async function receiveReturn(code) {
  let p; try { p = await unpack(code); } catch (e) { return toast('Code ungültig'); }
  const hid = p.h || p.hid;
  const it = S.items.find(i => i.loan && (i.loan.id === hid || shortHid(i.loan.id) === hid));
  if (!it) return toast('Zugehörige Leihe nicht gefunden');
  if (p.a === 'ok') { it.loan.confirmed = true; hist(it, 'bestaetigt', `${p.by} hat den Empfang bestätigt`); await saveItem(it); toast(`${p.by} hat den Empfang bestätigt`); render(); return; }
  if (await confirmBox(`${p.by} meldet: „${it.name}“ zurückgegeben. Jetzt zurückbuchen?`, 'Zurückbuchen')) returnItem(it);
}
function sendLoanReminder(it) {
  const p = personById(it.loan.person);
  const txt = it.loan.due && it.loan.due < todayISO() ? t('{0}, kurze Erinnerung: „{1}“ war bis {2} ausgeliehen. Danke!', greet(p), it.name, fmtDate(it.loan.due))
    : t('{0}, kurze Erinnerung: „{1}“ hätte ich gern bis {2} zurück. Danke!', greet(p), it.name, fmtDate(it.loan.due));
  window.open(waLink(p?.tel, txt), '_blank');
  hist(it, 'erinnert', 'Erinnerung gesendet'); saveItem(it);
}

// ---------- Erinnerungen ----------
function reminderForm(it, r = null) {
  const isNew = !r; r = r || { id: uid(), subject: '', date: todayISO(), repeat: '' };
  const subjects = ['Prüfung', 'Wartung', 'Garantie endet', 'Batterie tauschen', 'Inspektion', 'Kalibrierung', 'Rückgabe'];
  const sh = sheet(isNew ? 'Neue Erinnerung' : 'Erinnerung', `<p>${esc(it.name)}</p>
    <label>Betreff</label><input type="text" id="rS" list="rSl" value="${esc(r.subject)}" placeholder="frei wählbar"><datalist id="rSl">${subjects.map(s => `<option value="${s}">`).join('')}</datalist>
    <div class="row"><div><label>Datum</label><input type="date" id="rD" value="${r.date}"></div><div><label>Wiederholen alle … Monate</label><input type="number" id="rR" min="0" value="${esc(r.repeat)}"></div></div>
    <label>Notiz</label><input type="text" id="rN" value="${esc(r.note)}">
    <div class="btns"><button class="btn" id="rOk">Speichern</button>${isNew ? '' : '<button class="btn sec" id="rIcs">📅 In Kalender</button><button class="btn danger" id="rDel">Löschen</button>'}</div>`);
  $('#rOk', sh.el).onclick = async () => {
    r.subject = $('#rS', sh.el).value.trim() || 'Erinnerung'; r.date = $('#rD', sh.el).value; r.repeat = $('#rR', sh.el).value; r.note = $('#rN', sh.el).value.trim();
    if (isNew) (it.reminders ||= []).push(r); hist(it, 'erinnerung', `Erinnerung „${r.subject}“ ${fmtDate(r.date)}`); await saveItem(it); sh.close(true); render();
  };
  if (!isNew) {
    $('#rIcs', sh.el).onclick = () => remIcs(it, r);
    $('#rDel', sh.el).onclick = async () => { it.reminders = it.reminders.filter(x => x !== r); await saveItem(it); sh.close(true); render(); };
  }
}
async function remIcs(it, r) {
  const ics = makeICS({ uidStr: r.id, title: `${r.subject}: ${it.name}`, date: r.date, desc: [it.shortId, locPath(it.location), r.note].filter(Boolean).join('\n') });
  await shareFiles([new File([ics], `${r.subject}-${it.shortId}.ics`.replace(/[^\w.-]+/g, '_'), { type: 'text/calendar' })], `${r.subject}: ${it.name}`, r.subject);
}
function renderErinnerungen() {
  const all = [];
  for (const it of S.items) if (!['geloescht', 'verkauft', 'weg'].includes(it.status)) for (const r of it.reminders || []) all.push({ it, r });
  all.sort((a, b) => a.r.date.localeCompare(b.r.date));
  $('#top').innerHTML = `<h1>Termine & Erinnerungen <span class="sub">${t('{0} fällig', all.filter(x => x.r.date <= todayISO()).length)}</span></h1>`;
  const loans = S.items.filter(i => i.status === 'verliehen' && i.loan?.due).sort((a, b) => a.loan.due.localeCompare(b.loan.due));
  $('main').innerHTML = `
    ${loans.length ? `<h3>Rückgaben</h3>${loans.map(it => `<div class="card" data-item="${it.id}"><b>${esc(it.name)}</b> · ${esc(personById(it.loan.person)?.name || '?')}<br><span class="${it.loan.due < todayISO() ? 'overdue' : 'hint'}">zurück bis ${fmtDate(it.loan.due)}</span></div>`).join('')}` : ''}
    <h3>Erinnerungen</h3>
    ${all.length ? all.map(({ it, r }, i) => `<div class="card"><div style="display:flex;gap:10px;align-items:center">${itemThumb(it)}<div style="flex:1"><b>${esc(r.subject)}</b> – ${esc(it.name)}<br>
      <span class="${r.date <= todayISO() ? 'overdue' : 'hint'}">${fmtDate(r.date)}${r.repeat ? ' · alle ' + r.repeat + ' Monate' : ''}</span></div></div>
      <div class="btns"><button class="btn small" data-done="${i}">Erledigt</button><button class="btn sec small" data-edit="${i}">Bearbeiten</button><button class="btn sec small" data-ics="${i}">📅</button></div></div>`).join('')
      : '<div class="empty">Keine Erinnerungen. Im Gegenstand unter „+ Erinnerung“ anlegen – Betreff frei wählbar (Prüfung, Wartung, Garantie …).</div>'}`;
  $$('[data-item]').forEach(el => el.onclick = () => openItem(S.items.find(i => i.id === el.dataset.item)));
  $$('[data-done]').forEach(b => b.onclick = async () => { const { it, r } = all[b.dataset.done];
    if (r.repeat > 0) { r.date = addMonths(r.date, r.repeat); hist(it, 'erledigt', `${r.subject} erledigt, nächste ${fmtDate(r.date)}`); }
    else { it.reminders = it.reminders.filter(x => x !== r); hist(it, 'erledigt', `${r.subject} erledigt`); }
    await saveItem(it); render(); });
  $$('[data-edit]').forEach(b => b.onclick = () => { const { it, r } = all[b.dataset.edit]; reminderForm(it, r); });
  $$('[data-ics]').forEach(b => b.onclick = () => { const { it, r } = all[b.dataset.ics]; remIcs(it, r); });
}

// ---------- Orte ----------
function renderOrte() {
  $('#top').innerHTML = `<h1>Orte & Freigaben <span class="sub">${t('{0} Orte', S.locations.length)}</span></h1><div class="btns" style="margin:0"><button class="btn small" id="newLoc">+ Ort</button><button class="btn sec small" id="lblLoc">QR-Etiketten für Orte</button></div>`;
  $('#newLoc').onclick = () => locForm(null, null);
  $('#lblLoc').onclick = () => printLabels(S.locations, true);
  const count = id => S.items.filter(i => locDescendants(id).includes(i.location) && !['geloescht', 'verkauft', 'weg', 'geliehen'].includes(i.status)).length;
  const walk = (pid, d) => locChildren(pid).map(l => { const sh = locSharing(l.id); const own = l.sharing && l.sharing.mode !== 'erben';
    return `<div class="node" data-loc="${l.id}" style="padding-left:${8 + d * 18}px">${({ Ort: '🏠', Raum: '🚪', Möbel: '🗄', Kiste: '📦', Fahrzeug: '🚗' })[l.type] || '📍'} ${esc(l.name)}
      <span class="badge ${sh.mode !== 'persoenlich' ? 'shared' : ''}">${own ? '' : '↳ '}${esc(t({ persoenlich: 'persönlich', spielwiese: 'Spielwiese' }[sh.mode] || 'geteilt'))}</span>${l.gps ? '<span class="badge">GPS</span>' : ''}<span class="cnt">${count(l.id)}</span></div>` + walk(l.id, d + 1); }).join('');
  $('main').innerHTML = S.locations.length ? `<div class="card tree">${walk(null, 0)}</div><p class="hint">Freigaben werden an Unterorte vererbt (↳). Abweichende Einstellung je Unterort möglich.</p>`
    : `<div class="empty">Noch keine Orte. Lege z. B. „Wohnung“, „Keller“, „Auto“, „Büro“ an – mit GPS, damit neue Fotos automatisch zugeordnet werden.</div>`;
  $$('[data-loc]').forEach(el => el.onclick = () => openLocation(locById(el.dataset.loc)));
}
function openLocation(l) {
  const sh = sheet(l.name, `<p class="hint">${esc(locPath(l.id))} · ${esc(l.type)}</p>
    <dl class="kv"><dt>Freigabe</dt><dd>${esc(sharingLabel(l.id))}${l.sharing?.mode === 'erben' || !l.sharing ? ` <span class="hint">(${locSharing(l.id).from ? esc(t('geerbt von {0}', locSharing(l.id).from.name)) : t('geerbt')})</span>` : ''}</dd>
    ${(locSharing(l.id).members || []).map(m => `<dt>${esc(personById(m.person)?.name || '?')}</dt><dd>${ROLES[m.role]}</dd>`).join('')}
    <dt>GPS</dt><dd>${l.gps ? `${l.gps.lat.toFixed(5)}, ${l.gps.lng.toFixed(5)} (±${l.gps.radius} m)` : '–'}</dd></dl>
    <div class="qr" style="text-align:center;margin-top:10px">${qrSvg('LOC:' + l.id, 3)}</div>
    <div class="btns"><button class="btn" id="oItems">Inhalt anzeigen</button><button class="btn sec" id="oCap">Hier erfassen</button><button class="btn sec" id="oSub">+ Unterort</button><button class="btn sec" id="oEdit">Bearbeiten & Freigabe</button><button class="btn sec" id="oLbl">Etikett drucken</button><button class="btn danger" id="oDel">Löschen</button></div>`);
  $('#oItems', sh.el).onclick = () => { sh.close(true); S.view = 'inventar'; S.filter.loc = l.id; S.filter.status = 'aktiv'; render(); };
  $('#oCap', sh.el).onclick = () => { sh.close(true); S.meta.sessionLocation = { id: l.id, at: Date.now() }; saveMeta(); capture({ location: l.id }); };
  $('#oSub', sh.el).onclick = () => { sh.close(true); locForm(null, l.id); };
  $('#oEdit', sh.el).onclick = () => { sh.close(true); locForm(l); };
  $('#oLbl', sh.el).onclick = () => { sh.close(true); printLabels([l], true); };
  $('#oDel', sh.el).onclick = async () => {
    if (locChildren(l.id).length || S.items.some(i => i.location === l.id)) return toast('Ort enthält noch Unterorte oder Gegenstände');
    if (await confirmBox(`Ort „${l.name}“ löschen?`, 'Löschen', true)) { S.locations = S.locations.filter(x => x !== l); await DB.del('locations', l.id); sh.close(true); render(); }
  };
}
function locForm(l, parent) {
  const isNew = !l; l = l || { id: uid(), name: '', type: parent ? 'Raum' : 'Ort', parent: parent || '', gps: null, wifi: '', sharing: { mode: parent ? 'erben' : 'persoenlich', members: [] } };
  const members = JSON.parse(JSON.stringify(l.sharing?.members || []));
  const sh = sheet(isNew ? 'Neuer Ort' : 'Ort bearbeiten', `
    <label>Name</label><input type="text" id="oN" value="${esc(l.name)}" placeholder="z. B. Keller, Regal 3, Kiste 12, Auto">
    <div class="row"><div><label>Typ</label><select id="oT">${LOC_TYPES.map(t => `<option value="${t}" ${t === l.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label>Liegt in</label><select id="oP">${locOptions(l.parent, true, '– oberste Ebene –')}</select></div></div>
    <label>GPS-Position (für automatische Zuordnung)</label>
    <div class="row"><input type="text" id="oG" readonly value="${l.gps ? l.gps.lat.toFixed(5) + ', ' + l.gps.lng.toFixed(5) : ''}" placeholder="keine"><input type="number" id="oR" style="max-width:110px" value="${l.gps?.radius || 150}" title="Radius m"><button class="btn sec" style="flex:none" id="oHere">📍 Hier</button></div>
    <h3>Freigabe & Besitzer</h3>
    <select id="oM"><option value="erben">Vom übergeordneten Ort erben</option><option value="persoenlich">Persönlich (nur ich)</option><option value="geteilt">Geteilt</option><option value="spielwiese">Spielwiese (alle dürfen alles)</option></select>
    <div id="oMem"></div><button class="btn sec small" id="oAddM" style="margin-top:6px">+ Mitglied</button>
    <p class="hint">Im Prototyp wird die Freigabe gespeichert und angezeigt. Die Synchronisation mit den Geräten der Mitglieder folgt in einer späteren Version.</p>
    <div class="btns"><button class="btn" id="oOk">Speichern</button></div>`);
  $('#oM', sh.el).value = l.sharing?.mode || 'persoenlich';
  if (!$('#oP', sh.el).value) $('#oM option[value=erben]', sh.el).disabled = !l.parent;
  const drawM = () => {
    const mode = $('#oM', sh.el).value; const show = mode === 'geteilt' || mode === 'spielwiese';
    $('#oAddM', sh.el).style.display = show ? '' : 'none';
    $('#oMem', sh.el).innerHTML = show ? members.map((m, i) => `<div class="row" style="margin-top:6px"><select data-mp="${i}">${personOptions(m.person)}</select>
      <select data-mr="${i}" style="max-width:140px">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${m.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn sec small" style="flex:none" data-mx="${i}">✕</button></div>`).join('') : '';
    $$('[data-mp]', sh.el).forEach(s => s.onchange = () => members[s.dataset.mp].person = s.value);
    $$('[data-mr]', sh.el).forEach(s => s.onchange = () => members[s.dataset.mr].role = s.value);
    $$('[data-mx]', sh.el).forEach(b => b.onclick = () => { members.splice(b.dataset.mx, 1); drawM(); });
  };
  drawM(); $('#oM', sh.el).onchange = drawM;
  $('#oAddM', sh.el).onclick = async () => { let p = S.persons.length ? null : await pickOrCreatePerson(); members.push({ person: p?.id || '', role: $('#oM', sh.el).value === 'spielwiese' ? 'bearbeiter' : 'besitzer' }); drawM(); };
  $('#oHere', sh.el).onclick = async () => { $('#oG', sh.el).value = 'wird ermittelt …'; const p = await getPosition(10000);
    if (!p) { $('#oG', sh.el).value = ''; return toast('Standort nicht verfügbar'); } l._gps = { lat: p.lat, lng: p.lng }; $('#oG', sh.el).value = `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} (±${Math.round(p.acc)} m)`; };
  $('#oOk', sh.el).onclick = async () => {
    l.name = $('#oN', sh.el).value.trim(); if (!l.name) return toast('Name fehlt');
    const np = $('#oP', sh.el).value; if (np && locDescendants(l.id).includes(np)) return toast('Ort kann nicht in sich selbst liegen');
    l.type = $('#oT', sh.el).value; l.parent = np;
    if (l._gps) { l.gps = { ...l._gps, radius: Number($('#oR', sh.el).value) || 150 }; delete l._gps; } else if (l.gps) l.gps.radius = Number($('#oR', sh.el).value) || 150;
    l.sharing = { mode: $('#oM', sh.el).value === 'erben' && !np ? 'persoenlich' : $('#oM', sh.el).value, members: members.filter(m => m.person) };
    await saveLoc(l); sh.close(true); render();
  };
}

// ---------- Verleih-Übersicht & Personen ----------
function renderLeihe() {
  const lent = S.items.filter(i => i.status === 'verliehen');
  const borrowed = S.items.filter(i => i.status === 'geliehen');
  $('#top').innerHTML = `<h1>Verleih & Personen <span class="sub">${t('{0} verliehen · {1} geliehen', lent.length, borrowed.length)}</span></h1>
    <div class="btns" style="margin:0"><button class="btn small" id="scanH">⌗ Übergabe scannen</button><button class="btn sec small" id="newP">+ Person</button></div>`;
  $('#scanH').onclick = async () => handleScannedCode(await scanQR());
  $('#newP').onclick = async () => { await pickOrCreatePerson(); render(); };
  const row = it => `<div class="item" data-id="${it.id}">${itemThumb(it)}<div class="meta"><div class="name">${esc(it.name)}</div><div class="info">${it.status === 'verliehen' ? esc(it.loan.due ? t('an {0} bis {1}', personById(it.loan.person)?.name || '?', fmtDate(it.loan.due)) : t('an {0}', personById(it.loan.person)?.name || '?')) : esc(it.borrowedFrom?.due ? t('von {0} bis {1}', it.borrowedFrom?.name, fmtDate(it.borrowedFrom.due)) : t('von {0}', it.borrowedFrom?.name))}</div></div>${statusBadge(it)}</div>`;
  $('main').innerHTML = `<h3>Verliehen</h3><div class="list">${lent.map(row).join('') || '<p class="hint">Nichts verliehen.</p>'}</div>
    <h3>Von anderen geliehen</h3><div class="list">${borrowed.map(row).join('') || '<p class="hint">Nichts geliehen.</p>'}</div>
    <h3>Personen</h3><div class="card tree">${S.persons.slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => { const n = lent.filter(i => i.loan.person === p.id).length;
      return `<div class="node" data-p="${p.id}">👤 ${esc(p.name)}${p.fromContacts ? ' <span class="badge">Kontakt</span>' : ''}<span class="cnt">${n ? t('{0} verliehen', n) : ''}</span></div>`; }).join('') || '<p class="hint" style="padding:8px">Noch keine Personen.</p>'}</div>`;
  $$('[data-id]').forEach(el => el.onclick = () => openItem(S.items.find(i => i.id === el.dataset.id)));
  $$('[data-p]').forEach(el => el.onclick = () => openPerson(personById(el.dataset.p)));
}
function openPerson(p) {
  const items = S.items.filter(i => i.loan?.person === p.id || (i.loans || []).some(l => l.person === p.id) || i.sale?.buyer === p.id);
  const sh = sheet(p.name, `<dl class="kv"><dt>Telefon</dt><dd>${esc(p.tel || '–')}</dd><dt>E-Mail</dt><dd>${esc(p.email || '–')}</dd>${p.note ? `<dt>Notiz</dt><dd>${esc(p.note)}</dd>` : ''}</dl>
    <h3>Leih- und Verkaufshistorie</h3>${items.map(i => `<div class="card" style="padding:8px">${esc(i.name)} – ${i.loan?.person === p.id ? 'hat es aktuell' : i.sale?.buyer === p.id ? 'gekauft' : 'früher geliehen'}</div>`).join('') || '<p class="hint">Keine.</p>'}
    <div class="btns"><button class="btn sec" id="pE">Bearbeiten</button><button class="btn danger" id="pD">Löschen</button></div>`);
  $('#pE', sh.el).onclick = async () => { sh.close(true); await personForm(p); render(); };
  $('#pD', sh.el).onclick = async () => { if (items.length) return toast('Person hat noch Vorgänge'); if (await confirmBox('Person löschen?', 'Löschen', true)) { S.persons = S.persons.filter(x => x !== p); await DB.del('persons', p.id); sh.close(true); render(); } };
}

// ---------- Etiketten ----------
function printLabels(list, isLoc = false) {
  const pr = $('#print');
  pr.innerHTML = `<div class="labels">${list.map(x => `<div class="label">${qrSvg((isLoc ? 'LOC:' : 'INV:') + x.id, 3)}<div><b>${esc(x.name)}</b><br>${esc(isLoc ? locPath(x.id) : x.shortId)}</div></div>`).join('')}</div>`;
  pr.classList.add('on'); setTimeout(() => { window.print(); pr.classList.remove('on'); }, 200);
}

// ---------- Mehr: Einstellungen, Backup ----------
function renderMehr() {
  const ai = S.meta.ai, cl = S.meta.cloud || {}, prov = cl.provider || 'none';
  let tzs = []; try { tzs = Intl.supportedValuesOf('timeZone'); } catch (e) { tzs = ['Europe/Berlin', 'Europe/London', 'America/New_York', 'Asia/Tokyo']; }
  const sysTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const connected = cloudConnected();
  const avail = { google: !!googleId(), dropbox: !!dropboxKey() };
  $('#top').innerHTML = `<h1>Einstellungen & Sicherung</h1>`;
  $('main').innerHTML = `
    <div class="card"><button class="btn sec" id="introBtn" style="width:100%">📖 Einführung starten</button></div>
    <div class="card"><label>Mein Name (erscheint bei Übergaben)</label><input type="text" id="me" value="${esc(S.meta.me)}" placeholder="${esc(t('Ich'))}"></div>
    <div class="card"><h3 style="margin-top:0">Sprache & Region</h3>
      <label>Sprache</label><select id="sLang" data-nt><option value="system">${t('System')} (${esc(I18N.langs.find(l => l.code === I18N.lang)?.name || I18N.lang)})</option>${I18N.langs.map(l => `<option value="${l.code}">${esc(l.name)}</option>`).join('')}</select>
      <div class="row"><div><label>Zeitformat</label><select id="sH12"><option value="system">System</option><option value="24">24:00</option><option value="12">AM/PM</option></select></div>
        <div><label>Währung</label><select id="sCur" data-nt>${['EUR', 'CHF', 'USD', 'GBP', 'PLN', 'CZK', 'SEK', 'DKK', 'NOK', 'JPY', 'CNY', 'INR'].map(c => `<option value="${c}">${c}</option>`).join('')}</select></div></div>
      <label>Zeitzone</label><select id="sTz" data-nt><option value="system">${t('System')} (${esc(sysTz)})</option>${tzs.map(z => `<option value="${esc(z)}">${esc(z.replace(/_/g, ' '))}</option>`).join('')}</select>
      <p class="hint">Beispiel: <span data-nt>${esc(fmtDateTime(Date.now()))} · ${esc(fmtEUR(1234.5))}</span></p></div>
    <div class="card"><h3 style="margin-top:0">Sicherung</h3>
      <p class="hint">Letzte Sicherung: <span data-nt>${S.meta.lastBackup ? esc(fmtDateTime(S.meta.lastBackup)) : ''}</span>${S.meta.lastBackup ? '' : 'noch nie'}</p>
      <label>Sicherungsziel</label><select id="bProv"><option value="none">Nur Datei (manuell)</option><option value="google" ${avail.google ? '' : 'disabled'}>Google Drive</option><option value="dropbox" ${avail.dropbox ? '' : 'disabled'}>Dropbox</option></select>
      ${!avail.google || !avail.dropbox ? `<p class="hint">${!avail.google && !avail.dropbox ? 'Cloud-Sicherung ist in dieser Version noch nicht eingerichtet.' : 'Ein Anbieter ist in dieser Version noch nicht eingerichtet.'}</p>` : ''}
      ${prov !== 'none' ? `<p>${connected ? '✅ Verbunden mit' : '⚪ Nicht verbunden:'} <span data-nt>${CLOUD_NAMES[prov]}</span></p>
        <div class="btns">${connected ? '<button class="btn" id="bNow">☁ Jetzt sichern</button><button class="btn sec" id="bRest">⬇ Aus der Cloud wiederherstellen</button><button class="btn sec small" id="bDisc">Trennen</button>' : '<button class="btn" id="bConn">Verbinden</button>'}</div>
        <label><input type="checkbox" id="bAuto" ${S.meta.autoBackup ? 'checked' : ''}> Automatisch sichern beim Öffnen, wenn die letzte Sicherung älter als 24 h ist</label>
        <p class="hint">${prov === 'dropbox' ? 'Gespeichert wird im Dropbox-Ordner „Apps/SmolInv“. Die App sieht nur diesen Ordner.' : 'Gespeichert wird im Drive-Ordner „SmolInv-Backup“. Die App sieht nur Dateien, die sie selbst angelegt hat.'} Es bleiben die letzten 10 Sicherungen erhalten. KI-Schlüssel und Anmeldedaten werden nicht mitgesichert.</p>` : ''}
      <h3>Sicherungsdatei</h3>
      <div class="btns"><button class="btn sec" id="bFile">⬇ Sicherungsdatei speichern</button><button class="btn sec" id="bImp">⬆ Sicherung einspielen</button></div>
      <details style="margin-top:10px"><summary class="hint">Eigene App-Kennungen (für Entwickler)</summary>
        <label>Google OAuth Client-ID</label><input type="text" id="gCid" data-nt value="${esc(S.meta.gClientId)}" placeholder="${esc(CONFIG.googleClientId || 'xxxx.apps.googleusercontent.com')}">
        <label>Dropbox App-Key</label><input type="text" id="dKey" data-nt value="${esc(S.meta.dbxKey)}" placeholder="${esc(CONFIG.dropboxAppKey || 'App-Key')}"></details></div>
    <div class="card"><h3 style="margin-top:0">KI-Erkennung</h3>
      <p class="hint">Basis: On-Device (offline nach erstem Laden, Barcodes, grobe englische Begriffe). Optional: eigene Cloud-KI koppeln für Namen, Beschreibung, Kategorie und Anzeigentexte in deiner Sprache. Der Schlüssel bleibt auf diesem Gerät.</p>
      <label>Anbieter</label><select id="aiP"><option value="none">Nur On-Device</option><option value="anthropic">Anthropic (Claude)</option><option value="gemini">Google Gemini</option><option value="openai">OpenAI</option></select>
      <label>API-Schlüssel</label><input type="password" id="aiK" value="${esc(ai.key)}" autocomplete="off">
      <label>${t('Modell (leer = Standard)')}</label><input type="text" id="aiM" data-nt value="${esc(ai.model)}" placeholder="claude-sonnet-5-5 · gemini-3.5-flash-lite · gpt-4o-mini">
      <label>Beschreibungsstil</label><select id="aiS"><option value="standard">Standard</option><option value="kurz">Kurz & knapp</option><option value="ausfuehrlich">Ausführlich</option></select>
      <label>Eigene Anweisungen (optional)</label><textarea id="aiC" data-nt maxlength="${AI_CUSTOM_MAX}" placeholder="${esc(t('z. B. Werkzeug immer mit Spannung und Akkutyp nennen; Bücher mit Autor und ISBN'))}">${esc(S.meta.aiCustom || '')}</textarea>
      <p class="hint">Wird zusätzlich zum Stil an die KI gegeben. Antwortformat und Kategorien bleiben fest, damit die Felder richtig befüllt werden.</p>
      <div class="btns"><button class="btn sec small" id="aiT">Verbindung testen</button></div></div>
    <div class="card"><h3 style="margin-top:0">Export</h3><div class="btns"><button class="btn sec" id="eCsv">CSV (Excel)</button><button class="btn sec" id="eLbl">QR-Etiketten aller Gegenstände</button></div></div>
    <div class="card"><h3 style="margin-top:0">Kategorien</h3><p class="hint">${Object.entries(S.meta.categories).map(([k, v]) => `<b>${esc(k)}</b>: ${v.map(x => `<span>${esc(x)}</span>`).join(', ')}`).join('<br>')}</p>
      <div class="btns"><button class="btn sec small" id="cAdd">+ Hauptkategorie</button></div></div>
    <div class="card"><h3 style="margin-top:0">Kontakt</h3><p class="hint">${esc(t('Fragen, Fehler oder Wünsche? Schreib mir über das Kontaktformular oder per E-Mail an {0}.', CONTACT.mail))}</p>
      <div class="btns"><button class="btn sec small" id="kOpen">✉️ ${esc(t('Nachricht schreiben'))}</button></div></div>
    <div class="card"><h3 style="margin-top:0">Prototyp</h3><div class="btns"><button class="btn sec small" id="demo2">Beispieldaten laden</button><button class="btn danger small" id="wipe">Alle Daten löschen</button></div>
      <p class="hint" data-nt>© 2026 semock001 · <a href="https://github.com/semock001/SmolInv/blob/main/LICENSE" target="_blank" rel="noopener">AGPL-3.0</a> · <a href="https://github.com/semock001/SmolInv" target="_blank" rel="noopener">${t('Quellcode')}</a> · <a href="https://github.com/semock001/SmolInv/blob/main/THIRD_PARTY_LICENSES.md" target="_blank" rel="noopener">${t('Fremdlizenzen')}</a> · <a href="https://github.com/semock001/SmolInv/tree/main/i18n" target="_blank" rel="noopener">${t('Übersetzen helfen')}</a><br><a href="impressum.html" target="_blank" rel="noopener">${t('Impressum')}</a> · <a href="datenschutz.html" target="_blank" rel="noopener">${t('Datenschutz')}</a></p>
      <p class="hint">SmolInv · Prototyp-Version 0.8 · Daten nur lokal in diesem Browser. <span data-nt>Build ${esc(typeof BUILD === 'string' ? BUILD : 'dev')} UTC</span></p></div>`;
  $('#sLang').value = S.meta.lang || 'system'; $('#sH12').value = S.meta.hour12 || 'system'; $('#sTz').value = S.meta.tz || 'system'; $('#sCur').value = S.meta.currency || 'EUR';
  $('#sLang').onchange = async e => { S.meta.lang = e.target.value; await saveMeta(); await loadLanguage(); startTranslator(); render(); };
  $('#sH12').onchange = e => { S.meta.hour12 = e.target.value; saveMeta(); render(); };
  $('#sTz').onchange = e => { S.meta.tz = e.target.value; saveMeta(); render(); };
  $('#sCur').onchange = e => { S.meta.currency = e.target.value; saveMeta(); render(); };
  $('#aiP').value = ai.provider; $('#bProv').value = prov;
  $('#introBtn').onclick = startIntro;
  const saveAi = () => { S.meta.ai = { provider: $('#aiP').value, key: $('#aiK').value.trim(), model: $('#aiM').value.trim() }; saveMeta(); };
  ['#aiP', '#aiK', '#aiM'].forEach(s => $(s).onchange = saveAi);
  $('#aiS').value = S.meta.aiStyle || 'standard';
  $('#aiS').onchange = e => { S.meta.aiStyle = e.target.value; saveMeta(); toast(t('Gespeichert')); };
  $('#aiC').onchange = e => { S.meta.aiCustom = e.target.value.slice(0, AI_CUSTOM_MAX); saveMeta(); toast(t('Gespeichert')); };
  $('#me').onchange = e => { S.meta.me = DEFAULT_ME.includes(e.target.value.trim()) ? '' : e.target.value.trim(); saveMeta(); };
  $('#gCid').onchange = e => { S.meta.gClientId = e.target.value.trim(); saveMeta(); render(); };
  $('#dKey').onchange = e => { S.meta.dbxKey = e.target.value.trim(); saveMeta(); render(); };
  $('#bProv').onchange = async e => { const old = cloudOf(prov); if (old && connected) await old.disconnect(); S.meta.cloud = { ...S.meta.cloud, provider: e.target.value }; await saveMeta(); render(); };
  const bc = $('#bConn'); if (bc) bc.onclick = async () => {
    try { if (prov === 'dropbox') await Dropbox.connect(); else await Google.token(true); toast(t('Verbunden')); render(); if (await confirmBox(t('Jetzt die erste Sicherung erstellen?'), t('Jetzt sichern'))) runBackup(true); }
    catch (e) { toast(t('Verbindung fehlgeschlagen: {0}', e.message), 5000); }
  };
  const bn = $('#bNow'); if (bn) bn.onclick = () => runBackup(true);
  const br = $('#bRest'); if (br) br.onclick = cloudRestore;
  const bd = $('#bDisc'); if (bd) bd.onclick = async () => { await cloudOf(prov).disconnect(); await saveMeta(); render(); };
  const ba = $('#bAuto'); if (ba) ba.onchange = e => { S.meta.autoBackup = e.target.checked; saveMeta(); };
  $('#aiT').onclick = async () => { saveAi(); const b = $('#aiT'); b.innerHTML = '<span class="spinner"></span>'; try { const r = await AI.text('Reply only with: OK'); toast(t('Verbindung ok: {0}', r.trim().slice(0, 20))); } catch (e) { toast(t('Fehler: {0}', e.message), 5000); } b.textContent = t('Verbindung testen'); };
  $('#bFile').onclick = async () => { const blob = await backupBlob(); await shareFiles([new File([blob], backupName(), { type: 'application/json' })], 'SmolInv', 'SmolInv'); S.meta.lastBackup = Date.now(); saveMeta(); };
  $('#bImp').onclick = importBackup;
  $('#eCsv').onclick = exportCsv;
  $('#eLbl').onclick = () => printLabels(S.items.filter(i => !['geloescht', 'verkauft', 'weg', 'geliehen'].includes(i.status)));
  $('#cAdd').onclick = async () => { const n = await askText(t('Neue Hauptkategorie'), t('Name')); if (n && !S.meta.categories[n]) { S.meta.categories[n] = []; saveMeta(); render(); } };
  $('#demo2').onclick = loadDemo;
  $('#kOpen').onclick = contactForm;
  $('#wipe').onclick = async () => { if (await confirmBox(t('Wirklich ALLE Daten auf diesem Gerät löschen?'), t('Alles löschen'), true)) { for (const s of ['items', 'locations', 'persons', 'photos']) await DB.clear(s); S.items = []; S.locations = []; S.persons = []; S.meta.counter = 0; saveMeta(); render(); } };
}
// ---------- Sicherung: Datei, Google Drive, Dropbox ----------
const backupName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `smolinv-backup-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.json`; };
const BACKUP_KEEP = 10;
async function backupBlob() {
  const photos = await DB.all('photos');
  // Geheimnisse (KI-Schlüssel, Cloud-Anmeldung) bleiben auf dem Gerät
  const meta = { ...S.meta, ai: { ...S.meta.ai, key: '' }, cloud: { provider: S.meta.cloud?.provider || 'none' } };
  delete meta.gClientId; delete meta.dbxKey;
  return new Blob([JSON.stringify({ app: 'smolinv', version: 2, created: new Date().toISOString(), meta, items: S.items, locations: S.locations, persons: S.persons, photos })], { type: 'application/json' });
}
async function importBackup() {
  const f = await pickFile(false, 'application/json,.json'); if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch (e) { return toast(t('Datei ungültig')); }
  return importBackupData(d);
}
async function importBackupData(d) {
  if (!['inventar', 'smolinv'].includes(d.app)) return toast(t('Keine SmolInv-Sicherung'));
  if (!(await confirmBox(t('Sicherung vom {0} mit {1} Gegenständen einspielen? Aktuelle Daten werden ersetzt.', fmtDateTime(d.created), d.items.length), t('Einspielen'), true))) return;
  for (const s of ['items', 'locations', 'persons', 'photos']) await DB.clear(s);
  for (const x of d.items) await DB.put('items', x); for (const x of d.locations) await DB.put('locations', x); for (const x of d.persons) await DB.put('persons', x); for (const x of d.photos) await DB.put('photos', x);
  const keep = { ai: S.meta.ai, cloud: S.meta.cloud, gClientId: S.meta.gClientId, dbxKey: S.meta.dbxKey, lang: S.meta.lang, hour12: S.meta.hour12, tz: S.meta.tz };
  S.meta = Object.assign(S.meta, d.meta, keep); await saveMeta();
  S.items = d.items; S.locations = d.locations; S.persons = d.persons; render(); toast(t('Sicherung eingespielt'));
}
const googleId = () => S.meta.gClientId || CONFIG.googleClientId;
const dropboxKey = () => S.meta.dbxKey || CONFIG.dropboxAppKey;
const CLOUD_NAMES = { google: 'Google Drive', dropbox: 'Dropbox' };

// Google Drive: Anmeldung über Google Identity Services, Zugriff nur auf eigene Dateien (drive.file)
let gToken = null;
const Google = {
  async token(interactive) {
    if (gToken && gToken.exp > Date.now()) return gToken.t;
    if (!googleId()) throw new Error(t('Google-Sicherung ist in dieser Version nicht eingerichtet'));
    if (!interactive) throw new Error('needs-login');
    await loadScript('https://accounts.google.com/gsi/client');
    gToken = await new Promise((res, rej) => {
      const c = google.accounts.oauth2.initTokenClient({ client_id: googleId(), scope: 'https://www.googleapis.com/auth/drive.file',
        callback: r => r.error ? rej(new Error(r.error)) : res({ t: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 }),
        error_callback: e => rej(new Error(e.type || t('Anmeldung abgebrochen'))) });
      c.requestAccessToken({ prompt: S.meta.cloud?.googleOk ? '' : 'consent' });
    });
    S.meta.cloud = { ...S.meta.cloud, googleOk: true }; saveMeta();
    return gToken.t;
  },
  async folder(H) {
    const q = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent("name='SmolInv-Backup' and mimeType='application/vnd.google-apps.folder' and trashed=false")}&fields=files(id)`, { headers: H })).json();
    return q.files?.[0]?.id || (await (await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'SmolInv-Backup', mimeType: 'application/vnd.google-apps.folder' }) })).json()).id;
  },
  async upload(blob, name, interactive) {
    const H = { Authorization: 'Bearer ' + await this.token(interactive) }, folder = await this.folder(H);
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify({ name, parents: [folder] })], { type: 'application/json' })); form.append('file', blob);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: H, body: form });
    if (!r.ok) throw new Error('Upload ' + r.status);
  },
  async list(interactive) {
    const H = { Authorization: 'Bearer ' + await this.token(interactive) }, folder = await this.folder(H);
    const j = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${folder}' in parents and trashed=false`)}&orderBy=createdTime desc&fields=files(id,name,createdTime,size)`, { headers: H })).json();
    return (j.files || []).map(f => ({ id: f.id, name: f.name, date: f.createdTime, size: +f.size || 0 }));
  },
  async download(id) { const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: { Authorization: 'Bearer ' + await this.token(true) } }); if (!r.ok) throw new Error('Download ' + r.status); return r.json(); },
  async remove(id) { await fetch('https://www.googleapis.com/drive/v3/files/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + await this.token(false) } }); },
  async disconnect() { if (gToken && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(gToken.t, () => {}); gToken = null; S.meta.cloud = { ...S.meta.cloud, googleOk: false }; },
};

// Dropbox: PKCE ohne App-Secret, Zugriff nur auf den App-Ordner /Apps/SmolInv
let dbxToken = null;
const Dropbox = {
  async connect() {
    if (!dropboxKey()) throw new Error(t('Dropbox-Sicherung ist in dieser Version nicht eingerichtet'));
    const verifier = bytesToB64u(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = bytesToB64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const url = `https://www.dropbox.com/oauth2/authorize?client_id=${encodeURIComponent(dropboxKey())}&response_type=code&code_challenge=${challenge}&code_challenge_method=S256&token_access_type=offline`;
    window.open(url, '_blank', 'noopener');
    const code = await askText(t('Dropbox verbinden'), t('Nach „Zulassen“ zeigt Dropbox einen Zugangscode. Kopiere ihn und füge ihn hier ein:'));
    if (!code) throw new Error(t('Abgebrochen'));
    const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ code: code.trim(), grant_type: 'authorization_code', code_verifier: verifier, client_id: dropboxKey() }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error_description || j.error || r.status);
    dbxToken = { t: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
    S.meta.cloud = { ...S.meta.cloud, provider: 'dropbox', dbxRefresh: j.refresh_token }; await saveMeta();
  },
  async token() {
    if (dbxToken && dbxToken.exp > Date.now()) return dbxToken.t;
    const rt = S.meta.cloud?.dbxRefresh; if (!rt) throw new Error('needs-login');
    const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, client_id: dropboxKey() }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error_description || j.error || r.status);
    dbxToken = { t: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 }; return dbxToken.t;
  },
  async api(path, body) { const r = await fetch('https://api.dropboxapi.com/2/' + path, { method: 'POST', headers: { Authorization: 'Bearer ' + await this.token(), 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_summary || r.status); return j; },
  async upload(blob, name) {
    const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + await this.token(), 'Dropbox-API-Arg': JSON.stringify({ path: '/' + name, mode: 'overwrite', mute: true }), 'content-type': 'application/octet-stream' }, body: blob });
    if (!r.ok) throw new Error('Upload ' + r.status);
  },
  async list() { const j = await this.api('files/list_folder', { path: '' }); return j.entries.filter(e => e['.tag'] === 'file' && /\.json$/.test(e.name)).map(e => ({ id: e.id, name: e.name, date: e.server_modified, size: e.size })).sort((a, b) => b.date.localeCompare(a.date)); },
  async download(id) { const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: { Authorization: 'Bearer ' + await this.token(), 'Dropbox-API-Arg': JSON.stringify({ path: id }) } }); if (!r.ok) throw new Error('Download ' + r.status); return JSON.parse(await r.text()); },
  async remove(id) { await this.api('files/delete_v2', { path: id }); },
  async disconnect() { try { await fetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'POST', headers: { Authorization: 'Bearer ' + await this.token() } }); } catch (e) {} dbxToken = null; S.meta.cloud = { ...S.meta.cloud, dbxRefresh: '' }; },
};
const cloudOf = p => ({ google: Google, dropbox: Dropbox })[p];
const cloudConnected = () => { const p = S.meta.cloud?.provider; return p === 'dropbox' ? !!S.meta.cloud.dbxRefresh : p === 'google' ? !!S.meta.cloud.googleOk : false; };

async function runBackup(interactive) {
  const p = S.meta.cloud?.provider, C = cloudOf(p);
  if (!C) { if (interactive) toast(t('Bitte zuerst ein Sicherungsziel wählen')); return false; }
  try {
    if (interactive) toast(t('Sicherung läuft …'), 1500);
    await C.upload(await backupBlob(), backupName(), interactive);
    try { const all = await C.list(interactive); for (const f of all.slice(BACKUP_KEEP)) await C.remove(f.id); } catch (e) {}
    S.meta.lastBackup = Date.now(); S.backupDue = false; await saveMeta();
    toast(t('Gesichert in {0}', CLOUD_NAMES[p])); render(); return true;
  } catch (e) {
    if (e.message === 'needs-login') { S.backupDue = true; if (S.view === 'inventar') render(); }
    else if (interactive) toast(t('Sicherung fehlgeschlagen: {0}', e.message), 5000);
    return false;
  }
}
async function cloudRestore() {
  const p = S.meta.cloud?.provider, C = cloudOf(p); if (!C) return toast(t('Bitte zuerst ein Sicherungsziel wählen'));
  let files; try { files = await C.list(true); } catch (e) { return toast(t('Liste nicht abrufbar: {0}', e.message), 5000); }
  if (!files.length) return toast(t('Keine Sicherungen gefunden'));
  const sh = sheet(t('Wiederherstellen aus {0}', CLOUD_NAMES[p]), `<p class="hint">${t('Neueste zuerst. Beim Einspielen werden die Daten auf diesem Gerät ersetzt.')}</p>
    ${files.map((f, i) => `<div class="card" style="display:flex;align-items:center;gap:10px"><div style="flex:1"><b>${esc(fmtDateTime(f.date))}</b><br><span class="hint">${(f.size / 1048576).toFixed(1)} MB</span></div><button class="btn sec small" data-r="${i}">${t('Einspielen')}</button></div>`).join('')}`);
  $$('[data-r]', sh.el).forEach(b => b.onclick = async () => { b.innerHTML = '<span class="spinner"></span>'; try { const d = await C.download(files[+b.dataset.r].id); sh.close(true); await importBackupData(d); } catch (e) { toast(t('Fehler: {0}', e.message), 5000); b.textContent = t('Einspielen'); } });
}
async function autoBackupCheck() {
  if (!S.meta.autoBackup || !cloudConnected() || !S.items.length) return;
  if (S.meta.lastBackup && Date.now() - S.meta.lastBackup < 864e5) return;
  await runBackup(false);
}
function exportCsv() {
  const cols = ['shortId', 'name', 'desc', 'tags', 'cat', 'sub', 'standort', 'status', 'brand', 'model', 'serial', 'ean', 'qty', 'condition', 'buyDate', 'price', 'value', 'verliehen_an', 'rueckgabe', 'link', 'notes'];
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = S.items.filter(i => i.status !== 'geloescht').map(i => cols.map(c => q(c === 'tags' ? (i.tags || []).join(', ') : c === 'standort' ? locPath(i.location) : c === 'status' ? STATUS[i.status] : c === 'verliehen_an' ? personById(i.loan?.person)?.name : c === 'rueckgabe' ? i.loan?.due : i[c])).join(';'));
  download(`inventar-${todayISO()}.csv`, '\ufeff' + [cols.join(';'), ...rows].join('\r\n'), 'text/csv');
}

// ---------- Demo ----------
async function loadDemo() {
  const P = n => ({ id: uid(), name: n, tel: '', email: '' });
  const partner = P('Anna (Partnerin)'), tom = P('Tom Becker'), kollege = P('Markus (Kollege)');
  for (const p of [partner, tom, kollege]) await savePerson(p);
  const L = (name, type, parent, sharing) => ({ id: uid(), name, type, parent: parent?.id || '', sharing: sharing || { mode: 'erben', members: [] } });
  const wohnung = L('Wohnung', 'Ort', null, { mode: 'geteilt', members: [{ person: partner.id, role: 'besitzer' }] });
  const keller = L('Keller', 'Raum', wohnung), regal = L('Regal 3', 'Möbel', keller), kiste = L('Kiste 12 – Elektro', 'Kiste', regal);
  const boden = L('Dachboden', 'Raum', wohnung, { mode: 'spielwiese', members: [{ person: partner.id, role: 'bearbeiter' }] });
  const auto = L('Auto', 'Fahrzeug', null, { mode: 'persoenlich', members: [] });
  const buero = L('Büro (Firma)', 'Ort', null, { mode: 'geteilt', members: [{ person: kollege.id, role: 'besitzer' }] });
  for (const l of [wohnung, keller, regal, kiste, boden, auto, buero]) await saveLoc(l);
  const svgThumb = (emo, bg) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/><text x="50" y="66" font-size="52" text-anchor="middle">${emo}</text></svg>`);
  const due = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
  const I = (o) => Object.assign({ id: uid(), shortId: nextShortId(), status: 'verfuegbar', tags: [], photos: [], reminders: [], history: [{ at: Date.now(), type: 'erfasst', text: 'Beispieldaten' }], createdAt: Date.now() }, o);
  const items = [
    I({ name: 'Akku-Bohrschrauber Makita DDF485', desc: '18-V-Bohrschrauber mit zwei Akkus und Ladegerät im Koffer.', tags: ['Bohrschrauber', 'Makita', '18V', 'Akku', 'LXT'], cat: 'Werkzeug', sub: 'Elektrowerkzeug', location: regal.id, brand: 'Makita', model: 'DDF485', price: 189, value: 110, thumb: svgThumb('🔧', '#dfe9e5'),
      status: 'verliehen', loan: { id: uid(), person: tom.id, since: due(-20), due: due(-2), prevLocation: regal.id } }),
    I({ name: 'Multimeter Fluke 117', desc: 'True-RMS-Multimeter für Elektroinstallation.', tags: ['Multimeter', 'Fluke', 'Messgerät'], cat: 'Werkzeug', sub: 'Messgeräte', location: buero.id, brand: 'Fluke', model: '117', value: 180, thumb: svgThumb('📟', '#e7eef8'),
      reminders: [{ id: uid(), subject: 'Prüfung', date: due(10), repeat: 12 }] }),
    I({ name: 'WAGO-Klemmen 221 Sortiment', desc: 'Verbindungsklemmen 2-, 3- und 5-polig.', tags: ['WAGO', 'Klemmen', 'Installation'], cat: 'Elektro-/Installationsmaterial', sub: 'Klemmen & Verbinder', location: kiste.id, qty: 120, thumb: svgThumb('🔌', '#f4ede0') }),
    I({ name: 'Weihnachtsdeko Lichterketten', desc: 'Drei LED-Lichterketten für außen.', tags: ['Weihnachten', 'LED', 'Lichterkette'], cat: 'Deko & Saison', sub: 'Weihnachten', location: boden.id, thumb: svgThumb('🎄', '#e3efe2') }),
    I({ name: 'Starthilfekabel', desc: 'Starthilfekabel 25 mm², 3,5 m.', tags: ['Auto', 'Starthilfe'], cat: 'Fahrzeug', sub: 'Zubehör', location: auto.id, thumb: svgThumb('🚗', '#ece6f5') }),
    I({ name: 'Zelt Vaude 3 Personen', desc: 'Kuppelzelt, kaum benutzt.', tags: ['Zelt', 'Camping', 'Vaude'], cat: 'Camping & Reise', sub: 'Zelt & Schlafen', location: keller.id, value: 90, status: 'verkauf', thumb: svgThumb('⛺', '#e9f1f6') }),
    I({ name: 'Rauchmelder Flur', desc: 'Rauchwarnmelder mit 10-Jahres-Batterie.', tags: ['Rauchmelder', 'Sicherheit'], cat: 'Haushalt', sub: 'Beleuchtung', location: wohnung.id, thumb: svgThumb('🚨', '#f7e7e4'),
      reminders: [{ id: uid(), subject: 'Funktionstest', date: due(-1), repeat: 12 }] }),
  ];
  for (const it of items) await saveItem(it);
  render(); toast('Beispieldaten geladen');
}

// ---------- Einführung (Intro-Tour) ----------
const GUIDE_URL = 'https://github.com/semock001/SmolInv/blob/main/ANLEITUNG.md';
const INTRO = [
  { t: 'Willkommen bei SmolInv', x: 'Hier inventarisierst du deinen Kram: fotografieren, wiederfinden, verleihen, verkaufen. Alles bleibt auf deinem Handy, gesichert wird in dein eigenes Google Drive oder Dropbox.<br><br>Die Tour zeigt dir die wichtigsten Knöpfe.' },
  { sel: '#fab', t: 'Foto aufnehmen', x: 'Der wichtigste Knopf: Gegenstand fotografieren. Die KI schlägt Name, Beschreibung, Schlagwörter, Kategorie und Standort vor, du bestätigst nur noch.' },
  { sel: '#fabPlus', t: 'Weitere Wege', x: '<b>Serienmodus:</b> viele Fotos am Stück, die Daten ergänzt du später – einzeln oder alle nacheinander.<br><b>Galerie:</b> vorhandene Bilder übernehmen.<br><b>Ohne Bild:</b> Gegenstand nur mit Text anlegen.' },
  { sel: '#q', t: 'Suchen', x: 'Sucht in Name, Beschreibung, Schlagwörtern, Ort, Seriennummer und mehr.' },
  { sel: '#scan', t: 'Codes scannen', x: 'Scannt QR-Etiketten von Gegenständen und Kisten, Barcodes und Übergabe-Codes anderer SmolInv-Nutzer.' },
  { sel: '#stChips', t: 'Status-Filter', x: 'Bestand, Verliehen, Zum Verkauf, Papierkorb … und „Zu ergänzen“ für Fotos aus dem Serienmodus. Weitere Filter und die Sortierung stecken hinter ⚙.' },
  { sel: 'nav [data-v=orte]', t: 'Orte & Freigaben', x: 'Wohnung › Keller › Regal › Kiste. Mit GPS ordnet die App neue Fotos automatisch zu. Orte lassen sich teilen, z. B. mit Partnerin oder Kollegen, und als QR-Etikett drucken.' },
  { sel: 'nav [data-v=leihe]', t: 'Verleih', x: 'Wer hat was? Beim Verleihen schickst du einen Link per WhatsApp oder – wenn die andere Person SmolInv nicht hat – einen Kalendertermin mit dem Rückgabedatum.' },
  { sel: 'nav [data-v=erinnerungen]', t: 'Termine', x: 'Rückgaben und Erinnerungen mit freiem Betreff, z. B. Prüfung, Wartung, Garantie endet.' },
  { sel: 'nav [data-v=mehr]', t: 'Mehr', x: 'Einstellungen, KI-Anbindung, Sicherung, Export und diese Einführung.' },
  { t: 'KI kostenlos einrichten', x: `Ohne KI erkennt die App nur Barcodes. Mit Google Gemini bekommst du Namen, Beschreibungen und Kategorien in deiner Sprache – kostenlos:
      <ol style="padding-left:20px;margin:8px 0">
        <li><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a> öffnen und mit deinem Google-Konto anmelden.</li>
        <li><b>„Get API key“ → „Create API key“</b> wählen und den Schlüssel kopieren.</li>
        <li>In SmolInv unter <b>Mehr → KI-Erkennung</b> den Anbieter <b>Google Gemini</b> wählen und den Schlüssel einfügen.</li>
        <li>Modell leer lassen – dann wird <b>gemini-3.5-flash-lite</b> genutzt – und <b>„Verbindung testen“</b> tippen.</li>
      </ol>
      <span class="hint">Im kostenlosen Tarif gilt ein Tageslimit, und Google darf die Fotos zur Verbesserung seiner Produkte nutzen. Der Schlüssel bleibt auf deinem Handy.</span>`, btn: ['Jetzt einrichten', () => { S.view = 'mehr'; render(); setTimeout(() => $('#aiP')?.focus(), 100); }] },
  { t: 'Daten sichern', x: `Deine Daten liegen nur auf diesem Handy. Sichere sie regelmäßig unter <b>Mehr → Sicherung</b>:
      <ul style="padding-left:20px;margin:8px 0">
        <li><b>Google Drive oder Dropbox:</b> Sicherungsziel wählen, „Verbinden“ tippen, fertig. Danach sichert die App beim Öffnen automatisch, wenn die letzte Sicherung älter als einen Tag ist.</li>
        <li><b>Sicherungsdatei speichern:</b> eine Datei inkl. Fotos, die du selbst ablegst.</li>
        <li><b>Wiederherstellen:</b> nach Handywechsel oder Neuinstallation direkt aus der Cloud oder aus der Datei.</li>
      </ul>`, btn: ['Zur Sicherung', () => { S.view = 'mehr'; render(); setTimeout(() => $('#bFile')?.scrollIntoView({ block: 'center' }), 100); }] },
  { t: 'Los geht’s!', x: 'Tippe auf 📷 und fotografiere deinen ersten Gegenstand.<br><br>Die Einführung findest du jederzeit wieder unter <b>Mehr → Einführung starten</b>.' },
];
function startIntro() {
  $('#intro')?.remove(); $$('.sheet-bg').forEach(e => e.remove()); document.body.style.overflow = '';
  S.view = 'inventar'; render(); window.scrollTo(0, 0);
  let i = 0;
  const ov = document.createElement('div'); ov.id = 'intro'; document.body.appendChild(ov);
  const close = () => { if ($('#iNo', ov)?.checked) { S.meta.introDone = true; saveMeta(); } ov.remove(); window.removeEventListener('resize', draw); };
  function draw() {
    const st = INTRO[i], el = st.sel && $(st.sel);
    const r = el?.getBoundingClientRect(), pad = 6;
    const spot = r ? `<div class="i-spot" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px"></div>` : '<div class="i-dim"></div>';
    const below = r && r.top < innerHeight / 2;
    const noChecked = $('#iNo', ov)?.checked ?? !!S.meta.introDone;
    ov.innerHTML = spot + `<div class="i-card" style="${r ? (below ? `top:${Math.min(r.bottom + 14, innerHeight - 330)}px` : `bottom:${Math.max(innerHeight - r.top + 14, 12)}px`) : 'top:50%;transform:translateY(-50%)'}">
      <div class="i-step" data-nt>${i + 1} / ${INTRO.length}</div><h3 data-nt>${t(st.t)}</h3><div class="i-text" data-nt>${t(st.x)}</div>
      ${st.btn ? `<button class="btn sec small" id="iAct" style="margin-top:8px">${t(st.btn[0])}</button>` : ''}
      <label class="i-no"><input type="checkbox" id="iNo" ${noChecked ? 'checked' : ''}> Beim Start nicht mehr anzeigen</label>
      <div class="btns" style="margin-top:6px"><button class="btn sec small" id="iSkip">Schließen</button><span style="flex:1"></span>
        ${i ? '<button class="btn sec small" id="iBack">Zurück</button>' : ''}<button class="btn small" id="iNext">${i < INTRO.length - 1 ? 'Weiter' : 'Fertig'}</button></div></div>`;
    $('#iNext', ov).onclick = () => { if (i < INTRO.length - 1) { i++; draw(); } else close(); };
    const bk = $('#iBack', ov); if (bk) bk.onclick = () => { i--; draw(); };
    $('#iSkip', ov).onclick = close;
    const ac = $('#iAct', ov); if (ac) ac.onclick = () => { close(); st.btn[1](); };
  }
  window.addEventListener('resize', draw); draw();
}

// ---------- Start ----------
async function init() {
  document.body.innerHTML = `<header class="top" id="top"></header><main></main><button class="fab-mini" id="fabPlus" aria-label="Weitere Erfassungswege">+</button><button class="fab" id="fab" aria-label="Foto aufnehmen">📷</button><nav class="bottom"></nav><div id="print"></div>`;
  await load();
  await loadLanguage(); startTranslator();
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed) document.body.insertAdjacentHTML('afterbegin', `<div style="background:var(--warn-bg);color:var(--warn);font-size:13px;padding:8px 14px">Vorschau: Fotos über die Dateiauswahl gehen. Live-Scan, GPS, Downloads, WhatsApp und KI funktionieren nur in der installierten Version.</div>`);
  $('#fab').onclick = () => capture(S.filter.loc && S.view === 'inventar' ? { location: S.filter.loc } : {});
  $('#fabPlus').onclick = addMenu;
  render();
  const h = location.hash; let m;
  if (!/^#([hr]=|kontakt$)/.test(h) && !S.meta.introDone) setTimeout(startIntro, 400);
  if (h === '#kontakt') { history.replaceState(null, '', location.pathname + location.search); setTimeout(contactForm, 300); }
  if ((m = h.match(/^#h=([\w-]+)/))) { history.replaceState(null, '', location.pathname + location.search); receiveHandover(m[1]); }
  else if ((m = h.match(/^#r=([\w-]+)/))) { history.replaceState(null, '', location.pathname + location.search); receiveReturn(m[1]); }
  setTimeout(autoBackupCheck, 3000);
  registerSW();
}
// Updates: beim Zurückkehren in die App nach neuer Version fragen; ist eine da, Hinweis zum Neuladen
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  const had = !!navigator.serviceWorker.controller; let shown = false, last = Date.now();
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 60000) { last = Date.now(); reg.update().catch(() => {}); }
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || shown) return; shown = true;
    const b = document.createElement('div'); b.id = 'updBar';
    b.innerHTML = `<span>${esc(t('Neue Version verfügbar'))}</span><button class="btn small">${esc(t('Neu laden'))}</button>`;
    b.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(b);
  });
}
window.addEventListener('hashchange', () => { if (location.hash === '#kontakt') { history.replaceState(null, '', location.pathname); contactForm(); return; } const m = location.hash.match(/^#([hr])=([\w-]+)/); if (m) { history.replaceState(null, '', location.pathname); (m[1] === 'h' ? receiveHandover : receiveReturn)(m[2]); } });
init().catch(e => { document.body.innerHTML = `<p style="padding:20px">Start fehlgeschlagen: ${esc(e.message)}</p>`; });
