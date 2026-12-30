import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import type { Ort } from "./dbTypes";

/** kundeId null = Orte aller Kunden, undefined = steht noch nicht fest */
export const useOrte = (kundeId: string | null | undefined) =>
  useQuery({
    queryKey: ["orte", kundeId ?? "alle"],
    queryFn: () =>
      daten.selectAlle<Ort>(
        "containers",
        `select=*${kundeId ? `&kunde_id=eq.${kundeId}` : ""}&order=name.asc,id.asc`,
      ),
    enabled: kundeId !== undefined,
  });
