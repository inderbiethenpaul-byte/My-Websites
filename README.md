# Nova Studio – Website

Moderne, responsive One-Page-Website mit Unterseiten. Sie ist komplett in **HTML, CSS und JavaScript** geschrieben und braucht **keine Build-Tools und keine Abhängigkeiten**.

> **Ebenfalls in diesem Repository:** die private Vinted-Verwaltung **„Vinted Desk“** im Ordner
> [`vinted/`](vinted/README.md). Sie ist unabhängig von dieser Website.

## Projektstruktur

```
My-Websites/
├── index.html              # Startseite (alle Bereiche)
├── impressum.html          # Impressum (Platzhalter ausfüllen!)
├── datenschutz.html        # Datenschutzerklärung (Vorlage)
├── 404.html                # Fehlerseite
├── assets/
│   ├── css/
│   │   ├── variables.css   # Design-Tokens: Farben, Schriften, Abstände
│   │   ├── base.css        # Reset & Grundtypografie
│   │   ├── layout.css      # Container, Header, Navigation, Footer
│   │   ├── components.css  # Buttons, Karten, Formulare, Badges
│   │   ├── sections.css    # Hero, Leistungen, Projekte, FAQ, Kontakt …
│   │   ├── animations.css  # Keyframes & Scroll-Animationen
│   │   └── responsive.css  # Anpassungen für Tablet & Smartphone
│   ├── js/
│   │   └── main.js         # Alle Interaktionen, sauber in Funktionen gegliedert
│   └── img/
│       └── favicon.svg     # Logo / Favicon
├── .editorconfig           # Einheitliche Formatierung im Editor
├── .gitignore
└── .nojekyll               # Für GitHub Pages
```

## Lokal ansehen

`index.html` einfach im Browser öffnen, oder einen kleinen lokalen Server starten:

```bash
python3 -m http.server 8000
```

Danach im Browser `http://localhost:8000` öffnen.

## Online stellen (GitHub Pages)

1. Im Repository auf **Settings → Pages** gehen.
2. Unter **Source** „Deploy from a branch“ wählen, dann den Branch und `/ (root)` auswählen.
3. Nach etwa einer Minute ist die Seite unter `https://<benutzername>.github.io/My-Websites/` erreichbar.

## Anpassen

| Was                     | Wo                                                            |
| ----------------------- | ------------------------------------------------------------- |
| Firmenname & Texte      | `index.html` (nach „Nova Studio“ suchen und ersetzen)          |
| Farben                  | `assets/css/variables.css` → `--color-primary`, `--color-accent` |
| Logo / Favicon          | `assets/img/favicon.svg`                                      |
| Projektbilder           | Platzhalter in `index.html` durch `<img>` ersetzen (Bilder in `assets/img/`) |
| Kontaktdaten            | `index.html`, `impressum.html`, `datenschutz.html`            |
| Formularversand         | Im `<form>` ein `action="https://formspree.io/f/IHRE-ID"` ergänzen |

### Animationen nutzen

Jedes Element kann beim Scrollen eingeblendet werden:

```html
<div data-reveal="up" data-reveal-delay="200">…</div>
```

Varianten: `up`, `down`, `left`, `right`, `zoom`, `fade`.

Zahlen hochzählen lassen:

```html
<span data-count="250" data-suffix="+">250+</span>
```

## Funktionen

- Responsives Design für Smartphone, Tablet (iPad) und Desktop
- Hell- und Dunkelmodus (folgt der Systemeinstellung, die Auswahl wird gespeichert)
- Scroll-Animationen, animierte Hero-Überschrift, Zähler, Parallax-Effekt
- Mobiles Vollbild-Menü, Scroll-Fortschrittsbalken, „Nach oben“-Button
- Projekt-Filter, FAQ-Akkordeon, Kontaktformular mit Prüfung der Eingaben
- Barrierefreiheit: Skip-Link, ARIA-Attribute, Tastaturbedienung; Animationen werden reduziert, wenn das System „Bewegung reduzieren“ eingestellt hat
- Datenschutzfreundlich: keine externen Schriften, keine Cookies, kein Tracking

## Vor dem Livegang

- [ ] Alle Platzhalter (Name, Adresse, E-Mail, Telefon, USt-ID) ersetzen
- [ ] Impressum und Datenschutzerklärung rechtlich prüfen lassen
- [ ] Echte Projektbilder einfügen
- [ ] Formular-Dienst anbinden
