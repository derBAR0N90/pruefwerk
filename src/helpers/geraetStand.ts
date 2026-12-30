import { naechstePruefung } from "./naechstePruefung";
import type { Pruefung } from "./dbTypes";

/** Was am Gerät über seine jüngste Prüfung steht; ohne Prüfung ist alles leer. */
export const geraetStand = (
  juengste: Pick<Pruefung, "pruefdatum" | "ergebnis"> | undefined,
  intervall: number,
) => ({
  letzte_pruefung: juengste?.pruefdatum ?? null,
  naechste_pruefung: !juengste
    ? null
    : juengste.ergebnis === "bestanden"
      ? naechstePruefung(juengste.pruefdatum, intervall)
      : juengste.pruefdatum,
  letztes_ergebnis: juengste?.ergebnis ?? null,
});
