-- Mehrere Kunden: Orte und Geräte gehören jeweils genau einem Kunden.

create table public.kunden (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  kunden_nr text,
  anschrift text,
  ansprechpartner text,
  telefon text,
  email text,
  bemerkungen text,
  archiviert boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.kunden enable row level security;
create policy "zugelassene alles" on public.kunden
  for all to authenticated
  using (public.ist_zugelassen()) with check (public.ist_zugelassen());
grant select, insert, update, delete on public.kunden to authenticated;
revoke all on public.kunden from anon;

alter table public.containers
  add column kunde_id uuid references public.kunden (id) on delete cascade,
  add column typ text not null default 'container'
    check (typ in ('gebaeude', 'raum', 'container'));
alter table public.betriebsmittel
  add column kunde_id uuid references public.kunden (id) on delete restrict;

-- Bestand übernehmen: Praxisräume zur Arztpraxis, alles andere zur Baufirma.
insert into public.kunden (name) values ('Baufirma'), ('Arztpraxis');

update public.containers
set kunde_id = (select id from public.kunden where name = 'Arztpraxis'), typ = 'raum'
where name in ('Labor', 'Anmeldung', 'Personal',
               'Behandlungszimmer 1', 'Behandlungszimmer 2', 'Behandlungszimmer 3');

update public.containers
set kunde_id = (select id from public.kunden where name = 'Baufirma')
where kunde_id is null;

-- updated_at soll durch die Übernahme nicht verfälscht werden
alter table public.betriebsmittel disable trigger betriebsmittel_updated_at;
update public.betriebsmittel b
set kunde_id = coalesce(
  (select c.kunde_id from public.containers c where c.id = b.container_id),
  (select id from public.kunden where name = 'Baufirma'));
alter table public.betriebsmittel enable trigger betriebsmittel_updated_at;

alter table public.containers
  alter column kunde_id set not null,
  drop constraint containers_name_key,
  add constraint containers_kunde_name_key unique (kunde_id, name),
  add constraint containers_id_kunde_key unique (id, kunde_id);

-- Ein Gerät kann nur an einem Ort desselben Kunden liegen.
alter table public.betriebsmittel
  alter column kunde_id set not null,
  drop constraint betriebsmittel_etiketten_id_key,
  add constraint betriebsmittel_kunde_etikett_key unique (kunde_id, etiketten_id),
  drop constraint betriebsmittel_container_id_fkey,
  add constraint betriebsmittel_container_id_fkey
    foreign key (container_id, kunde_id) references public.containers (id, kunde_id)
    on delete set null (container_id);
