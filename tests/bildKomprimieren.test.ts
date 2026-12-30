import { expect, test } from "vitest";
import { fotoEndung, istFreigestellt, sichtbarerBereich } from "../src/helpers/bildKomprimieren";

const bild = (b: number, h: number, deckend: (x: number, y: number) => boolean) => {
  const d = new Uint8ClampedArray(b * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) d[(y * b + x) * 4 + 3] = deckend(x, y) ? 255 : 0;
  return d;
};

test("schneidet freigestellte Bilder auf das Gerät zu", () => {
  const d = bild(10, 8, (x, y) => x >= 6 && x <= 8 && y >= 1 && y <= 4);
  expect(sichtbarerBereich(d, 10, 8)).toEqual({ x: 6, y: 1, breite: 3, hoehe: 4 });
});

test("deckende und ganz leere Bilder bleiben, wie sie sind", () => {
  expect(sichtbarerBereich(bild(4, 4, () => true), 4, 4)).toBeNull();
  expect(sichtbarerBereich(bild(4, 4, () => false), 4, 4)).toBeNull();
});

test("Endung und Freistellung passen zusammen", () => {
  expect(fotoEndung(new Blob([], { type: "image/jpeg" }))).toBe("jpg");
  expect(istFreigestellt(`a/1.${fotoEndung(new Blob([], { type: "image/webp" }))}`)).toBe(true);
  expect(istFreigestellt(`a/1.${fotoEndung(new Blob([], { type: "image/png" }))}`)).toBe(true);
  expect(istFreigestellt("a/1.jpg")).toBe(false);
  expect(istFreigestellt(null)).toBe(false);
});
