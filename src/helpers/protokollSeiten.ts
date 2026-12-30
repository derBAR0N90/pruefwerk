import type { ProtokollEintrag } from "../components/Pruefprotokoll";

const PRO_SEITE = 7;
/** Höhen in Pixeln: Platz über der Unterschrift, Gerät samt Abstand, eine Kommentarzeile */
const PLATZ = 806;
const GERAET = 94;
const KOMMENTARZEILE = 18;

const hoehe = (e: ProtokollEintrag) =>
  GERAET +
  KOMMENTARZEILE *
  (e.pruefung?.bemerkungen ?? "")
    .split("\n")
    .reduce((n, zeile) => n + Math.ceil(zeile.length / 110), 0);

function aufBlaetter(liste: ProtokollEintrag[]) {
  const blaetter: ProtokollEintrag[][] = [];
  let belegt = 0;
  liste.forEach((e) => {
    const h = hoehe(e);
    const blatt = blaetter.at(-1);
    if (blatt && blatt.length < PRO_SEITE && belegt + h <= PLATZ) {
      blatt.push(e);
      belegt += h;
    } else {
      blaetter.push([e]);
      belegt = h;
    }
  });
  return blaetter;
}

export type ProtokollSeite = {
  kundeId: string;
  standort: string;
  eintraege: ProtokollEintrag[];
  /** Letztes Blatt dieses Orts – dort wird unterschrieben. */
  letzte: boolean;
  /** Seitenzählung je Kunde, denn jeder bekommt sein eigenes Protokoll. */
  seite: number;
  seiten: number;
};

export function seitenAufteilen(eintraege: ProtokollEintrag[], kundenIds: string[]): ProtokollSeite[] {
  return kundenIds.flatMap((kundeId) => {
    const seiten = nachOrten(eintraege.filter((e) => e.geraet.kunde_id === kundeId));
    return seiten.map((s, i) => ({ ...s, kundeId, seite: i + 1, seiten: seiten.length }));
  });
}

function nachOrten(eintraege: ProtokollEintrag[]) {
  const gruppen = new Map<string, ProtokollEintrag[]>();
  [...eintraege]
    .sort(
      (a, b) =>
        (a.geraet.geraeteart ?? "").localeCompare(b.geraet.geraeteart ?? "", "de") ||
        a.geraet.etiketten_id.localeCompare(b.geraet.etiketten_id),
    )
    .forEach((e) => {
      const name = e.geraet.containers?.name ?? "Ohne Ort";
      gruppen.set(name, [...(gruppen.get(name) ?? []), e]);
    });
  return [...gruppen.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "de", { numeric: true }))
    .flatMap(([standort, liste]) =>
      aufBlaetter(liste).map((blatt, i, alle) => ({
        standort,
        eintraege: blatt,
        letzte: i === alle.length - 1,
      })),
    );
}
