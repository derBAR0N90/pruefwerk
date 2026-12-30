import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Kunde } from "./dbTypes";

export const useKunden = () =>
  useQuery({
    queryKey: ["kunden"],
    queryFn: () => supabase.selectAlle<Kunde>("kunden", "select=*&order=name.asc,id.asc"),
  });
