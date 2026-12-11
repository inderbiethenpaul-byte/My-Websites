# Vinted Desk

Private Web-App für Paul und Hector: Einkäufe, Lager, Listings, Verkäufe, Gewinn und der
50/50-Ausgleich an einem Ort. Listings entstehen automatisch aus eurer Beschreibungsvorlage
und werden mit Kopier-Buttons in die Vinted-App übertragen.

**Einrichtung:** siehe [EINRICHTUNG.md](EINRICHTUNG.md)

## Vinted-Anbindung

Vinted bietet eine offizielle API nur für freigeschaltete **Vinted-Pro**-Konten an. Für private
Konten gibt es keine erlaubte Schnittstelle. Deshalb gilt für diese App:

- kein automatisches Veröffentlichen, kein Scraping, keine gespeicherten Vinted-Passwörter oder Cookies
- stattdessen die Seite **„Für Vinted vorbereiten“**: Fotos sichern, jedes Feld mit einem Tipp
  kopieren, Checkliste. Erst wenn ihr den Artikel selbst bei Vinted veröffentlicht habt, markiert
  ihr ihn als „online“.

## Stand: Etappe 1

- Login für zwei Personen (Supabase) bzw. lokaler Modus zum Ausprobieren
- Übersicht: Gewinn (Monat/gesamt, pro Person), Lagerwert, offener Ausgleich, Aktivitäten
- Neues Listing: Fotos, automatische Titel/Beschreibung aus der Vorlage, Preisvorschlag, Gewinnanzeige
- Lager & Listings mit Status-Filter, Suche und Artikelnummern (#001)
- Einkäufe: Einzelkauf oder Bundle mit automatischer, anpassbarer Preisaufteilung
- Verkäufe mit einem Tipp, Gewinn pro Artikel, Monatsfilter
- Ausgleich: wer schuldet wem wie viel, Ausgleichszahlungen eintragen
- Einstellungen: Vorlagen mit Live-Vorschau, Hashtags je Produktart, Preisliste, CSV-Export
- Responsive für iPhone, iPad und Desktop, als App auf dem Homescreen installierbar

Als Nächstes: Etappe 2 (KI-Bilderkennung), Etappe 3 (Analytics, Ladenhüter, Massen-Upload),
Etappe 4 (KI-Models).

## Aufbau

```
vinted/
├── index.html              App-Rahmen
├── manifest.webmanifest    Homescreen-App
├── css/                    tokens · base · layout · components · views
├── js/
│   ├── app.js              Start, Navigation, Routen
│   ├── router.js           Hash-Router (#/items/…)
│   ├── config.js           Supabase-Verbindung (leer = lokaler Modus)
│   ├── data/               store (Zustand & Aktionen), Supabase- und lokales Backend
│   ├── lib/                Berechnungen, Vorlagen, Formatierung, Bilder, Export, UI-Helfer
│   └── views/              eine Datei pro Seite
├── vendor/supabase.js      offizielle Supabase-Bibliothek (MIT), lokal gespeichert
└── tests/                  Tests für Berechnungen und Vorlagen (npm test)

supabase/schema.sql         Tabellen, Zugriffsregeln (RLS), privater Foto-Speicher
```

Keine Build-Tools nötig: Die Dateien werden so ausgeliefert, wie sie sind.

## Listing Studio (`studio/`)

Schlanke zweite App nur fürs Erstellen von Listings: Fotos auswählen → KI erkennt
Produktart, Marke, Farbe und Größe → Titel und Beschreibung aus der Vorlage →
Angaben antippen zum Kopieren und selbst in Vinted einfügen. Kein Einkauf, kein Gewinn.

- Adresse: `…/studio/` (eigenes Icon, eigener Eintrag auf dem Home-Bildschirm)
- Gleicher Login, gleiche KI-Funktion und gleiche Einstellungen (Vorlage, Hashtags,
  Produktarten, Preisliste, eigene Hintergründe) wie Vinted Desk.
- Die Listings mit Fotos werden nur auf dem jeweiligen Gerät gespeichert (IndexedDB).
- Nutzt die Bausteine aus `js/` und `css/` mit. Eine Import-Map in `studio/index.html`
  leitet `js/data/store.js` auf `studio/js/store.js` um.
