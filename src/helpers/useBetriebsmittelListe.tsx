import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import type { Betriebsmittel } from "./dbTypes";

/** kundeId null = Geräte aller Kunden */
export const useBetriebsmittelListe = (kundeId: string | null, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["betriebsmittel", kundeId ?? "alle"],
    queryFn: () =>
      daten.selectAlle<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)${kundeId ? `&kunde_id=eq.${kundeId}` : ""}&order=naechste_pruefung.asc.nullslast,etiketten_id.asc,id.asc`,
      ),
  });
