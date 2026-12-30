import ceeBlau from "../assets/cee-blau.webp";
import drucker from "../assets/drucker.webp";
import kabeltrommel from "../assets/kabeltrommel.webp";
import monitor from "../assets/monitor.webp";
import pc from "../assets/pc.webp";
import schuko from "../assets/schuko.webp";
import steckdosenleiste from "../assets/steckdosenleiste.webp";

/**
 * Beispielbild für Geräte ohne eigenes Foto; null = gezeichnetes Symbol zeigen.
 * `gruppe` ist der Name aus GeraeteSymbol. Das CEE-Bild zeigt die blaue
 * 3-polige 230-V-Ausführung und passt deshalb nicht zu 400 V, 5-polig oder 32 A.
 */
export function platzhalterBild(gruppe: string, geraeteart: string): string | null {
  if (gruppe === "Drucker") return /etikett/i.test(geraeteart) ? null : drucker;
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
