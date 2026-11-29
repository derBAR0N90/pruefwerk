import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Container } from "./dbTypes";

export const useContainerListe = () =>
  useQuery({
    queryKey: ["containers"],
    queryFn: () =>
      supabase.select<Container>("containers", "select=*&order=name.asc"),
  });
