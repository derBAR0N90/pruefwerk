\set ON_ERROR_STOP on
create function pg_temp.soll_scheitern(befehl text, fehlercode text) returns void language plpgsql as $$
begin
  begin execute befehl;
  exception when others then
    if sqlstate <> fehlercode then raise exception '% statt % bei: %', sqlstate, fehlercode, befehl; end if;
    return;
  end;
  raise exception 'Hätte scheitern müssen: %', befehl;
end $$;

do $$ declare bau uuid; praxis uuid; ort_praxis uuid; neu uuid; begin
  select id into strict bau from kunden where name = 'Baufirma';
  select id into strict praxis from kunden where name = 'Arztpraxis';
  select id into strict ort_praxis from containers where name = 'Labor';
  assert (select count(*) from betriebsmittel where kunde_id = bau) = 7, 'Geräte Baufirma';
  assert (select count(*) from betriebsmittel where kunde_id = praxis) = 6, 'Geräte Praxis';
  assert (select count(*) from pruefungen) = 13, 'Prüfungen erhalten';
  assert (select bool_and(updated_at = '2026-01-01') from betriebsmittel), 'updated_at unverändert';
  assert (select count(*) from containers where kunde_id = praxis and typ = 'raum') = 2, 'Raumtyp';

  -- Prüfangaben: neue Spalten leer, Klasse III erlaubt, Unfug nicht
  assert not exists (select 1 from betriebsmittel where num_nonnulls(leitungslaenge, querschnitt, heizleistung, fi_strom) > 0), 'neue Felder leer';
  insert into betriebsmittel (kunde_id, etiketten_id, schutzklasse) values (bau, 'K3', 3);
  delete from betriebsmittel where etiketten_id = 'K3';
  perform pg_temp.soll_scheitern('update betriebsmittel set schutzklasse = 4', '23514');
  perform pg_temp.soll_scheitern('update betriebsmittel set leitungslaenge = 0', '23514');
  perform pg_temp.soll_scheitern('update pruefungen set pruefart = ''x''', '23514');

  -- gleiche Namen und Nummern bei verschiedenen Kunden erlaubt, beim selben nicht
  insert into containers (kunde_id, name) values (bau, 'Labor');
  insert into betriebsmittel (kunde_id, etiketten_id) values (praxis, 'T-OHNE-ORT');
  perform pg_temp.soll_scheitern(format('insert into containers (kunde_id, name) values (%L, ''Labor'')', bau), '23505');
  perform pg_temp.soll_scheitern(format('insert into betriebsmittel (kunde_id, etiketten_id) values (%L, ''T-OHNE-ORT'')', praxis), '23505');
  -- Gerät nicht an fremdem Ort, nicht ohne Kunden
  perform pg_temp.soll_scheitern(format('insert into betriebsmittel (kunde_id, etiketten_id, container_id) values (%L, ''X'', %L)', bau, ort_praxis), '23503');
  perform pg_temp.soll_scheitern('insert into betriebsmittel (etiketten_id) values (''Y'')', '23502');
  -- Kunde mit Geräten bleibt, Kunde ohne Geräte geht samt Orten
  perform pg_temp.soll_scheitern(format('delete from kunden where id = %L', praxis), '23503');
  insert into kunden (name) values ('Leer') returning id into neu;
  insert into containers (kunde_id, name, typ) values (neu, 'Halle', 'gebaeude');
  delete from kunden where id = neu;
  assert not exists (select 1 from containers where name = 'Halle'), 'Orte mitgelöscht';
  -- Ort löschen: Gerät bleibt beim Kunden
  delete from containers where id = ort_praxis;
  assert (select count(*) from betriebsmittel where kunde_id = praxis and container_id is null) = 4, 'Gerät bleibt';
end $$;

-- Zugriff: nur freigegebene Konten
set role authenticated;
set request.jwt.claims = '{"email":"fremd@example.com"}';
do $$ begin assert (select count(*) from kunden) = 0, 'Fremde sehen nichts'; end $$;
set request.jwt.claims = '{"email":"test@example.com"}';
do $$ begin assert (select count(*) from kunden) = 2, 'Freigegebene sehen Kunden'; end $$;
reset role;
set role anon;
select pg_temp.soll_scheitern('select * from public.kunden', '42501');
select pg_temp.soll_scheitern('select * from public.einstellungen', '42501');
reset role;

-- Einstellungen: jeder sieht und ändert nur die eigenen, Fremde gar keine
do $$ begin assert (select count(*) from pruefungen where grenzwerte is not null) = 0, 'alte Prüfungen unverändert'; end $$;
insert into zugelassene_nutzer (email) values ('zwei@example.com');
set role authenticated;
set request.jwt.claims = '{"email":"test@example.com","sub":"00000000-0000-0000-0000-000000000001"}';
insert into einstellungen (pruefer) values ('Eins');
insert into einstellungen (pruefer) values ('Eins neu') on conflict (nutzer) do update set pruefer = excluded.pruefer;
select pg_temp.soll_scheitern($q$insert into einstellungen (nutzer) values ('00000000-0000-0000-0000-000000000002')$q$, '42501');
set request.jwt.claims = '{"email":"zwei@example.com","sub":"00000000-0000-0000-0000-000000000002"}';
do $$ begin assert (select count(*) from einstellungen) = 0, 'fremde Einstellungen unsichtbar'; end $$;
insert into einstellungen (pruefer) values ('Zwei');
update einstellungen set pruefspannung = 510;
update einstellungen set firma = 'Elektro Zwei', firmenlogo = 'data:image/webp;base64,AA', pruefgeraet_bild = null, firma_anschrift = 'Weg 1', firma_telefon = '1', firma_email = 'a@example.com', firma_web = 'example.com';
select pg_temp.soll_scheitern($q$update einstellungen set firmenlogo = repeat('x', 100001)$q$, '23514');
select pg_temp.soll_scheitern($q$update einstellungen set pruefgeraet_bild = repeat('x', 100001)$q$, '23514');
set request.jwt.claims = '{"email":"test@example.com","sub":"00000000-0000-0000-0000-000000000001"}';
do $$ begin assert (select pruefer = 'Eins neu' and pruefspannung is null from einstellungen), 'eigene Einstellungen unberührt'; end $$;
set request.jwt.claims = '{"email":"fremd@example.com","sub":"00000000-0000-0000-0000-000000000002"}';
select pg_temp.soll_scheitern('insert into einstellungen (pruefer) values (null)', '42501');
reset role;
