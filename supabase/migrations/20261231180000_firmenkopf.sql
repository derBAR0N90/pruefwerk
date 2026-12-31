-- Firmenkopf auf dem Prüfprotokoll: Anschrift und Kontakt der Firma des Prüfers.
alter table public.einstellungen
  add column firma_anschrift text,
  add column firma_telefon text,
  add column firma_email text,
  add column firma_web text;
