import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Betriebsmittel } from "./dbTypes";

/** kundeId null = Geräte aller Kunden */
export const useBetriebsmittelListe = (kundeId: string | null) =>
  useQuery({
    queryKey: ["betriebsmittel", kundeId ?? "alle"],
    queryFn: () =>
      supabase.selectAlle<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)${kundeId ? `&kunde_id=eq.${kundeId}` : ""}&order=naechste_pruefung.asc.nullslast,etiketten_id.asc,id.asc`,
      ),
  });
