import { expect, test } from "vitest";
import { seitenAufteilen } from "../src/helpers/protokollSeiten";
import { inPaketen } from "../src/helpers/inPaketen";
import { pfad } from "../src/helpers/pfad";

const e = (kunde_id: string, ort: string | null, nr: number) =>
  ({
    geraet: { id: `${kunde_id}${ort}${nr}`, kunde_id, etiketten_id: String(100 + nr), geraeteart: "Bohrer", containers: ort ? { name: ort } : null },
    pruefung: null,
  }) as any;

test("trennt Kunden, auch wenn ihre Orte gleich heißen, und zählt je Kunde", () => {
  const seiten = seitenAufteilen([e("b", "Büro", 1), e("a", "Büro", 1), e("a", "Lager", 1)], ["a", "b"]);
  expect(seiten.map((s) => [s.kundeId, s.standort, s.seite, s.seiten])).toEqual([
    ["a", "Büro", 1, 2],
    ["a", "Lager", 2, 2],
    ["b", "Büro", 1, 1],
  ]);
});

test("acht Geräte je Blatt, Unterschrift nur auf dem letzten Blatt des Kunden", () => {
  const seiten = seitenAufteilen(Array.from({ length: 9 }, (_, i) => e("a", "Ort 2", i)).concat(e("a", "Ort 10", 1), e("a", null, 1)), ["a"]);
  expect(seiten.map((s) => [s.standort, s.eintraege.length, s.letzte])).toEqual([
    ["Ohne Ort", 1, false],
    ["Ort 2", 8, false],
    ["Ort 2", 1, false],
    ["Ort 10", 1, true],
  ]);
});

test("jeder Kunde hat ein Unterschriftsblatt mit allen, die geprüft haben", () => {
  const von = (kunde: string, ort: string, pruefer: string | null) => ({ ...e(kunde, ort, 1), pruefung: { pruefer } });
  const seiten = seitenAufteilen([von("a", "Büro", "Anna"), von("a", "Lager", "Ben "), von("a", "Zelt", "Anna"), von("b", "Büro", null)], ["a", "b"]);
  expect(seiten.map((s) => [s.kundeId, s.standort, s.letzte, s.pruefer])).toEqual([
    ["a", "Büro", false, "Anna, Ben"],
    ["a", "Lager", false, "Anna, Ben"],
    ["a", "Zelt", true, "Anna, Ben"],
    ["b", "Büro", true, ""],
  ]);
});

test("lange Kommentare lassen weniger Geräte aufs Blatt, keines geht verloren", () => {
  const mit = (nr: number, bemerkungen: string) => ({ ...e("a", "Ort", nr), pruefung: { bemerkungen } });
  const seiten = seitenAufteilen(Array.from({ length: 8 }, (_, i) => mit(i, "x".repeat(250))), ["a"]);
  expect(seiten.map((s) => s.eintraege.length)).toEqual([5, 3]);
  // Schlussblatt mit Unterschrift: 8 Geräte nur mit höchstens einer Kommentarzeile
  const kurz = (n: number) =>
    seitenAufteilen(Array.from({ length: 8 }, (_, i) => mit(i, i < n ? "kurz" : "")), ["a"]).map((s) => s.eintraege.length);
  expect(kurz(1)).toEqual([8]);
  expect(kurz(2)).toEqual([7, 1]);
  // Ohne Unterschrift passen fünf Kommentare neben acht Geräte
  const davor = Array.from({ length: 8 }, (_, i) => mit(i, i < 5 ? "kurz" : ""));
  expect(seitenAufteilen([...davor, e("a", "Zelt", 1)], ["a"]).map((s) => s.eintraege.length)).toEqual([8, 1]);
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
