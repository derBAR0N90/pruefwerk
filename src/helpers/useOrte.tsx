import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Ort } from "./dbTypes";

export const useOrte = (kundeId: string | undefined) =>
  useQuery({
    queryKey: ["orte", kundeId],
    queryFn: () =>
      supabase.selectAlle<Ort>(
        "containers",
        `select=*&kunde_id=eq.${kundeId}&order=name.asc,id.asc`,
      ),
    enabled: !!kundeId,
  });
