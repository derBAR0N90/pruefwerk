import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export const useFotoUrl = (pfad: string | null | undefined) =>
  useQuery({
    queryKey: ["foto", pfad],
    queryFn: () => supabase.fotoUrl(pfad as string),
    enabled: !!pfad,
    staleTime: 50 * 60 * 1000,
  });
