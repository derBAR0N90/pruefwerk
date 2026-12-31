import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { zurueck, zurueckBelegen } from "../src/helpers/huelle";

const verlassen = vi.fn();
const back = vi.fn();
const taste = vi.fn();
let da: { dialog?: boolean; menue?: boolean };
let schmal: boolean;
let ort: { hash: string };

beforeEach(() => {
  [verlassen, back, taste].forEach((f) => f.mockClear());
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
  zurueck(true, verlassen);
  da = { menue: true };
  zurueck(true, verlassen);
  expect(taste.mock.calls).toEqual([["Escape"], ["Escape"]]);
  expect(back).not.toHaveBeenCalled();
});

test("ein festes Menü auf breitem Bildschirm hält die Zurück-Taste nicht auf", () => {
  da = { menue: true };
  schmal = false;
  zurueck(true, verlassen);
  expect(back).toHaveBeenCalledOnce();
});

test("eine belegte Taste geht vor, danach gilt wieder die Seite", () => {
  const eigen = vi.fn();
  const frei = zurueckBelegen(eigen);
  zurueck(true, verlassen);
  expect(eigen).toHaveBeenCalledOnce();
  expect(back).not.toHaveBeenCalled();
  frei();
  zurueck(true, verlassen);
  expect(back).toHaveBeenCalledOnce();
});

test("auf der Startseite verlässt sie die App, ohne Verlauf geht es zur Startseite", () => {
  zurueck(false, verlassen);
  expect(ort.hash).toBe("#/");
  zurueck(true, verlassen);
  expect(verlassen).toHaveBeenCalledOnce();
  expect(back).not.toHaveBeenCalled();
});
