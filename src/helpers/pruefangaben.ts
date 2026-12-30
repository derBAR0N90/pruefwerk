import type { Klasse, Pruefung } from "./dbTypes";
import { formatDatum } from "./pruefStatus";

export const ROEMISCH: Record<Klasse, string> = { 1: "I", 2: "II", 3: "III" };

export type Pruefart = "wiederholung" | "reparatur";
export const PRUEFARTEN: Record<Pruefart, { name: string; norm: string }> = {
  wiederholung: { name: "Wiederholungsprüfung", norm: "DIN EN 50699 (VDE 0702)" },
  reparatur: { name: "Prüfung nach Reparatur", norm: "DIN EN 50678 (VDE 0701)" },
};

export type Messverfahren = "ersatz" | "direkt" | "differenz";
export const VERFAHREN: Record<Messverfahren, string> = {
  ersatz: "Ersatzableitstrom",
  direkt: "Direkte Messung",
  differenz: "Differenzstrom",
};

/** Klasse I misst den Strom im Schutzleiter, Klasse II den beim Berühren. */
export const stromName = (klasse: Klasse) => (klasse === 1 ? "Schutzleiterstrom" : "Berührungsstrom");

/** „Profitest, SN 123, kalibriert bis 01.05.2027“ */
export const pruefgeraetText = (p: Partial<Pick<Pruefung, "pruefgeraet" | "pruefgeraet_nr" | "kalibriert_bis">>) =>
  [
    p.pruefgeraet?.trim(),
    p.pruefgeraet_nr?.trim() && `SN ${p.pruefgeraet_nr.trim().replace(/^SN\b[\s:.-]*/i, "")}`,
    p.kalibriert_bis && `kalibriert bis ${formatDatum(p.kalibriert_bis)}`,
  ]
    .filter(Boolean)
    .join(", ");
