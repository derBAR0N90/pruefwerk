import { expect, test } from "vitest";
import { gruppeFuer } from "../src/components/GeraeteSymbol";
import { platzhalterBild } from "../src/helpers/platzhalterBild";

test.each([
  ["Kabeltrommel 33m 3x2,5mm² H07RN-F", "kabeltrommel"],
  ["Tischverteiler", "steckdosenleiste"],
  ["Tischverteiler 5xSchuko m. Schalter/IP44", "steckdosenleiste"],
  ["Handkabel 10m 230V 3x2,5mm² H07RN-F", "schuko"],
  ["Handkabel 3x2,5mm² H07RN-F", "schuko"],
  ["CEE-Kabel 30m CEE 16A", "cee-blau"],
  ["CEE-Kabel 8m CEE 32A", "cee-blau"],
  ["Handkabel CEE 16A/5pol 25m", "cee-blau"],
  ["Handkabel CEE 400V 16A", "cee-blau"],
  ["Handkabel 400V 32A", null],
  ["CEE-Verlängerung 400V, 5pol, 16A, 25m", "cee-blau"],
  ["CEE Adapter 16A-32A m. Si", null],
  ["CEE-Verteiler 16A", null],
  ["Verteiler mit Si 32A>16A", null],
  ["LED-Strahler +2xSchuko", null],
  ["Bohrmaschine", null],
  ["Drucker", "drucker"],
  ["Druckerstation", "drucker"],
  ["FB-Printer", "drucker"],
  ["Etikettendrucker", "etikettendrucker"],
  ["Kopierer", "kopierer"],
  ["Scanner", "scanner"],
  ["Mikrowelle", "mikrowelle"],
  ["Wasserkocher", "wasserkocher"],
  ["Papierschredder", "aktenvernichter"],
  ["Switch", "netzwerk-switch"],
  ["Sterilisator", "sterilisator"],
  ["Tischleuchte", "schreibtischlampe"],
  ["Unterbauleuchte", "unterbauleuchte"],
  ["Baustellenleuchte", null],
  ["Hochdruckreiniger", null],
  ["PC", "pc"],
  ["PC Bildschirm", "monitor"],
  ["PC Monitor", "monitor"],
  ["USV", "usv"],
  ["Telefon", "telefon."],
  ["Zentrifuge", "zentrifuge"],
  ["EKG Tester/Prüfer", "ekg"],
  ["Kartenlesegerät", "kartenleser"],
])("%s → %s", (art, bild) => {
  const url = platzhalterBild(gruppeFuer(art).name, art);
  if (bild === null) expect(url).toBeNull();
  else expect(url).toContain(bild);
});

test("Telefon: Tischgerät oder schnurlos je nach Hersteller", () => {
  expect(platzhalterBild("Telefon", "Telefon", "Auerswald")).toMatch(/telefon\.webp/);
  expect(platzhalterBild("Telefon", "Telefon", "Siemens")).toMatch(/telefon-schnurlos\.webp/);
});

test.each([
  ["Ladegerät", "Milwaukee", "ladegeraet-milwaukee"],
  ["Ladegerät", "Makita", "ladegeraet-makita"],
  ["Ladegerät", "Hilti", "ladegeraet-hilti"],
  ["Ladegerät", "Bosch", null],
  ["Hobel", "Bosch", "hobel-bosch"],
  ["Hobel", "Makita", "hobel-makita"],
  ["Dickenhobel", "Holzstar", null],
  ["Winkelschleifer", "Bosch", "winkelschleifer"],
  ["GWS1100", "Bosch", "winkelschleifer"],
  ["Winkelschleifer", "Flex", null],
  ["Bohrhammer", "Bosch", "bohrhammer"],
  ["Bohrhammer", "Hilti", null],
  ["Bohrmaschine", "Bosch", null],
  ["Bandschleifer", "Makita", null],
  ["Handkreissäge", "Milwaukee", null],
])("Markenbild %s %s → %s", (art, hersteller, erwartet) => {
  const bild = platzhalterBild(gruppeFuer(`${art} ${hersteller}`).name, art, hersteller);
  if (erwartet) expect(bild).toContain(`${erwartet}.webp`);
  else expect(bild).toBeNull();
});

test.each(["Typ: 16A\n\nLänge: 22m", "Typ: 16A, 400V, 5pol", "Typ: 32A, 400V"])(
  "Handkabel CEE hat immer das CEE-Bild, auch bei %j",
  (bemerkungen) =>
    expect(platzhalterBild("Handkabel", "Handkabel CEE", "", bemerkungen)).toContain("cee-blau.webp"),
);

test("Handkabel ohne CEE, aber mit 400V in den Bemerkungen, zeigt kein Schuko-Bild", () => {
  expect(platzhalterBild("Handkabel", "Handkabel", "", "Typ: 32A, 400V")).toBeNull();
});
