import { expect, test } from "vitest";
import { seitenAufteilen } from "../src/helpers/protokollSeiten";
import { inPaketen } from "../src/helpers/inPaketen";
import { pfad } from "../src/helpers/pfad";

const e = (kunde_id: string, ort: string | null, nr: number) =>
  ({
    geraet: { id: `${kunde_id}${ort}${nr}`, kunde_id, etiketten_id: String(100 + nr), geraeteart: "Bohrer", containers: ort ? { name: ort } : null },
    pruefung: null,
  }) as any;

const mit = (ort: string, nr: number, bemerkungen: string) => ({ ...e("a", ort, nr), pruefung: { bemerkungen } });
const reihe = (n: number, ort = "Ort", kommentare = 0) => Array.from({ length: n }, (_, i) => mit(ort, i, i < kommentare ? "kurz" : ""));
const anzahl = (liste: any[]) => seitenAufteilen(liste, ["a"]).map((s) => s.eintraege.length);

test("jeder Kunde bekommt ein eigenes Protokoll; Orte folgen fortlaufend mit Balken beim Wechsel", () => {
  const seiten = seitenAufteilen([e("b", "Büro", 1), e("a", "Ort 10", 1), e("a", "Ort 2", 2), e("a", "Ort 2", 1), e("a", null, 1)], ["a", "b"]);
  expect(seiten.map((s) => [s.kundeId, s.seite, s.seiten, s.letzte])).toEqual([["a", 1, 1, true], ["b", 1, 1, true]]);
  expect(seiten[0].eintraege.map((x) => x.neuerStandort)).toEqual(["Ohne Ort", "Ort 2", null, "Ort 10"]);
  expect(seiten[1].eintraege.map((x) => x.neuerStandort)).toEqual(["Büro"]);
});

test("acht Geräte auf jeder Seite, weil Folgeseiten auf gleicher Höhe beginnen; auf Folgeblättern kein Balken ohne neuen Ort", () => {
  const seiten = seitenAufteilen(reihe(22), ["a"]);
  expect(seiten.map((s) => [s.eintraege.length, s.seite, s.seiten, s.letzte])).toEqual([[8, 1, 3, false], [8, 2, 3, false], [6, 3, 3, true]]);
  expect(seiten.flatMap((s) => s.eintraege.map((x) => x.neuerStandort)).filter(Boolean)).toEqual(["Ort"]);
  expect(seiten[1].alle).toHaveLength(22);
});

test("nennt auf dem Protokoll alle, die geprüft haben", () => {
  const von = (kunde: string, ort: string, pruefer: string | null) => ({ ...e(kunde, ort, 1), pruefung: { pruefer } });
  const seiten = seitenAufteilen([von("a", "Büro", "Anna"), von("a", "Lager", "Ben "), von("a", "Zelt", "Anna"), von("b", "Büro", null)], ["a", "b"]);
  expect(seiten.map((s) => s.pruefer)).toEqual(["Anna, Ben", ""]);
});

test("Balken, Kommentare, Kopf und Unterschrift brauchen Platz, kein Gerät geht verloren", () => {
  // Ein einziges Blatt mit Kopf und Unterschrift ist mit acht Geräten voll
  expect(anzahl(reihe(8))).toEqual([8]);
  expect(anzahl(reihe(8, "Ort", 1))).toEqual([7, 1]);
  // FI-Spalte und lange Zusatzzeile machen den Kasten höher
  const fi = reihe(16).map((x) => ({ ...x, pruefung: { ...x.pruefung, fi_zeit: 24, pruefgeraet: "Prüfgerät mit langem Namen", pruefgeraet_nr: "123456", kalibriert_bis: "2027-06-30" } }));
  expect(anzahl(fi)).toEqual([6, 6, 4]);
  // Jedes Gerät an einem anderen Ort
  expect(anzahl(Array.from({ length: 18 }, (_, i) => mit(`Ort ${i}`, i, "")))).toEqual([6, 6, 6]);
  const lang = anzahl(Array.from({ length: 12 }, (_, i) => mit("Ort", i, "x".repeat(250))));
  expect(lang).toEqual([5, 5, 2]);
  // Ein zweiter Balken passt neben acht Geräte, ein dritter nicht mehr
  expect(anzahl([...reihe(4, "A"), ...reihe(5, "B")])).toEqual([8, 1]);
  expect(anzahl([...reihe(3, "A"), ...reihe(3, "B"), ...reihe(3, "C")])).toEqual([7, 2]);
  // Beide Normen: eine Zeile mehr unter dem Titel, acht Geräte und Unterschrift passen nicht mehr zusammen
  const gemischt = reihe(8).map((x, i) => ({ ...x, pruefung: { ...x.pruefung, pruefart: i ? "wiederholung" : "reparatur" } }));
  expect(anzahl(gemischt)).toEqual([7, 1]);
});

test("mit Firmenkopf sieben Geräte auf Seite 1, danach weiter acht", () => {
  const je = (n: number) => seitenAufteilen(reihe(n), ["a"], true).map((s) => s.eintraege.length);
  expect(je(22)).toEqual([7, 8, 7]);
  expect(je(7)).toEqual([7]);
  expect(je(8)).toEqual([7, 1]);
});

test("teilt lange Listen in Pakete und behält die Reihenfolge", async () => {
  const gesehen: number[] = [];
  const r = await inPaketen([1, 2, 3, 4, 5], 2, async (p) => {
    gesehen.push(p.length);
    return p.map((n) => n * 10);
  });
  expect(gesehen).toEqual([2, 2, 1]);
  expect(r).toEqual([10, 20, 30, 40, 50]);
});

test("Adressen mit und ohne gewählten Kunden", () => {
  expect(pfad("geraete", "k1")).toBe("/kunde/k1");
  expect(pfad("orte", "k1")).toBe("/kunde/k1/orte");
  expect(pfad("protokoll")).toBe("/protokoll");
  expect(pfad("geraete", null)).toBe("/geraete");
});
