import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { zurueck, zurueckBelegen } from "../src/helpers/huelle";

const back = vi.fn();
const taste = vi.fn();
let da: { dialog?: boolean; menue?: boolean };
let schmal: boolean;
let ort: { hash: string };

beforeEach(() => {
  [back, taste].forEach((f) => f.mockClear());
  da = {};
  schmal = true;
  ort = { hash: "#/geraet/1" };
  vi.stubGlobal("KeyboardEvent", class { constructor(_: string, readonly init: { key: string }) {} });
  vi.stubGlobal("document", {
    querySelector: () => (da.dialog ? {} : null),
    getElementById: () => (da.menue ? {} : null),
    activeElement: { dispatchEvent: (e: { init: { key: string } }) => taste(e.init.key) },
  });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: schmal }), location: ort, history: { back } });
});
afterEach(() => vi.unstubAllGlobals());

test("schließt zuerst ein offenes Fenster oder das Menü am Handy", () => {
  da = { dialog: true };
  zurueck(true);
  da = { menue: true };
  zurueck(true);
  expect(taste.mock.calls).toEqual([["Escape"], ["Escape"]]);
  expect(back).not.toHaveBeenCalled();
});

test("ein festes Menü auf breitem Bildschirm hält die Zurück-Taste nicht auf", () => {
  da = { menue: true };
  schmal = false;
  zurueck(true);
  expect(back).toHaveBeenCalledOnce();
});

test("eine belegte Taste geht vor, danach gilt wieder die Seite", () => {
  const eigen = vi.fn();
  const frei = zurueckBelegen(eigen);
  zurueck(true);
  expect(eigen).toHaveBeenCalledOnce();
  expect(back).not.toHaveBeenCalled();
  frei();
  zurueck(true);
  expect(back).toHaveBeenCalledOnce();
});

test("auf der Startseite verlässt sie die App, ohne Verlauf geht es zur Startseite", () => {
  expect(zurueck(false)).toBe(true);
  expect(ort.hash).toBe("#/");
  expect(zurueck(true)).toBe(false);
  expect(back).not.toHaveBeenCalled();
});
