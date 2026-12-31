// Prüft server/ gegen einen echten Webserver mit leerer Datenbank:
//   node tests/webspace/api.mjs http://localhost:8091 127.0.0.1:3311
// (Datenbank "pw", Benutzer "pw", Passwort "geheim-db")
import assert from "node:assert/strict";

const [BASIS, DBHOST] = process.argv.slice(2);
const uuid = () => crypto.randomUUID();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

class Geraet {
  cookie = "";
  async ruf(abfrage, body, kopf = { "X-PruefWerk": "1" }) {
    const r = await fetch(`${BASIS}/api/index.php?${abfrage}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { cookie: this.cookie, ...(body === undefined ? {} : kopf) },
      body: body === undefined ? undefined : Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body),
    });
    const c = r.headers.getSetCookie()[0];
    if (c) { this.cookie = c.split(";")[0]; this.setCookie = c; }
    const typ = r.headers.get("content-type") ?? "";
    return { status: r.status, kopf: r.headers, d: typ.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  }
  async ok(...a) { const r = await this.ruf(...a); assert.equal(r.status, 200, `${a[0]} → ${JSON.stringify(r.d)}`); return r.d; }
  async nein(status, text, ...a) { const r = await this.ruf(...a); assert.equal(r.status, status, `${a[0]} → ${r.status} ${JSON.stringify(r.d)}`); assert.match(r.d.message, text); }
}
const einrichten = async (felder) => (await fetch(`${BASIS}/einrichten.php`, { method: "POST", body: new URLSearchParams({
  host: DBHOST, name: "pw", nutzer: "pw", db_passwort: "geheim-db", email: "Test@Example.com", passwort: "ein gutes Passwort", passwort2: "ein gutes Passwort", ...felder }) })).text();

const g = new Geraet(), fremd = new Geraet();

// Einrichtung
await g.nein(503, /eingerichtet/, "aktion=anmelden", {});
assert.match(await einrichten({ db_passwort: "falsch" }), /Keine Verbindung/);
assert.match(await einrichten({ passwort: "kurz", passwort2: "kurz" }), /zu kurz/);
assert.match(await einrichten({ passwort2: "anders" }), /verschieden/);
assert.match(await einrichten({ host: "x;y'<b>" }), /Datenbank-Server prüfen[\s\S]*x;y&#039;&lt;b&gt;/);
const fertig = await einrichten({});
assert.ok(fertig.includes("Fertig!"), fertig.match(/role="alert">([^<]*)/)?.[1]);
assert.match(await einrichten({ email: "boese@example.com" }), /schon eingerichtet/);
assert.equal((await (await fetch(`${BASIS}/api/config.php`)).text()).trim(), "", "config.php gibt nichts preis");

// Ohne Anmeldung geht nichts
for (const a of ["aktion=ich", "aktion=zeilen&tabelle=kunden", "aktion=foto&pfad=x"]) await fremd.nein(401, /anmelden/, a);
for (const a of ["anlegen&tabelle=kunden", "aendern&tabelle=kunden&id=eq.1", "loeschen&tabelle=kunden", "wiederherstellen", "foto-speichern", "passwort", "einstellungen"])
  await fremd.nein(401, /anmelden/, `aktion=${a}`, {});
await fremd.nein(400, /stimmt nicht/, "aktion=anmelden", { email: "test@example.com", passwort: "falsch" });
await fremd.nein(400, /stimmt nicht/, "aktion=anmelden", { email: "niemand@example.com", passwort: "falsch" });
await g.nein(403, /abgelehnt/, "aktion=anmelden", { email: "test@example.com", passwort: "ein gutes Passwort" }, {});
assert.deepEqual(await g.ok("aktion=anmelden", { email: " TEST@example.com ", passwort: "ein gutes Passwort" }), { email: "test@example.com" });
assert.match(g.setCookie, /httponly/i); assert.match(g.setCookie, /samesite=strict/i);
assert.deepEqual(await g.ok("aktion=ich"), { email: "test@example.com" });
await g.nein(403, /abgelehnt/, "aktion=anlegen&tabelle=kunden", { name: "x" }, {});

// Kunden, Orte, Geräte
const [k1] = await g.ok("aktion=anlegen&tabelle=kunden", { name: "Müller & Söhne 🔧", kunden_nr: null });
assert.equal(k1.archiviert, false); assert.match(k1.id, /^[0-9a-f-]{36}$/); assert.match(k1.created_at, /T.*\+00:00$/);
const [k2] = await g.ok("aktion=anlegen&tabelle=kunden", { name: "arzt" });
await g.ok("aktion=anlegen&tabelle=kunden", { name: "Arzt" }); // Groß/klein bleibt wie bisher unterscheidbar
await g.nein(409, /duplicate/, "aktion=anlegen&tabelle=kunden", { name: "arzt" });
await g.nein(400, /name/, "aktion=anlegen&tabelle=kunden", { name: "  " });
await g.nein(400, /name/, "aktion=anlegen&tabelle=kunden", { name: "x".repeat(256) });
await g.nein(400, /Spalte/, "aktion=anlegen&tabelle=kunden", { name: "a", "id) VALUES (1)--": 1 });
assert.deepEqual((await g.ok("aktion=zeilen&tabelle=kunden&select=name&order=name.asc,id.asc")).map((x) => x.name.toLowerCase()), ["arzt", "arzt", "müller & söhne 🔧"]);
const [o1] = await g.ok("aktion=anlegen&tabelle=containers", { kunde_id: k1.id, name: "Halle", typ: "gebaeude" });
const [o2] = await g.ok("aktion=anlegen&tabelle=containers", { kunde_id: k2.id, name: "Halle", typ: "raum" });
await g.nein(409, /duplicate/, "aktion=anlegen&tabelle=containers", { kunde_id: k1.id, name: "Halle" });
await g.nein(400, /typ/, "aktion=anlegen&tabelle=containers", { kunde_id: k1.id, name: "B", typ: "zelt" });
const neu = (w) => g.ok("aktion=anlegen&tabelle=betriebsmittel", { id: uuid(), kunde_id: k1.id, schutzklasse: 1, pruefintervall: 6, ...w }).then((r) => r[0]);
const a = await neu({ etiketten_id: "002", container_id: o1.id });
const b = await neu({ etiketten_id: "001", container_id: null, schutzklasse: 3, leitungslaenge: 27.5, querschnitt: 2.5, heizleistung: 4, fi_strom: 30 });
assert.deepEqual([b.leitungslaenge, b.querschnitt, b.heizleistung, b.fi_strom], [27.5, 2.5, 4, 30]);
await g.nein(400, /schutzklasse/, `aktion=aendern&tabelle=betriebsmittel&id=eq.${b.id}`, { schutzklasse: 4 });
await g.nein(409, /duplicate/, "aktion=anlegen&tabelle=betriebsmittel", { kunde_id: k1.id, etiketten_id: "001" });
await g.nein(400, /anderen Kunden/, "aktion=anlegen&tabelle=betriebsmittel", { kunde_id: k1.id, etiketten_id: "003", container_id: o2.id });
await g.nein(400, /anderen Kunden/, `aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { container_id: o2.id });
await g.nein(409, /gelöscht/, "aktion=anlegen&tabelle=betriebsmittel", { kunde_id: uuid(), etiketten_id: "003" });
assert.equal((await g.ok("aktion=zeilen&tabelle=betriebsmittel")).length, 2, "Fehlgeschlagenes hinterlässt nichts");
await g.ok(`aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { naechste_pruefung: "2027-01-01", letzte_pruefung: "2026-07-01" });
await g.nein(400, /naechste/, `aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { naechste_pruefung: "2027-02-30" });
await g.nein(400, /änderbar/, `aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { kunde_id: k2.id });
await g.nein(400, /Unvollständig/, "aktion=aendern&tabelle=betriebsmittel", { bemerkungen: "alle" });
await g.nein(400, /Unvollständig/, "aktion=loeschen&tabelle=betriebsmittel", {});
await g.nein(400, /Filter/, "aktion=loeschen&tabelle=betriebsmittel&1=eq.1", {});
await g.nein(400, /id/, "aktion=zeilen&tabelle=kunden&id=eq.' OR 1=1", undefined);
await g.nein(400, /Sortierung/, "aktion=zeilen&tabelle=kunden&order=name.asc;DROP");
await g.nein(400, /Tabelle/, "aktion=zeilen&tabelle=nutzer");
await g.nein(400, /Tabelle/, "aktion=zeilen&tabelle[]=kunden");
const liste = await g.ok(`aktion=zeilen&tabelle=betriebsmittel&select=*,containers(name)&kunde_id=eq.${k1.id}&order=naechste_pruefung.asc.nullslast,etiketten_id.asc,id.asc&limit=1000&offset=0`);
assert.deepEqual(liste.map((x) => [x.etiketten_id, x.containers, x.schutzklasse, x.naechste_pruefung]), [["002", { name: "Halle" }, 1, "2027-01-01"], ["001", null, 3, null]]);
assert.equal((await g.ok("aktion=zeilen&tabelle=betriebsmittel&order=id.asc&limit=1&offset=1")).length, 1);

// Prüfungen: Zahlen, Ja/Nein und Grenzwerte kommen unverändert zurück
const p = { betriebsmittel_id: a.id, pruefdatum: "2026-07-01", schutzklasse: 1, schutzleiterwiderstand: 0.1, isolationswiderstand: 310, pruefspannung: 525, ersatzableitstrom: 0.07, sichtpruefung: true, funktionspruefung: false, ergebnis: "bestanden", pruefer: "Ä", bemerkungen: null, grenzwerte: { sl: 0.3, iso1: 1, leer: {} }, pruefart: "reparatur", messverfahren: "direkt", fi_zeit: 24.5, pruefgeraet: "Profitest", pruefgeraet_nr: "SN 1", kalibriert_bis: "2027-05-01" };
const [p1] = await g.ok("aktion=anlegen&tabelle=pruefungen", p);
for (const k in p) assert.deepEqual(p1[k], p[k], k);
await g.ok("aktion=anlegen&tabelle=pruefungen", { ...p, pruefdatum: "2026-08-01", grenzwerte: null, sichtpruefung: null });
assert.deepEqual((await g.ok(`aktion=zeilen&tabelle=pruefungen&select=pruefdatum&betriebsmittel_id=in.(${a.id},${b.id})&order=pruefdatum.desc,created_at.desc,id.asc`)).map((x) => x.pruefdatum), ["2026-08-01", "2026-07-01"]);

// Fotos
const pfad = `${a.id}/1.png`, pfad2 = `${a.id}/2.png`;
await g.ok(`aktion=foto-speichern&pfad=${pfad}`, PNG);
await g.nein(400, /kein lesbares/, `aktion=foto-speichern&pfad=${pfad}`, "<?php echo 1;");
await g.nein(400, /kein lesbares/, `aktion=foto-speichern&pfad=${pfad}`, '<svg xmlns="http://www.w3.org/2000/svg"/>');
await g.nein(400, /Bildname/, `aktion=foto-speichern&pfad=../../x.png`, PNG);
await g.nein(413, /zu groß/, `aktion=foto-speichern&pfad=${pfad}`, Buffer.alloc(11e6));
await g.ok(`aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { foto_pfad: pfad });
const bild = await g.ruf(`aktion=foto&pfad=${pfad}`);
assert.deepEqual(bild.d, PNG); assert.equal(bild.kopf.get("content-type"), "image/png"); assert.match(bild.kopf.get("cache-control"), /private/);
await fremd.nein(401, /anmelden/, `aktion=foto&pfad=${pfad}`);
await g.ok(`aktion=foto-speichern&pfad=${pfad2}`, PNG);
await g.ok(`aktion=aendern&tabelle=betriebsmittel&id=eq.${a.id}`, { foto_pfad: pfad2 });
await g.nein(404, /gefunden/, `aktion=foto&pfad=${pfad}`);

// Einstellungen gehören jedem selbst
const e = { pruefer: "Max", pruefgeraet: null, pruefspannung: 510, grenzwerte: { sl: 0.3 }, firma: "Elektro Max", firmenlogo: "data:image/webp;base64," + "A".repeat(59000), pruefgeraet_bild: null, firma_anschrift: "Weg 1\nOrt", firma_telefon: "0123", firma_email: "a@example.com", firma_web: "example.com" };
assert.deepEqual(await g.ok("aktion=zeilen&tabelle=einstellungen&select=*"), []);
await g.ok("aktion=einstellungen", { ...e, geaendert: "2026-01-01T00:00:00Z" });
const [e1] = await g.ok("aktion=einstellungen", { ...e, pruefer: "Eva" });
assert.equal(e1.pruefer, "Eva"); assert.equal(e1.firma, e.firma); assert.equal(e1.firmenlogo, e.firmenlogo); assert.equal(e1.pruefgeraet_bild, null); assert.equal(e1.firma_anschrift, e.firma_anschrift); assert.equal(e1.firma_web, "example.com"); assert.equal(e1.pruefspannung, 510); assert.deepEqual(e1.grenzwerte, { sl: 0.3 });
await g.nein(400, /größer als 0/, "aktion=einstellungen", { ...e, pruefspannung: 0 });
assert.equal((await g.ok("aktion=zeilen&tabelle=einstellungen"))[0].pruefer, "Eva");

// Sicherung und Wiederherstellung (Supabase-Zeitformat)
const alle = async () => { const t = {}; for (const n of ["kunden", "containers", "betriebsmittel", "pruefungen"]) t[n] = await g.ok(`aktion=zeilen&tabelle=${n}&select=*&order=id.asc`); return t; };
const vorher = await alle();
const { nutzer, geaendert, ...eigene } = e1;
await g.nein(400, /unvollständig/, "aktion=wiederherstellen", { tabellen: { kunden: [] } });
await g.nein(400, /Spalte/, "aktion=wiederherstellen", { tabellen: { ...vorher, kunden: [{ ...vorher.kunden[0], fremd: 1 }] } });
await g.nein(409, /gelöscht/, "aktion=wiederherstellen", { tabellen: { ...vorher, kunden: [] } });
await g.nein(400, /fehlen 1 Fotos/, "aktion=wiederherstellen", { tabellen: { ...vorher, betriebsmittel: vorher.betriebsmittel.map((x) => ({ ...x, foto_pfad: x.foto_pfad && `${b.id}/9.jpg` })) } });
await g.nein(400, /anderen Kunden/, "aktion=wiederherstellen", { tabellen: { ...vorher, betriebsmittel: vorher.betriebsmittel.map((x) => ({ ...x, container_id: o2.id })) } });
assert.deepEqual(await alle(), vorher, "Abgebrochenes Einspielen ändert nichts");
const zeit = "2026-11-29T07:31:22.730287+00:00";
const gross = { ...vorher, pruefungen: [...vorher.pruefungen, ...Array.from({ length: 2500 }, () => ({ ...vorher.pruefungen[0], id: uuid(), created_at: zeit }))] };
assert.equal((await g.ok("aktion=wiederherstellen", { tabellen: { ...gross, einstellungen: [{ ...eigene, pruefer: "Neu" }] } })).pruefungen, 2502);
assert.equal((await g.ok("aktion=zeilen&tabelle=einstellungen"))[0].pruefer, "Neu");
assert.equal((await g.ok("aktion=zeilen&tabelle=pruefungen&order=id.asc")).filter((x) => x.created_at === zeit).length, 2500);
await g.ok("aktion=wiederherstellen", { tabellen: vorher });
assert.deepEqual(await alle(), vorher, "Hin und zurück ohne Unterschied");

// Löschen
await g.nein(409, /foreign key/, `aktion=loeschen&tabelle=kunden&id=eq.${k1.id}`, {});
await g.ok(`aktion=loeschen&tabelle=containers&id=eq.${o1.id}`, {});
assert.equal((await g.ok(`aktion=zeilen&tabelle=betriebsmittel&id=eq.${a.id}`))[0].container_id, null);
assert.equal((await g.ok(`aktion=loeschen&tabelle=betriebsmittel&id=eq.${a.id}`, {})).length, 1);
assert.equal((await g.ok("aktion=zeilen&tabelle=pruefungen")).length, 0);
await g.nein(404, /gefunden/, `aktion=foto&pfad=${pfad2}`);
assert.deepEqual(await g.ok(`aktion=loeschen&tabelle=betriebsmittel&id=eq.${a.id}`, {}), []);
await g.ok(`aktion=loeschen&tabelle=kunden&id=eq.${k2.id}`, {});

// Passwort ändern meldet andere Geräte ab
const zweit = new Geraet();
await zweit.ok("aktion=anmelden", { email: "test@example.com", passwort: "ein gutes Passwort" });
await g.nein(400, /bisherige/, "aktion=passwort", { alt: "falsch", neu: "noch ein Passwort" });
await g.nein(400, /zu kurz/, "aktion=passwort", { alt: "ein gutes Passwort", neu: "kurz" });
await g.ok("aktion=passwort", { alt: "ein gutes Passwort", neu: "noch ein Passwort" });
await g.ok("aktion=ich"); await zweit.nein(401, /anmelden/, "aktion=ich");

// Abmelden macht das Cookie auch auf dem Server ungültig
const altesCookie = g.cookie; await g.ok("aktion=abmelden", {}); g.cookie = altesCookie; await g.nein(401, /anmelden/, "aktion=ich");

// Durchprobieren wird gebremst, auch mit dem richtigen Passwort
let letzte; for (let i = 0; i < 12; i++) letzte = await fremd.ruf("aktion=anmelden", { email: "test@example.com", passwort: "falsch" + i });
assert.equal(letzte.status, 429);
await g.nein(429, /15 Minuten/, "aktion=anmelden", { email: "test@example.com", passwort: "noch ein Passwort" });
console.log(BASIS, "alles in Ordnung");
