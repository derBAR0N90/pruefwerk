-- Firmenlogo je Kunde: kleines Bild (Data-URL, etwa 128 x 128 Pixel), leer = Anfangsbuchstabe.
alter table public.kunden add column logo text check (logo is null or length(logo) <= 100000);
