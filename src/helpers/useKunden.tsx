import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import type { Kunde } from "./dbTypes";

export const useKunden = () =>
  useQuery({
    queryKey: ["kunden"],
    queryFn: () => daten.selectAlle<Kunde>("kunden", "select=*&order=name.asc,id.asc"),
  });
