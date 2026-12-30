import type { ProtokollEintrag } from "../components/Pruefprotokoll";

const PRO_SEITE = 7;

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
      Array.from({ length: Math.ceil(liste.length / PRO_SEITE) }, (_, i) => ({
        standort,
        eintraege: liste.slice(i * PRO_SEITE, (i + 1) * PRO_SEITE),
        letzte: (i + 1) * PRO_SEITE >= liste.length,
      })),
    );
}
