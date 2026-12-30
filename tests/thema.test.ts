import { expect, test } from "vitest";
import { alsThema, istDunkel } from "../src/helpers/thema";

test("ohne oder mit unbekannter Wahl gilt die Einstellung des Geräts", () => {
  expect(alsThema(null)).toBe("auto");
  expect(alsThema("quatsch")).toBe("auto");
  expect(istDunkel("auto", true)).toBe(true);
  expect(istDunkel("auto", false)).toBe(false);
});

test("eine eigene Wahl schlägt die Einstellung des Geräts", () => {
  expect(istDunkel(alsThema("hell"), true)).toBe(false);
  expect(istDunkel(alsThema("dunkel"), false)).toBe(true);
});
