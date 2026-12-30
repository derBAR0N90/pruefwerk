import { expect, test } from "vitest";
import {
  alsOhm,
  beurteilen,
  fuerKlasse,
  grenzwerteAus,
  grenzwerteFehler,
  STANDARD_GRENZWERTE,
} from "../src/helpers/grenzwerte";
import { zahl } from "../src/helpers/zahl";

test("ohne gespeicherte Werte gilt der Standard", () => {
  expect(grenzwerteAus(null)).toEqual(STANDARD_GRENZWERTE);
  expect(fuerKlasse(STANDARD_GRENZWERTE, 1)).toEqual({ sl: 0.3, slMax: 1, iso: 1, ableit: 3.5 });
  expect(fuerKlasse(STANDARD_GRENZWERTE, 2)).toEqual({ sl: 0.3, slMax: 1, iso: 2, ableit: 0.5 });
});

test("fehlende oder unbrauchbare Einzelwerte fallen auf den Standard zurück", () => {
  expect(grenzwerteAus({ iso1: 5, iso2: "x", ableit1: -1, ableit2: 0 })).toEqual({
    ...STANDARD_GRENZWERTE,
    iso1: 5,
  });
});

test("beurteilt genau am Grenzwert als in Ordnung", () => {
  const g = fuerKlasse(STANDARD_GRENZWERTE, 1);
  expect(beurteilen(g, { sl: 1, iso: 1, ableit: 3.5 })).toEqual({ sl: "ok", iso: "ok", ableit: "ok" });
  expect(beurteilen(g, { sl: 1.01, iso: 0.99, ableit: 3.51 })).toEqual({
    sl: "mangel",
    iso: "mangel",
    ableit: "mangel",
  });
  expect(beurteilen(g, { sl: null, iso: null, ableit: null })).toEqual({
    sl: "offen",
    iso: "offen",
    ableit: "offen",
  });
});

test("geänderte Grenzwerte ändern das Urteil", () => {
  const streng = fuerKlasse({ ...STANDARD_GRENZWERTE, iso1: 10 }, 1);
  expect(beurteilen(streng, { sl: 0.1, iso: 5, ableit: 1 }).iso).toBe("mangel");
});

test("lehnt unbrauchbare Eingaben ab", () => {
  expect(grenzwerteFehler(STANDARD_GRENZWERTE)).toBeNull();
  expect(grenzwerteFehler({ ...STANDARD_GRENZWERTE, iso1: null })).toMatch(/größer als 0/);
  expect(grenzwerteFehler({ ...STANDARD_GRENZWERTE, slMax: 0.2 })).toMatch(/lange Leitung/);
});

test("liest und schreibt deutsche Zahlen", () => {
  expect(zahl(" 0,30 ")).toBe(0.3);
  expect(zahl("abc")).toBeNull();
  expect(zahl("")).toBeNull();
  expect(alsOhm(0.3)).toBe("0,30");
  expect(alsOhm(0.125)).toBe("0,125");
});
