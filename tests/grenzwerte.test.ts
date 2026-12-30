import { expect, test } from "vitest";
import {
  alsOhm,
  beurteilen,
  fuerGeraet,
  grenzwerteAus,
  grenzwerteFehler,
  grenzwerteFesthalten,
  leitungAusText,
  schutzleiterGrenze,
  standDerPruefung,
  STANDARD_GRENZWERTE,
} from "../src/helpers/grenzwerte";
import type { Betriebsmittel, Pruefung } from "../src/helpers/dbTypes";
import { zahl } from "../src/helpers/zahl";

test("ohne gespeicherte Werte gilt der Standard", () => {
  expect(grenzwerteAus(null)).toEqual(STANDARD_GRENZWERTE);
  expect(fuerGeraet(STANDARD_GRENZWERTE, { klasse: 1 })).toEqual({ sl: 0.3, slMax: 1, iso: 1, ableit: 3.5, fi: 300 });
  expect(fuerGeraet(STANDARD_GRENZWERTE, { klasse: 2 })).toMatchObject({ iso: 2, ableit: 0.5 });
});

test("fehlende oder unbrauchbare Einzelwerte fallen auf den Standard zurück", () => {
  expect(grenzwerteAus({ iso1: 5, iso2: "x", ableit1: -1, ableit2: 0 })).toEqual({
    ...STANDARD_GRENZWERTE,
    iso1: 5,
  });
});

test("beurteilt genau am Grenzwert als in Ordnung", () => {
  const g = fuerGeraet(STANDARD_GRENZWERTE, { klasse: 1 });
  expect(beurteilen(g, { sl: 0.3, iso: 1, ableit: 3.5, fi: 300 })).toEqual({ sl: "ok", iso: "ok", ableit: "ok", fi: "ok" });
  expect(beurteilen(g, { sl: 0.31, iso: 0.99, ableit: 3.51, fi: 301 })).toEqual({
    sl: "mangel",
    iso: "mangel",
    ableit: "mangel",
    fi: "mangel",
  });
  expect(beurteilen(g, { sl: null, iso: null, ableit: null })).toEqual({
    sl: "offen",
    iso: "offen",
    ableit: "offen",
    fi: "offen",
  });
});

test("geänderte Grenzwerte ändern das Urteil", () => {
  const streng = fuerGeraet({ ...STANDARD_GRENZWERTE, iso1: 10 }, { klasse: 1 });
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

test("Schutzleiter: längere Leitung, höherer Grenzwert", () => {
  const sl = (laenge?: number | null, mm2?: number) => schutzleiterGrenze(STANDARD_GRENZWERTE, laenge, mm2);
  expect([null, 3, 5, 5.1, 12.5, 12.6, 25, 50, 57.5, 100].map((l) => sl(l))).toEqual([
    0.3, 0.3, 0.3, 0.4, 0.4, 0.5, 0.6, 0.9, 1, 1,
  ]);
  expect(sl(25, 1.5)).toBe(0.6);
  // dickere Leitung: berechnet, nie unter dem Grundwert, nie über dem Höchstwert
  expect(sl(25, 2.5)).toBe(0.3);
  expect(sl(50, 2.5)).toBe(0.46);
  expect(sl(500, 2.5)).toBe(1);
});

test("Heizgeräte und Schutzklasse III haben eigene Grenzwerte", () => {
  const g = (m: Parameters<typeof fuerGeraet>[1]) => fuerGeraet(STANDARD_GRENZWERTE, m);
  expect(g({ klasse: 1, heizleistung: 2 })).toMatchObject({ iso: 0.3, ableit: 3.5 });
  expect(g({ klasse: 1, heizleistung: 6 })).toMatchObject({ iso: 0.3, ableit: 6 });
  expect(g({ klasse: 1, heizleistung: 18 }).ableit).toBe(10);
  expect(g({ klasse: 2, heizleistung: 6 })).toMatchObject({ iso: 2, ableit: 0.5 });
  expect(g({ klasse: 3 }).iso).toBe(0.25);
});

test("liest Länge und Querschnitt aus den Bemerkungen", () => {
  expect(leitungAusText("Kabel: 3x2,5mm² H07RN-F\n\nLänge: 25m")).toEqual({ laenge: 25, querschnitt: 2.5 });
  expect(leitungAusText("Typ: 16A, 400V, 5pol\n\nLänge: 12,5 m")).toEqual({ laenge: 12.5, querschnitt: null });
  expect(leitungAusText("Kabel: 3G1,5 mm²\n\nLänge: 30mm")).toEqual({ laenge: null, querschnitt: 1.5 });
  expect(leitungAusText(null)).toEqual({ laenge: null, querschnitt: null });
});

test("eine Prüfung behält ihre Grenzwerte, auch wenn das Gerät später geändert wird", () => {
  const geraet = { schutzklasse: 1, leitungslaenge: 50, querschnitt: 1.5, bemerkungen: null } as Betriebsmittel;
  const neu = { schutzklasse: 1, grenzwerte: grenzwerteFesthalten(STANDARD_GRENZWERTE, { klasse: 1, laenge: 25 }) };
  expect(standDerPruefung(neu as unknown as Pruefung, geraet).grenzen.sl).toBe(0.6);
  // ältere Prüfung ohne diese Angaben: Klasse von damals, Leitung vom Gerät
  const alt = { schutzklasse: 1, grenzwerte: { iso1: 5 } } as unknown as Pruefung;
  expect(standDerPruefung(alt, geraet).grenzen).toMatchObject({ sl: 0.9, iso: 5 });
  expect(standDerPruefung({ schutzklasse: 2, grenzwerte: null } as Pruefung, geraet).grenzen.iso).toBe(2);
});
