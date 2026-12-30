import ceeBlau from "../assets/cee-blau.webp";
import drucker from "../assets/drucker.webp";
import ekg from "../assets/ekg.webp";
import kabeltrommel from "../assets/kabeltrommel.webp";
import kartenleser from "../assets/kartenleser.webp";
import monitor from "../assets/monitor.webp";
import pc from "../assets/pc.webp";
import schuko from "../assets/schuko.webp";
import steckdosenleiste from "../assets/steckdosenleiste.webp";
import telefon from "../assets/telefon.webp";
import telefonSchnurlos from "../assets/telefon-schnurlos.webp";
import usv from "../assets/usv.webp";
import zentrifuge from "../assets/zentrifuge.webp";

/** Weiße Geräte brauchen im Dunkelmodus keine Aufhellung. */
export const istHellesBild = (bild: string) => [ekg, kartenleser, zentrifuge].includes(bild);

/**
 * Beispielbild für Geräte ohne eigenes Foto; null = gezeichnetes Symbol zeigen.
 * `gruppe` ist der Name aus GeraeteSymbol. Das CEE-Bild zeigt die blaue
 * 3-polige 230-V-Ausführung und passt deshalb nicht zu 400 V, 5-polig oder 32 A.
 */
export function platzhalterBild(gruppe: string, geraeteart: string, hersteller = ""): string | null {
  if (gruppe === "Drucker") return /etikett/i.test(geraeteart) ? null : drucker;
  if (gruppe === "Zentrifuge") return zentrifuge;
  if (gruppe === "EKG") return ekg;
  if (gruppe === "Kartenlesegerät") return kartenleser;
  if (gruppe === "Telefon")
    return /schnurlos|dect|gigaset|siemens/i.test(`${geraeteart} ${hersteller}`)
      ? telefonSchnurlos
      : telefon;
  if (gruppe === "USV") return usv;
  if (gruppe === "Bildschirm") return monitor;
  if (gruppe === "Computer") return pc;
  if (gruppe === "Kabeltrommel") return kabeltrommel;
  if (gruppe === "Verteiler")
    return /tischverteiler|steckdosenleiste|mehrfachsteckdose/i.test(geraeteart)
      ? steckdosenleiste
      : null;
  if (gruppe === "Handkabel") {
    if (/adapter|400\s*v|5\s*-?\s*pol|32\s*a/i.test(geraeteart)) return null;
    return /cee/i.test(geraeteart) ? ceeBlau : schuko;
  }
  return null;
}
