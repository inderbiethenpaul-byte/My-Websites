# Vinted Desk – Einrichtung

Die App funktioniert sofort im **lokalen Modus**: Daten bleiben dann nur im Browser des
jeweiligen Geräts. Damit Paul und Hector sich **mit eigenem Login von allen Geräten** anmelden
und dieselben Daten sehen, wird einmalig **Supabase** (kostenloses Paket) verbunden.

Dauer: ca. 15–20 Minuten. Die Menünamen bei Supabase können sich leicht ändern. Falls etwas
anders heißt, nach dem ähnlichsten Punkt suchen.

---

## 1. Supabase-Projekt anlegen

1. Auf **supabase.com** ein kostenloses Konto erstellen.
2. **New project** anlegen:
   - Name: z. B. `vinted-desk`
   - Datenbank-Passwort: ein starkes Passwort wählen und sicher aufbewahren
   - Region: **Frankfurt (eu-central-1)**, dann liegen die Daten in der EU
   - Plan: **Free**
3. Warten, bis das Projekt bereit ist (1–2 Minuten).

## 2. Datenbank einrichten

1. Links **SQL Editor** öffnen → **New query**.
2. Den kompletten Inhalt der Datei [`supabase/schema.sql`](../supabase/schema.sql) hineinkopieren.
3. **Run** drücken. Es sollte „Success“ erscheinen.

Damit werden alle Tabellen, der private Foto-Speicher und die Zugriffsregeln angelegt.
Das Skript darf auch mehrfach ausgeführt werden.

## 3. Registrierung abschalten

Niemand Fremdes soll sich ein Konto anlegen können:

1. **Authentication → Sign In / Providers** (bzw. **Settings**)
2. **Allow new users to sign up** → **aus**
3. Speichern.

## 4. Logins für Paul und Hector anlegen

1. **Authentication → Users → Add user → Create new user**
2. E-Mail und Passwort für **Paul** eingeben, **Auto Confirm User** anhaken → anlegen.
3. Dasselbe für **Hector**.

## 5. Die beiden Logins freischalten

Im **SQL Editor** folgendes ausführen. Die beiden E-Mail-Adressen vorher durch eure echten ersetzen:

```sql
insert into public.members (user_id, partner)
select id, 'a' from auth.users where email = 'PAUL@BEISPIEL.DE'
on conflict (user_id) do update set partner = excluded.partner;

insert into public.members (user_id, partner)
select id, 'b' from auth.users where email = 'HECTOR@BEISPIEL.DE'
on conflict (user_id) do update set partner = excluded.partner;

select * from public.members;  -- sollte 2 Zeilen zeigen
```

`a` = Paul (Standard-Vinted-Konto), `b` = Hector. Die Namen lassen sich später in der App
unter **Einstellungen** ändern.

> Die E-Mail-Adressen stehen nur in Supabase, nicht im öffentlichen GitHub-Projekt.

## 6. App mit Supabase verbinden

1. In Supabase: **Project Settings → API** (bzw. **API Keys**).
2. Diese zwei Werte kopieren:
   - **Project URL**, z. B. `https://abcdefgh.supabase.co`
   - **publishable** bzw. **anon public** Key
3. In der Datei `vinted/js/config.js` eintragen:

```js
export const SUPABASE_URL = "https://abcdefgh.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_…";
```

Dieser Schlüssel ist **dafür gedacht, öffentlich zu sein**. Geschützt sind die Daten durch die
Zugriffsregeln aus Schritt 2: Nur die zwei freigeschalteten Logins sehen etwas.

**Niemals** den `service_role`- bzw. `secret`-Schlüssel eintragen.

## 7. Online stellen (GitHub Pages)

1. Im GitHub-Repository **Settings → Pages**.
2. **Source:** „Deploy from a branch“, Branch auswählen, Ordner `/ (root)`.
3. Nach 1–2 Minuten ist die App erreichbar unter
   `https://<benutzername>.github.io/My-Websites/vinted/`

Die Nova-Studio-Seite bleibt unverändert unter `https://<benutzername>.github.io/My-Websites/`.

## 8. Als App aufs iPhone / iPad

1. Die Adresse in **Safari** öffnen und anmelden.
2. **Teilen-Symbol → Zum Home-Bildschirm**.
3. Die App startet jetzt im Vollbild wie eine normale App.

---

## Gut zu wissen

- **Pause bei Nichtbenutzung:** Das kostenlose Supabase-Projekt pausiert nach 7 Tagen ohne
  Nutzung. Im Supabase-Dashboard auf **Restore** klicken, es gehen keine Daten verloren.
- **Speicher:** Das kostenlose Paket hat ca. 500 MB Datenbank und 1 GB Fotospeicher. Fotos werden
  vor dem Hochladen automatisch verkleinert (ca. 200–400 KB pro Foto).
- **Sicherung:** Unter **Einstellungen → Daten exportieren** alles als Tabelle speichern.
- **Lokaler Modus:** Daten aus dem lokalen Modus werden **nicht** automatisch zu Supabase
  übertragen. Der lokale Modus ist nur zum Ausprobieren gedacht.

## Tests (für Entwickler)

```bash
cd vinted && npm test
```

Prüft alle Geldberechnungen (Gewinn, Bundle-Aufteilung, 50/50-Ausgleich) und die Vorlagen.
