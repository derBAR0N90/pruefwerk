import { expect, test } from "vitest";
import { geraetStand } from "../src/helpers/geraetStand";

test("übernimmt die jüngste Prüfung", () => {
  expect(geraetStand({ pruefdatum: "2026-03-07", ergebnis: "bestanden" }, 6)).toEqual({
    letzte_pruefung: "2026-03-07",
    naechste_pruefung: "2026-09-06",
    letztes_ergebnis: "bestanden",
  });
});

test("durchgefallen: sofort wieder fällig", () => {
  expect(geraetStand({ pruefdatum: "2026-03-07", ergebnis: "durchgefallen" }, 6).naechste_pruefung).toBe("2026-03-07");
});

test("ohne Prüfung ist alles leer", () => {
  expect(geraetStand(undefined, 6)).toEqual({ letzte_pruefung: null, naechste_pruefung: null, letztes_ergebnis: null });
});
