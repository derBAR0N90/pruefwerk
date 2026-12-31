import { expect, test } from "vitest";
import { fotoVonGleichen, klasseVonGleichen, vorschlaege } from "../src/helpers/vorschlaege";

const g = (geraeteart: string, hersteller: string | null = null, typenbezeichnung: string | null = null, foto_pfad: string | null = null) =>
  ({ geraeteart, hersteller, typenbezeichnung, foto_pfad });
const alle = [
  g("Handkabel 230V"), g("Handkabel 230V"), g("Handkabel 230V"),
  g("Kabeltrommel", "HEDI", "Champion SR"), g("kabeltrommel ", "Hedi"), g("Kabeltrommel", "Brennenstuhl"),
  g("Bohrmaschine", "Bosch", "GSB 13"), g("Hobel", "Bosch", "GHO26-82D"),
];

test("„Kabe“ schlägt Kabeltrommel zuerst vor, auch wenn Handkabel häufiger ist", () => {
  expect(vorschlaege(alle, "geraeteart", "Kabe")).toEqual(["Kabeltrommel", "Handkabel 230V"]);
  expect(vorschlaege(alle, "geraeteart", "")).toEqual([]);
  expect(vorschlaege(alle, "geraeteart", "Zange")).toEqual([]);
});

test("Fertig eingetippter Wert wird nicht noch einmal vorgeschlagen", () => {
  expect(vorschlaege(alle, "geraeteart", "Kabeltrommel")).toEqual([]);
});

test("Hersteller und Typ passend zu den übrigen Angaben, auch ohne Tippen", () => {
  expect(vorschlaege(alle, "hersteller", "", { geraeteart: "Kabeltrommel" })).toEqual(["HEDI", "Brennenstuhl"]);
  expect(vorschlaege(alle, "hersteller", "B", { geraeteart: "Kabeltrommel" })).toEqual(["Brennenstuhl", "Bosch"]);
  expect(vorschlaege(alle, "typenbezeichnung", "", { geraeteart: "Hobel", hersteller: "bosch" })).toEqual(["GHO26-82D"]);
  expect(vorschlaege(alle, "hersteller", "", { geraeteart: "" })).toEqual([]);
});

test("Foto nur von gleicher Bezeichnung und gleichem Hersteller, das neueste", () => {
  const mit = [...alle, g("Rührgerät", "Flex", null, "a/100.webp"), g("Rührgerät", "Flex", "X2", "b/200.webp")];
  expect(fotoVonGleichen(mit, { geraeteart: " rührgerät", hersteller: "FLEX" }, false)).toBe("b/200.webp");
  expect(fotoVonGleichen([...mit, g("Rührgerät", "Flex", "X1", "c/50.jpg")], { geraeteart: "Rührgerät", hersteller: "Flex", typenbezeichnung: "X1" }, false)).toBe("c/50.jpg");
  expect(fotoVonGleichen(mit, { geraeteart: "Rührgerät", hersteller: "Festool" }, false)).toBeNull();
  expect(fotoVonGleichen(mit, { geraeteart: "" }, false)).toBeNull();
});

test("Zeigen die meisten das Beispielbild, bleibt es dabei", () => {
  const mit = [...alle, g("Kabeltrommel", "HEDI", null, "a/100.jpg")];
  expect(fotoVonGleichen(mit, { geraeteart: "Kabeltrommel", hersteller: "Hedi" }, true)).toBeNull();
  expect(fotoVonGleichen(mit, { geraeteart: "Kabeltrommel", hersteller: "Hedi" }, false)).toBe("a/100.jpg");
});

test("Schutzklasse der gleichen Geräte, nur bei klarer Mehrheit", () => {
  const k = (hersteller: string, typenbezeichnung: string | null, schutzklasse: 1 | 2 | 3 | null) => ({
    ...g("Ladegerät", hersteller, typenbezeichnung),
    schutzklasse,
  });
  const liste = [k("Hilti", null, 2), k("Hilti", null, 2), k("Hilti", "C4", 1), k("Hilti", null, null), k("Bosch", null, 1), k("Bosch", null, 2)];
  const klasse = (hersteller: string, typenbezeichnung = "") =>
    klasseVonGleichen(liste, { geraeteart: "ladegerät", hersteller, typenbezeichnung });
  expect(klasse("hilti")).toBe(2);
  expect(klasse("Hilti", "c4")).toBe(1);
  expect(klasse("Bosch")).toBeNull();
  expect(klasse("Makita")).toBeNull();
  expect(klasseVonGleichen(liste, {})).toBeNull();
});
