export type PruefStatus = {
  tone: "ueberfaellig" | "bald" | "ok" | "keine";
  label: string;
  tage: number | null;
};

function heuteMitternacht(): number {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function formatDatum(iso: string | null): string {
  if (!iso) return "–";
  const [j, m, t] = iso.split("-");
  return `${t}.${m}.${j}`;
}

export function pruefStatus(naechste: string | null): PruefStatus {
  if (!naechste) return { tone: "keine", label: "Keine Frist", tage: null };
  const [j, m, t] = naechste.split("-").map(Number);
  const ziel = new Date(j, m - 1, t).getTime();
  const tage = Math.round((ziel - heuteMitternacht()) / 86_400_000);
  if (tage < 0) {
    const n = -tage;
    return {
      tone: "ueberfaellig",
      label: `${n} ${n === 1 ? "Tag" : "Tage"} überfällig`,
      tage,
    };
  }
  if (tage === 0) return { tone: "bald", label: "Heute fällig", tage };
  if (tage <= 14)
    return {
      tone: "bald",
      label: `In ${tage} ${tage === 1 ? "Tag" : "Tagen"} fällig`,
      tage,
    };
  return { tone: "ok", label: `Gültig bis ${formatDatum(naechste)}`, tage };
}
