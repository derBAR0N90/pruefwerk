-- Persönliche Vorgaben je Konto und die Grenzwerte, die bei einer Prüfung galten.

create table public.einstellungen (
  nutzer uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  pruefer text,
  pruefgeraet text,
  pruefspannung numeric check (pruefspannung > 0),
  grenzwerte jsonb,
  geaendert timestamptz not null default now()
);

alter table public.einstellungen enable row level security;
create policy "eigene Einstellungen" on public.einstellungen
  for all to authenticated
  using ((select public.ist_zugelassen()) and nutzer = (select auth.uid()))
  with check ((select public.ist_zugelassen()) and nutzer = (select auth.uid()));
revoke all on public.einstellungen from anon, authenticated;
grant select, insert, update on public.einstellungen to authenticated;

-- Leer bei älteren Prüfungen: Für sie gelten die Standardwerte (src/helpers/grenzwerte.ts).
alter table public.pruefungen add column grenzwerte jsonb;
