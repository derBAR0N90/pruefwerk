# Mehrere Kunden – Umsetzungsplan

> **For agentic workers:** Umsetzung mit superpowers:executing-plans.

**Goal:** Kundenebene über Orten und Geräten.
**Architecture:** Neue Tabelle `kunden`, `kunde_id` an `containers` und `betriebsmittel`; zusammengesetzter Fremdschlüssel erzwingt Ort und Gerät beim selben Kunden. Routen unter `/kunde/:kundeId`.
**Tech Stack:** React 19, React Router 6, TanStack Query, Supabase/Postgres 17, Vitest.
**Spec:** docs/superpowers/specs/2026-12-30-mehrere-kunden-design.md

## Global Constraints
- Echte Datenbank erst nach Freigabe ändern.
- Oberfläche auf Deutsch, vorhandene Komponenten verwenden.

## Review Focus
- Kundenwechsel auf der Protokollseite: keine Auswahl oder Kopfdaten des alten Kunden.
- Zwei Kunden mit gleichem Ortsnamen oder gleicher Etiketten-ID: erlaubt.
- Mehr als 1000 Geräte: Zahlen bleiben vollständig.
- Kunde mit Geräten löschen: Datenbank lehnt ab.
- Alter Link `/geraet/:id`: funktioniert, Kunde wird aus dem Gerät ermittelt.

### Task 1: Datenbank
- [ ] `supabase/migrations/20261230120000_mehrere_kunden.sql` samt Übernahme des Bestands
- [ ] `tests/migration.sh`: lokales Postgres, alter Stand, Migration, Prüfungen von Zuordnung, Eindeutigkeit, Fremdschlüssel, Löschen, Zugriffsrechten

### Task 2: Datenzugriff und Logik
- [ ] `selectAlle` in `helpers/supabase.tsx`: seitenweise zu 1000
- [ ] `kundenStatistik(geraete, orte)` → `Map<string, {orte, geraete, ueberfaellig, bald}>`, mit Test
- [ ] `kopfVomKunden(kunde)` → `{kundenNr, betreiber}`, mit Test
- [ ] Hooks `useKunden`, `useOrte(kundeId)`, `useBetriebsmittelListe(kundeId)`, `useGeraet(id)`, `useAktuellerKunde`

### Task 3: Oberfläche
- [ ] `Kunden.tsx`, `KundeRahmen.tsx`, `Orte.tsx`, `Geraete.tsx`; Kopfleiste mit Kundenwahl
- [ ] Gerät, Prüfung, Formular und Protokoll auf den Kunden umstellen

### Task 4: Durchlauf im Browser
- [ ] Gegen lokales Postgres + PostgREST: anlegen, wechseln, Protokoll, löschen; Bau und Tests grün
