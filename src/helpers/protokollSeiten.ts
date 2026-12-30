import type { ProtokollEintrag } from "../components/Pruefprotokoll";

const PRO_SEITE = 8;
/** Höhen in Pixeln: Platz auf dem Blatt, Platz über der Unterschrift, Gerät samt Abstand, eine Kommentarzeile */
const PLATZ = 846;
const PLATZ_UNTERSCHRIFT = 786;
const GERAET = 94;
const KOMMENTARZEILE = 18;

const hoehe = (e: ProtokollEintrag) =>
  GERAET +
  KOMMENTARZEILE *
  (e.pruefung?.bemerkungen ?? "")
    .split("\n")
    .reduce((n, zeile) => n + Math.ceil(zeile.length / 110), 0);

const gesamthoehe = (blatt: ProtokollEintrag[]) => blatt.reduce((n, e) => n + hoehe(e), 0);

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
  /** Letztes Blatt des Kunden – nur dort wird unterschrieben. */
  letzte: boolean;
  /** Alle, die für dieses Protokoll geprüft haben, auch auf den Blättern davor. */
  pruefer: string;
  /** Seitenzählung je Kunde, denn jeder bekommt sein eigenes Protokoll. */
  seite: number;
  seiten: number;
};

export function seitenAufteilen(eintraege: ProtokollEintrag[], kundenIds: string[]): ProtokollSeite[] {
  return kundenIds.flatMap((kundeId) => {
    const eigene = eintraege.filter((e) => e.geraet.kunde_id === kundeId);
    const pruefer = [...new Set(eigene.map((e) => e.pruefung?.pruefer?.trim()).filter(Boolean))].join(", ");
    const seiten = nachOrten(eigene);
    // Reicht der Platz auf dem Schlussblatt nicht für die Unterschrift, kommt das letzte Gerät auf ein eigenes.
    const schluss = seiten.at(-1);
    if (schluss && schluss.eintraege.length > 1 && gesamthoehe(schluss.eintraege) > PLATZ_UNTERSCHRIFT) {
      seiten.push({ ...schluss, eintraege: schluss.eintraege.splice(-1) });
    }
    return seiten.map((s, i) => ({
      ...s,
      kundeId,
      pruefer,
      seite: i + 1,
      seiten: seiten.length,
      letzte: i === seiten.length - 1,
    }));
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
      aufBlaetter(liste).map((blatt) => ({ standort, eintraege: blatt })),
    );
}
