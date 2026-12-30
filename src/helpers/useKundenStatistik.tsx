import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { kundenStatistik } from "./kundenStatistik";
import type { Betriebsmittel, Ort } from "./dbTypes";

// Schlüssel beginnt mit "betriebsmittel", damit Änderungen an Geräten die Zahlen erneuern.
export const useKundenStatistik = () =>
  useQuery({
    queryKey: ["betriebsmittel", "statistik"],
    queryFn: async () => {
      const [geraete, orte] = await Promise.all([
        supabase.selectAlle<Pick<Betriebsmittel, "kunde_id" | "naechste_pruefung">>(
          "betriebsmittel",
          "select=kunde_id,naechste_pruefung&order=id.asc",
        ),
        supabase.selectAlle<Pick<Ort, "kunde_id">>("containers", "select=kunde_id&order=id.asc"),
      ]);
      return kundenStatistik(geraete, orte);
    },
  });
