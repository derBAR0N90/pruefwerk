import { afterEach, expect, test, vi } from "vitest";
import { kundenStatistik } from "../src/helpers/kundenStatistik";
import { kopfVomKunden } from "../src/helpers/kopfVomKunden";
import { alleSeiten } from "../src/helpers/alleSeiten";

afterEach(() => vi.useRealTimers());

test("zählt Orte, Geräte und Fristen je Kunde", () => {
  vi.useFakeTimers({ now: new Date(2026, 5, 15, 12) });
  const s = kundenStatistik(
    [
      { kunde_id: "a", naechste_pruefung: "2026-06-14" },
      { kunde_id: "a", naechste_pruefung: "2026-06-20" },
      { kunde_id: "a", naechste_pruefung: "2026-12-01" },
      { kunde_id: "b", naechste_pruefung: null },
    ],
    [{ kunde_id: "a" }, { kunde_id: "a" }, { kunde_id: "c" }],
  );
  expect(s.get("a")).toEqual({ orte: 2, geraete: 3, ueberfaellig: 1, bald: 1 });
  expect(s.get("b")).toEqual({ orte: 0, geraete: 1, ueberfaellig: 0, bald: 0 });
  expect(s.get("c")).toEqual({ orte: 1, geraete: 0, ueberfaellig: 0, bald: 0 });
});

test("Protokollkopf: Anschrift wird einzeilig, Leeres bleibt weg", () => {
  expect(
    kopfVomKunden({ name: "Muster GmbH", kunden_nr: "K-7", anschrift: "Weg 1\n12345 Ort\n" }),
  ).toEqual({ kundenNr: "K-7", betreiber: "Muster GmbH, Weg 1, 12345 Ort" });
  expect(kopfVomKunden({ name: "Muster", kunden_nr: null, anschrift: null })).toEqual({
    kundenNr: "",
    betreiber: "Muster",
  });
});

test("lädt über die Grenze von 1000 Zeilen hinaus", async () => {
  const daten = Array.from({ length: 2001 }, (_, i) => i);
  const laden = vi.fn(async (ab: number, anzahl: number) => daten.slice(ab, ab + anzahl));
  expect(await alleSeiten(laden)).toEqual(daten);
  expect(laden).toHaveBeenCalledTimes(3);
});
