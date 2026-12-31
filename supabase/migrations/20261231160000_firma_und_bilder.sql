-- Visitenkarte: Firma und Logo des Prüfers, Bild des Prüfgeräts (kleine Bilder als Data-URL wie kunden.logo).
alter table public.einstellungen
  add column firma text,
  add column firmenlogo text check (length(firmenlogo) <= 100000),
  add column pruefgeraet_bild text check (length(pruefgeraet_bild) <= 100000);
