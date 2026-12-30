import { pruefStatus } from "./pruefStatus";
import type { Betriebsmittel, Ort } from "./dbTypes";

export type KundenZahlen = {
  orte: number;
  geraete: number;
  ueberfaellig: number;
  bald: number;
};

export const KEINE_ZAHLEN: KundenZahlen = { orte: 0, geraete: 0, ueberfaellig: 0, bald: 0 };

export function kundenStatistik(
  geraete: Pick<Betriebsmittel, "kunde_id" | "naechste_pruefung">[],
  orte: Pick<Ort, "kunde_id">[],
): Map<string, KundenZahlen> {
  const zahlen = new Map<string, KundenZahlen>();
  const fuer = (id: string) => {
    let z = zahlen.get(id);
    if (!z) zahlen.set(id, (z = { ...KEINE_ZAHLEN }));
    return z;
  };
  orte.forEach((o) => fuer(o.kunde_id).orte++);
  geraete.forEach((g) => {
    const z = fuer(g.kunde_id);
    z.geraete++;
    const { tone } = pruefStatus(g.naechste_pruefung);
    if (tone === "ueberfaellig" || tone === "bald") z[tone]++;
  });
  return zahlen;
}
