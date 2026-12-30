export type Grenzwerte = {
  /** Schutzleiter in Ω: Leitung bis 5 m / lange Leitung höchstens */
  sl: number;
  slMax: number;
  /** Isolation in MΩ, Schutzklasse I / II (mindestens) */
  iso1: number;
  iso2: number;
  /** Ableitstrom in mA, Schutzklasse I / II (höchstens) */
  ableit1: number;
  ableit2: number;
};

/** Gilt auch für alle Prüfungen, die ohne eigene Grenzwerte gespeichert wurden – nicht ändern. */
export const STANDARD_GRENZWERTE: Grenzwerte = {
  sl: 0.3,
  slMax: 1,
  iso1: 1,
  iso2: 2,
  ableit1: 3.5,
  ableit2: 0.5,
};

const brauchbar = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function grenzwerteAus(roh: Partial<Record<string, unknown>> | null | undefined): Grenzwerte {
  const g = { ...STANDARD_GRENZWERTE };
  for (const k of Object.keys(g) as (keyof Grenzwerte)[]) {
    const wert = roh?.[k];
    if (brauchbar(wert)) g[k] = wert;
  }
  return g;
}

export type KlassenGrenzen = { sl: number; slMax: number; iso: number; ableit: number };

export const fuerKlasse = (g: Grenzwerte, klasse: 1 | 2): KlassenGrenzen => ({
  sl: g.sl,
  slMax: g.slMax,
  iso: klasse === 1 ? g.iso1 : g.iso2,
  ableit: klasse === 1 ? g.ableit1 : g.ableit2,
});

type Messwerte = { sl: number | null; iso: number | null; ableit: number | null };
type Urteil = "ok" | "mangel" | "offen";

const urteil = (wert: number | null, passt: (n: number) => boolean): Urteil =>
  wert === null ? "offen" : passt(wert) ? "ok" : "mangel";

export const beurteilen = (g: KlassenGrenzen, w: Messwerte) => ({
  sl: urteil(w.sl, (n) => n <= g.slMax),
  iso: urteil(w.iso, (n) => n >= g.iso),
  ableit: urteil(w.ableit, (n) => n <= g.ableit),
});

export function grenzwerteFehler(g: Record<keyof Grenzwerte, number | null>): string | null {
  if (!Object.values(g).every(brauchbar))
    return "Bitte bei jedem Grenzwert eine Zahl größer als 0 eintragen.";
  if (g.slMax! < g.sl!)
    return "Der Schutzleiter-Grenzwert für lange Leitungen darf nicht kleiner sein als der bis 5 m.";
  return null;
}

/** Widerstand mit mindestens zwei Nachkommastellen: 0,3 → „0,30“ */
export const alsOhm = (n: number) =>
  n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
