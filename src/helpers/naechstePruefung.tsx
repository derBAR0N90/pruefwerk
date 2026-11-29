// Nächste Prüfung = Prüfdatum + Intervall (Monate) – 1 Tag, wie im Import.
export function naechstePruefung(pruefdatum: string, monate: number): string {
  const [j, m, t] = pruefdatum.split("-").map(Number);
  const d = new Date(j, m - 1 + monate, t);
  d.setDate(d.getDate() - 1);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
