-- Angaben, von denen die Grenzwerte abhängen, und wie bei einer Prüfung gemessen wurde.
-- Nur neue, leere Spalten: Vorhandene Einträge bleiben unverändert.

alter table public.betriebsmittel
  add column leitungslaenge numeric check (leitungslaenge > 0),
  add column querschnitt numeric check (querschnitt > 0),
  add column heizleistung numeric check (heizleistung > 0),
  add column fi_strom numeric check (fi_strom > 0);
comment on column public.betriebsmittel.leitungslaenge is 'm';
comment on column public.betriebsmittel.querschnitt is 'mm²';
comment on column public.betriebsmittel.heizleistung is 'kW; leer = keine Heizelemente';
comment on column public.betriebsmittel.fi_strom is 'Auslösestrom in mA; leer = kein FI eingebaut';

alter table public.betriebsmittel
  drop constraint betriebsmittel_schutzklasse_check,
  add constraint betriebsmittel_schutzklasse_check check (schutzklasse in (1, 2, 3));

alter table public.pruefungen
  add column pruefart text check (pruefart in ('wiederholung', 'reparatur')),
  add column messverfahren text check (messverfahren in ('ersatz', 'direkt', 'differenz')),
  add column fi_zeit numeric check (fi_zeit >= 0),
  add column pruefgeraet text,
  add column pruefgeraet_nr text,
  add column kalibriert_bis date;

alter table public.einstellungen
  add column pruefgeraet_nr text,
  add column kalibriert_bis date;
