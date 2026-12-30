/** Eingabe mit Komma oder Punkt; leer oder unlesbar ergibt null. */
export const zahl = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export const komma = (n: number) => String(n).replace(".", ",");
