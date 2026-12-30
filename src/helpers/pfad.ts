export type Reiter = "geraete" | "orte" | "protokoll" | "ueberfaellig";

/** Seite für einen Kunden oder – ohne Kunden – für alle zusammen. */
export const pfad = (reiter: Reiter, kundeId?: string | null) =>
  kundeId ? `/kunde/${kundeId}${reiter === "geraete" ? "" : `/${reiter}`}` : `/${reiter}`;
