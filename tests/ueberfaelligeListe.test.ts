import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listenSeiten, ueberfaelligeListe } from "../src/helpers/ueberfaelligeListe";

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 30, 12) }));
afterEach(() => vi.useRealTimers());

const g = (id: string, kunde_id: string, ort: string | null, naechste_pruefung: string | null) =>
  ({ id, etiketten_id: id, kunde_id, container_id: ort, containers: ort ? { name: ort } : null, naechste_pruefung }) as any;
const geraete = [
  g("heute", "a", "Ort 2", "2026-12-30"),
  g("ohne", "a", "Ort 2", null),
  g("gestern", "a", "Ort 2", "2026-12-29"),
  g("alt", "a", "Ort 2", "2026-01-01"),
  g("zehn", "a", "Ort 10", "2026-12-01"),
  g("frei", "a", null, "2026-12-01"),
  g("fremd", "b", "Ort 2", "2026-12-01"),
  g("archiv", "c", "Ort 2", "2026-12-01"),
];
const kurz = (ids: string[], ort: string | null = null) =>
  ueberfaelligeListe(geraete, ids, ort).map((x) => [x.kundeId, x.ort, x.geraete.map((y) => y.id).join()]);

test("nur überfällige Geräte, je Kunde und Ort, das älteste zuerst", () => {
  expect(kurz(["b", "a"])).toEqual([
    ["b", "Ort 2", "fremd"],
    ["a", "Ohne Ort", "frei"],
    ["a", "Ort 2", "alt,gestern"],
    ["a", "Ort 10", "zehn"],
  ]);
});

test("auf einen Ort eingeschränkt", () => {
  expect(kurz(["a"], "Ort 10")).toEqual([["a", "Ort 10", "zehn"]]);
});

test("Blätter: Tabelle ohne Verlust geteilt, Balken bleibt beim ersten Gerät, Ort wird fortgesetzt", () => {
  const viele = (ort: string, n: number) => Array.from({ length: n }, (_, i) => g(`${ort}-${i}`, "a", ort, "2026-01-01"));
  const seiten = (n: number, m: number) => listenSeiten(ueberfaelligeListe([...viele("A", n), ...viele("B", m)], ["a"], null), true);
  const [erste, zweite] = seiten(40, 3);
  expect(erste.slice(0, 3).map((z) => z.art)).toEqual(["kunde", "ort", "geraet"]);
  expect(zweite[0]).toMatchObject({ art: "ort", ort: "A", fortsetzung: true });
  expect([...erste, ...zweite].filter((z) => z.art === "geraet")).toHaveLength(43);
  for (let n = 20; n < 35; n++)
    seiten(n, 5).forEach((s) => expect(s.at(-1)!.art).toBe("geraet"));
});
