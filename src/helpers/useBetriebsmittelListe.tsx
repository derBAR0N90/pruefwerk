import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Betriebsmittel } from "./dbTypes";

export const useBetriebsmittelListe = (kundeId: string) =>
  useQuery({
    queryKey: ["betriebsmittel", kundeId],
    queryFn: () =>
      supabase.selectAlle<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)&kunde_id=eq.${kundeId}&order=naechste_pruefung.asc.nullslast,etiketten_id.asc`,
      ),
  });
