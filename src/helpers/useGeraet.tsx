import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Betriebsmittel } from "./dbTypes";

export const useGeraet = (geraetId: string | undefined) =>
  useQuery({
    queryKey: ["geraet", geraetId],
    queryFn: async () => {
      const r = await supabase.select<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)&id=eq.${geraetId}`,
      );
      return r[0] ?? null;
    },
    enabled: !!geraetId,
  });
