import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Betriebsmittel } from "./dbTypes";

export const useBetriebsmittelListe = () =>
  useQuery({
    queryKey: ["betriebsmittel"],
    queryFn: () =>
      supabase.select<Betriebsmittel>(
        "betriebsmittel",
        "select=*,containers(name)&order=naechste_pruefung.asc.nullslast,etiketten_id.asc&limit=1000",
      ),
  });
