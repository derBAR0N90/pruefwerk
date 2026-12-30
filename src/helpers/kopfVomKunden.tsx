import type { Kunde } from "./dbTypes";

/** Angaben, die auf dem Protokoll vom Kunden kommen (Anschrift in einer Zeile). */
export function kopfVomKunden(kunde: Pick<Kunde, "name" | "kunden_nr" | "anschrift">) {
  const zeilen = [kunde.name, ...(kunde.anschrift ?? "").split("\n")];
  return {
    kundenNr: kunde.kunden_nr ?? "",
    betreiber: zeilen
      .map((z) => z.trim())
      .filter(Boolean)
      .join(", "),
  };
}
