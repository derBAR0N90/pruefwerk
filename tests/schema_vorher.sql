-- Stand der Datenbank vor der Umstellung (nur für lokale Tests, erfundene Geräte)
create role anon; create role authenticated;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create table auth.users (id uuid primary key);
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
create table public.zugelassene_nutzer (email text primary key, created_at timestamptz not null default now());
alter table public.zugelassene_nutzer enable row level security;
create function public.ist_zugelassen() returns boolean language sql stable security definer set search_path to '' as
  $$ select exists (select 1 from public.zugelassene_nutzer z where lower(z.email) = lower(coalesce(auth.jwt() ->> 'email', ''))) $$;
create function public.set_updated_at() returns trigger language plpgsql set search_path to '' as
  $$ begin new.updated_at = now(); return new; end; $$;
create table public.containers (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  etiketten_id text, bemerkungen text, created_at timestamptz not null default now());
create table public.betriebsmittel (
  id uuid primary key default gen_random_uuid(), etiketten_id text not null unique,
  hersteller text, geraeteart text, typenbezeichnung text, seriennummer text,
  schutzklasse smallint check (schutzklasse in (1, 2)),
  container_id uuid references public.containers (id) on delete set null,
  pruefintervall integer not null default 6, letzte_pruefung date, naechste_pruefung date,
  letztes_ergebnis text, bemerkungen text, foto_pfad text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create trigger betriebsmittel_updated_at before update on public.betriebsmittel
  for each row execute function public.set_updated_at();
create table public.pruefungen (
  id uuid primary key default gen_random_uuid(),
  betriebsmittel_id uuid not null references public.betriebsmittel (id) on delete cascade,
  etiketten_id text, geraete_name text, schutzklasse smallint,
  schutzleiterwiderstand numeric, isolationswiderstand numeric, pruefspannung numeric, ersatzableitstrom numeric,
  pruefdatum date not null, ergebnis text not null default 'bestanden', pruefer text,
  created_at timestamptz not null default now(), sichtpruefung boolean, funktionspruefung boolean, bemerkungen text);
do $$ declare t text; begin
  foreach t in array array['containers', 'betriebsmittel', 'pruefungen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "zugelassene alles" on public.%I for all to authenticated using (public.ist_zugelassen()) with check (public.ist_zugelassen())', t);
  end loop; end $$;

insert into public.zugelassene_nutzer (email) values ('test@example.com');
insert into public.containers (name) values ('Container 1'), ('Hänger 1'), ('Labor'), ('Behandlungszimmer 1');
insert into public.betriebsmittel (etiketten_id, geraeteart, schutzklasse, container_id, letzte_pruefung, naechste_pruefung, updated_at)
  select 'T' || row_number() over (), 'Testgerät', 1, c.id, current_date - 200, current_date - 15, '2026-01-01'
  from public.containers c, generate_series(1, 3);
insert into public.betriebsmittel (etiketten_id, geraeteart, updated_at) values ('T-OHNE-ORT', 'Kabel', '2026-01-01');
insert into public.pruefungen (betriebsmittel_id, pruefdatum) select id, current_date - 200 from public.betriebsmittel;
