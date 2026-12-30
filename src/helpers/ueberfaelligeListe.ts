import { pruefStatus } from "./pruefStatus";
import type { Betriebsmittel } from "./dbTypes";

export type UeberfaelligGruppe = { kundeId: string; ort: string; geraete: Betriebsmittel[] };

/** Überfällige Geräte je Kunde (in der Reihenfolge von kundenIds) und Ort, das am längsten überfällige zuerst. */
export function ueberfaelligeListe(
  geraete: Betriebsmittel[],
  kundenIds: string[],
  ortId: string | null,
): UeberfaelligGruppe[] {
  const offen = geraete
    .filter((g) => pruefStatus(g.naechste_pruefung).tone === "ueberfaellig" && (!ortId || g.container_id === ortId))
    .sort(
      (a, b) =>
        a.naechste_pruefung!.localeCompare(b.naechste_pruefung!) || a.etiketten_id.localeCompare(b.etiketten_id),
    );
  return kundenIds.flatMap((kundeId) => {
    const orte = new Map<string, Betriebsmittel[]>();
    offen
      .filter((g) => g.kunde_id === kundeId)
      .forEach((g) => {
        const ort = g.containers?.name ?? "Ohne Ort";
        orte.set(ort, [...(orte.get(ort) ?? []), g]);
      });
    return [...orte.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "de", { numeric: true }))
      .map(([ort, liste]) => ({ kundeId, ort, geraete: liste }));
  });
}

export const geraetename = (g: Betriebsmittel) =>
  [g.hersteller, g.geraeteart, g.typenbezeichnung].filter(Boolean).join(" · ") || "Ohne Bezeichnung";

export type ListenZeile =
  | { art: "kunde"; kundeId: string }
  | { art: "ort"; ort: string; anzahl: number; fortsetzung: boolean }
  | { art: "geraet"; geraet: Betriebsmittel };

/** Höhen in Pixeln: Platz für Tabellenzeilen auf dem Blatt (Seite 1 hat zusätzlich den Titel), Zeile, Umbruch */
const PLATZ = 960;
const TITEL = 60;
const ZEILE = 29;
const UMBRUCH = 15;
const ZEICHEN = 38;

const hoehe = (z: ListenZeile) =>
  ZEILE + (z.art === "geraet" ? UMBRUCH * Math.floor(geraetename(z.geraet).length / ZEICHEN) : 0);

/** Teilt die Liste in Blätter: Safari zerschneidet sonst Zeilen am Seitenende und wiederholt den Tabellenkopf nicht. */
export function listenSeiten(gruppen: UeberfaelligGruppe[], mitKunde: boolean): ListenZeile[][] {
  const seiten: ListenZeile[][] = [[]];
  let frei = PLATZ - TITEL;
  const setze = (zeilen: ListenZeile[]) => {
    seiten.at(-1)!.push(...zeilen);
    frei -= zeilen.reduce((n, z) => n + hoehe(z), 0);
  };
  gruppen.forEach((gruppe, i) => {
    const ort = (fortsetzung: boolean): ListenZeile => ({
      art: "ort",
      ort: gruppe.ort,
      anzahl: gruppe.geraete.length,
      fortsetzung,
    });
    gruppe.geraete.forEach((geraet, nr) => {
      // Die Balken gehören zum ersten Gerät: Sie stehen nie allein am Seitenende.
      const zeilen: ListenZeile[] = [{ art: "geraet", geraet }];
      if (nr === 0) zeilen.unshift(ort(false));
      if (nr === 0 && mitKunde && gruppe.kundeId !== gruppen[i - 1]?.kundeId)
        zeilen.unshift({ art: "kunde", kundeId: gruppe.kundeId });
      if (zeilen.reduce((n, z) => n + hoehe(z), 0) > frei) {
        seiten.push([]);
        frei = PLATZ;
        if (nr > 0) zeilen.unshift(ort(true));
      }
      setze(zeilen);
    });
  });
  return seiten;
}
