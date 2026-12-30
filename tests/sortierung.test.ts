import { expect, test } from "vitest";
import type { Betriebsmittel } from "../src/helpers/dbTypes";
import { sortieren, Spalte } from "../src/helpers/sortierung";

const g = (id: string, w: Partial<Betriebsmittel>, ort?: string) =>
  ({ id, etiketten_id: id, kunde_id: "k1", geraeteart: null, hersteller: null, naechste_pruefung: null, containers: ort ? { name: ort } : null, ...w }) as Betriebsmittel;
const liste = [
  g("10", { geraeteart: "Säge", naechste_pruefung: "2027-01-01" }, "Container 10"),
  g("9", { geraeteart: "ähre", kunde_id: "k2", naechste_pruefung: "2026-05-01" }, "Container 2"),
  g("OHNE-ID-1", { hersteller: "Bosch" }),
  g("8", { geraeteart: "Säge", naechste_pruefung: "2027-01-01" }, "Büro"),
];
const namen = new Map([["k1", "Zimmerei"], ["k2", "Arzt"]]);
const ids = (spalte: Spalte, ab: boolean) => sortieren(liste, { spalte, ab }, namen).map((x) => x.id);

test.each<[Spalte, string[], string[]]>([
  ["etikett", ["8", "9", "10", "OHNE-ID-1"], ["OHNE-ID-1", "10", "9", "8"]],
  ["ort", ["8", "9", "10", "OHNE-ID-1"], ["10", "9", "8", "OHNE-ID-1"]],
  ["pruefung", ["9", "8", "10", "OHNE-ID-1"], ["8", "10", "9", "OHNE-ID-1"]],
  ["geraet", ["9", "OHNE-ID-1", "8", "10"], ["8", "10", "OHNE-ID-1", "9"]],
  ["kunde", ["9", "8", "10", "OHNE-ID-1"], ["8", "10", "OHNE-ID-1", "9"]],
])("nach %s", (spalte, auf, ab) => {
  expect(ids(spalte, false)).toEqual(auf);
  expect(ids(spalte, true)).toEqual(ab);
});

test("die Ausgangsliste bleibt unverändert", () => {
  ids("etikett", false);
  expect(liste[0].id).toBe("10");
});
