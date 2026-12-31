import aktenvernichter from "../assets/aktenvernichter.webp";
import bohrhammer from "../assets/bohrhammer.webp";
import ceeBlau from "../assets/cee-blau.webp";
import drucker from "../assets/drucker.webp";
import ekg from "../assets/ekg.webp";
import etikettendrucker from "../assets/etikettendrucker.webp";
import hobelBosch from "../assets/hobel-bosch.webp";
import hobelMakita from "../assets/hobel-makita.webp";
import kabeltrommel from "../assets/kabeltrommel.webp";
import kartenleser from "../assets/kartenleser.webp";
import kopierer from "../assets/kopierer.webp";
import ladegeraetHilti from "../assets/ladegeraet-hilti.webp";
import ladegeraetMakita from "../assets/ladegeraet-makita.webp";
import ladegeraetMilwaukee from "../assets/ladegeraet-milwaukee.webp";
import mikrowelle from "../assets/mikrowelle.webp";
import monitor from "../assets/monitor.webp";
import netzwerkSwitch from "../assets/netzwerk-switch.webp";
import pc from "../assets/pc.webp";
import scanner from "../assets/scanner.webp";
import schreibtischlampe from "../assets/schreibtischlampe.webp";
import schuko from "../assets/schuko.webp";
import steckdosenleiste from "../assets/steckdosenleiste.webp";
import sterilisator from "../assets/sterilisator.webp";
import telefon from "../assets/telefon.webp";
import telefonSchnurlos from "../assets/telefon-schnurlos.webp";
import unterbauleuchte from "../assets/unterbauleuchte.webp";
import usv from "../assets/usv.webp";
import wasserkocher from "../assets/wasserkocher.webp";
import winkelschleifer from "../assets/winkelschleifer.webp";
import zentrifuge from "../assets/zentrifuge.webp";

/** Weiße und kräftig farbige Geräte brauchen im Dunkelmodus keine Aufhellung. */
const HELLE = [ekg, hobelBosch, hobelMakita, kartenleser, kopierer, ladegeraetHilti, ladegeraetMilwaukee, sterilisator, unterbauleuchte, wasserkocher, winkelschleifer, zentrifuge];
export const istHellesBild = (bild: string) => HELLE.includes(bild);

/**
 * Beispielbild für Geräte ohne eigenes Foto; null = gezeichnetes Symbol zeigen.
 * `gruppe` ist der Name aus GeraeteSymbol. Alle CEE-Kabel bekommen
 * auf Wunsch dasselbe Bild, auch wenn es die blaue 230-V-Ausführung zeigt.
 */
export function platzhalterBild(
  gruppe: string,
  geraeteart: string,
  hersteller = "",
  bemerkungen = "",
): string | null {
  if (gruppe === "Drucker") return /etikett/i.test(geraeteart) ? etikettendrucker : drucker;
  if (gruppe === "Zentrifuge") return zentrifuge;
  if (gruppe === "EKG") return ekg;
  if (gruppe === "Kartenlesegerät") return kartenleser;
  if (gruppe === "Telefon")
    return /schnurlos|dect|gigaset|siemens/i.test(`${geraeteart} ${hersteller}`)
      ? telefonSchnurlos
      : telefon;
  if (gruppe === "Wasserkocher") return wasserkocher;
  if (gruppe === "Mikrowelle") return mikrowelle;
  if (gruppe === "Kopierer") return kopierer;
  if (gruppe === "Scanner") return scanner;
  if (gruppe === "Aktenvernichter") return aktenvernichter;
  if (gruppe === "Netzwerk-Switch") return netzwerkSwitch;
  if (gruppe === "Sterilisator") return sterilisator;
  if (gruppe === "Leuchte") {
    if (/unterbau/i.test(geraeteart)) return unterbauleuchte;
    return /(schreib)?tisch(leuchte|lampe)/i.test(geraeteart) ? schreibtischlampe : null;
  }
  if (gruppe === "USV") return usv;
  if (gruppe === "Bildschirm") return monitor;
  if (gruppe === "Computer") return pc;
  if (gruppe === "Kabeltrommel") return kabeltrommel;
  // Werkzeuge und Ladegeräte nur bei passender Marke: Farbe und Schriftzug wären sonst falsch.
  const marke = /bosch|hilti|makita|milwaukee/i.exec(`${geraeteart} ${hersteller}`)?.[0].toLowerCase();
  if (gruppe === "Ladegerät") {
    if (marke === "hilti") return ladegeraetHilti;
    return marke === "milwaukee" ? ladegeraetMilwaukee : marke === "makita" ? ladegeraetMakita : null;
  }
  if (gruppe === "Winkelschleifer") return marke === "bosch" ? winkelschleifer : null;
  if (/bohrhammer/i.test(geraeteart)) return marke === "bosch" ? bohrhammer : null;
  if (/(^|\s)hobel/i.test(geraeteart))
    return marke === "bosch" ? hobelBosch : marke === "makita" ? hobelMakita : null;
  if (gruppe === "Verteiler")
    return /tischverteiler|steckdosenleiste|mehrfachsteckdose/i.test(geraeteart)
      ? steckdosenleiste
      : null;
  if (gruppe === "Handkabel") {
    if (/adapter/i.test(geraeteart)) return null;
    if (/cee/i.test(geraeteart)) return ceeBlau;
    return /400\s*v|5\s*-?\s*pol|32\s*a/i.test(`${geraeteart} ${bemerkungen}`) ? null : schuko;
  }
  return null;
}
