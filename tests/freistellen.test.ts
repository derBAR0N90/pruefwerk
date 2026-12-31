import { expect, test } from "vitest";
import { weissEntfernen } from "../src/helpers/freistellen";

/** Zeichen → Farbe: . weiß, # rot, g halb rot/halb weiß, y gelb */
const FARBEN: Record<string, number[]> = { ".": [253, 254, 252], "#": [200, 0, 0], g: [228, 128, 128], y: [255, 236, 0] };
const bild = (zeilen: string[]) => {
  const rgba = new Uint8ClampedArray(zeilen.join("").split("").flatMap((z) => [...FARBEN[z], 255]));
  return { rgba, b: zeilen[0].length, h: zeilen.length, alpha: (x: number, y: number) => rgba[(y * zeilen[0].length + x) * 4 + 3] };
};

test("Weißer Rand verschwindet, Weiß im Motiv bleibt", () => {
  const t = bild([".........", ".#######.", ".#######.", ".##...##.", ".##...##.", ".#######.", ".#######.", "........."]);
  expect(weissEntfernen(t.rgba, t.b, t.h)).toBe(true);
  expect([t.alpha(0, 0), t.alpha(8, 7), t.alpha(1, 1), t.alpha(4, 3), t.alpha(3, 5)]).toEqual([0, 0, 255, 255, 255]);
});

test("Gemischte Kante wird halb durchsichtig und verliert ihr Weiß", () => {
  const t = bild(["......", ".gggg.", ".g##g.", ".g##g.", ".gggg.", "......"]);
  weissEntfernen(t.rgba, t.b, t.h);
  expect(t.alpha(1, 2)).toBeGreaterThan(110);
  expect(t.alpha(1, 2)).toBeLessThan(145);
  expect(t.rgba[(2 * 6 + 1) * 4 + 1]).toBeLessThan(12);
});

test("Farbiger Hintergrund bleibt unverändert", () => {
  const t = bild(["yyyyy", "y###y", "y#.#y", "yyyyy"]);
  const vorher = [...t.rgba];
  expect(weissEntfernen(t.rgba, t.b, t.h)).toBe(false);
  expect([...t.rgba]).toEqual(vorher);
});
