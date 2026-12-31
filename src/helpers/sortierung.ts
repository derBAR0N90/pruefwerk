import type { Betriebsmittel } from "./dbTypes";

export type Spalte = "geraet" | "klasse" | "ort" | "kunde" | "etikett" | "pruefung";
export type Sortierung = { spalte: Spalte; ab: boolean };

export const SPALTEN: Record<Spalte, string> = {
  geraet: "Gerät",
  klasse: "Schutzklasse",
  ort: "Ort",
  kunde: "Kunde",
  etikett: "Etikett",
  pruefung: "Nächste Prüfung",
};

// "numeric": Container 2 steht vor Container 10.
const vergleich = new Intl.Collator("de", { numeric: true, sensitivity: "base" }).compare;

/** Leere Werte stehen in beiden Richtungen am Ende; bei Gleichstand entscheidet das Etikett. */
export function sortieren(
  geraete: Betriebsmittel[],
  { spalte, ab }: Sortierung,
  kundenName: Map<string, string>,
): Betriebsmittel[] {
  const wert = (g: Betriebsmittel): string => {
    if (spalte === "geraet") return [g.geraeteart || g.hersteller, g.hersteller].filter(Boolean).join(" ");
    if (spalte === "klasse") return String(g.schutzklasse ?? 1);
    if (spalte === "ort") return g.containers?.name ?? "";
    if (spalte === "kunde") return kundenName.get(g.kunde_id) ?? "";
    if (spalte === "etikett") return g.etiketten_id;
    return g.naechste_pruefung ?? "";
  };
  return geraete
    .map((g) => ({ g, w: wert(g) }))
    .sort((a, b) => {
      if (!a.w !== !b.w) return a.w ? -1 : 1;
      return (
        (ab ? -1 : 1) * vergleich(a.w, b.w) ||
        vergleich(a.g.etiketten_id, b.g.etiketten_id) ||
        (a.g.id < b.g.id ? -1 : 1)
      );
    })
    .map((x) => x.g);
}
