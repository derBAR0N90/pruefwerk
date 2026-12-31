# PrüfWerk

Verwaltung elektrisch geprüfter Betriebsmittel (DGUV V3 / DIN EN 50699 (VDE 0702)): Kunden mit Orten (Gebäude, Räume, Container), Geräte, Prüfungen, druckbare Prüfprotokolle.

- Frontend: Vite + React + TypeScript (statische Seite, läuft auf jedem Webspace)
- Daten & Anmeldung: Supabase (Projekt `zoplutgdeflxwovzgujr`)
- Eigener Webspace (PHP 8.1+, MySQL/MariaDB) statt Supabase: `npm run build:webspace` (Ergebnis in `dist-webspace/`), Serverteil in `server/`, Einrichtung in `server/ANLEITUNG.txt`, Test: `tests/webspace/api.mjs`
- Alles auf dem Gerät, ohne Anmeldung und Server: `npm run build:lokal` (Ergebnis in `dist-lokal/`), online als Testseite unter `/lokal/`
- Entwickeln: `npm install` · `npm run dev` · Bauen: `npm run build` (Ergebnis in `dist/`)
- Datenbank: Änderungen liegen in `supabase/migrations/` · Tests: `npm test`, `tests/migration.sh` (lokales Postgres)
