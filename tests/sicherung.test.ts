import { expect, test } from "vitest";
import { alsBase64 } from "../src/helpers/huelle";
import { ausBase64, sicherungLesen } from "../src/helpers/sicherung";

const gut = {
  format: "pruefwerk-sicherung",
  version: 1,
  erstellt: "2026-12-30T10:00:00Z",
  tabellen: { kunden: [], containers: [], betriebsmittel: [{ foto_pfad: "a/1.jpg" }, { foto_pfad: null }], pruefungen: [] },
  fotos: [{ pfad: "a/1.jpg", typ: "image/jpeg", base64: "AA==" }],
};

test("vollständige Sicherung wird angenommen", () => {
  expect(sicherungLesen(JSON.stringify(gut)).fotos).toHaveLength(1);
});

test.each([
  ["kein JSON", "abc", /beschädigt/],
  ["fremde Datei", "{}", /keine PrüfWerk/],
  ["leer", "null", /keine PrüfWerk/],
  ["neuere Version", JSON.stringify({ ...gut, version: 2 }), /neueren/],
  ["Tabelle fehlt", JSON.stringify({ ...gut, tabellen: { kunden: [] } }), /unvollständig/],
  ["Foto fehlt", JSON.stringify({ ...gut, fotos: [] }), /Fotos/],
])("abgelehnt: %s", (_, text, meldung) => {
  expect(() => sicherungLesen(text)).toThrow(meldung);
});

test("Bilder überstehen Hin- und Rückweg unverändert", async () => {
  const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => (i * 7) % 256);
  const zurueck = ausBase64(await alsBase64(new Blob([bytes])), "image/png");
  expect(zurueck.type).toBe("image/png");
  expect(new Uint8Array(await zurueck.arrayBuffer())).toEqual(bytes);
});
