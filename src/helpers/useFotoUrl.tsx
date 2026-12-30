import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";

export const useFotoUrl = (pfad: string | null | undefined) =>
  useQuery({
    queryKey: ["foto", pfad],
    queryFn: () => daten.fotoUrl(pfad as string),
    enabled: !!pfad,
    staleTime: 50 * 60 * 1000,
  });
