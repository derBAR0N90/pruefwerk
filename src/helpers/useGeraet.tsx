import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import type { Betriebsmittel } from "./dbTypes";

export const useGeraet = (geraetId: string | undefined) =>
  useQuery({
    queryKey: ["geraet", geraetId],
    queryFn: async () => {
      const r = await daten.select<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)&id=eq.${geraetId}`,
      );
      return r[0] ?? null;
    },
    enabled: !!geraetId,
  });
