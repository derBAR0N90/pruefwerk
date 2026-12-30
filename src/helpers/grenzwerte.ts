import type { Betriebsmittel, Klasse, Pruefung } from "./dbTypes";
import { zahl } from "./zahl";

export type Grenzwerte = {
  /** Schutzleiter in Ω: Leitung bis 5 m / lange Leitung höchstens */
  sl: number;
  slMax: number;
  /** Isolation in MΩ, Schutzklasse I / II / III / Klasse I mit Heizelementen (mindestens) */
  iso1: number;
  iso2: number;
  iso3: number;
  isoHeiz: number;
  /** Ableitstrom in mA, Schutzklasse I / II (höchstens) */
  ableit1: number;
  ableit2: number;
  /** Auslösezeit des FI in ms (höchstens) */
  fi: number;
};

/** Gilt auch für alle Prüfungen, die ohne eigene Grenzwerte gespeichert wurden – nicht ändern. */
export const STANDARD_GRENZWERTE: Grenzwerte = {
  sl: 0.3,
  slMax: 1,
  iso1: 1,
  iso2: 2,
  iso3: 0.25,
  isoHeiz: 0.3,
  ableit1: 3.5,
  ableit2: 0.5,
  fi: 300,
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

/** Was am Gerät die Grenzwerte bestimmt; leer = unbekannt oder nicht vorhanden. */
export type Merkmale = {
  klasse: Klasse;
  /** m */
  laenge?: number | null;
  /** mm² */
  querschnitt?: number | null;
  /** kW */
  heizleistung?: number | null;
  /** Auslösestrom des FI in mA */
  fiStrom?: number | null;
};

/** Die Grenzwerte, die für ein bestimmtes Gerät gelten. */
export type Grenzen = { sl: number; slMax: number; iso: number; ableit: number; fi: number };

const runden = (n: number, stellen: number) => Number(n.toFixed(stellen));

/**
 * Leitungen bis 1,5 mm²: Grundwert bis 5 m, je angefangene weitere 7,5 m 0,1 Ω mehr.
 * Dickere: Kupferwiderstand der Leitung + 0,1 Ω, aber nie strenger als der Grundwert.
 * Ohne bekannte Länge gilt der Grundwert.
 */
export function schutzleiterGrenze(g: Grenzwerte, laenge?: number | null, querschnitt?: number | null): number {
  if (!laenge || laenge <= 5) return g.sl;
  const wert =
    querschnitt && querschnitt > 1.5
      ? Math.max(g.sl, (0.0178 * laenge) / querschnitt + 0.1)
      : g.sl + 0.1 * Math.ceil((laenge - 5) / 7.5);
  return Math.min(g.slMax, runden(wert, 2));
}

export function fuerGeraet(g: Grenzwerte, m: Merkmale): Grenzen {
  const heiz = m.klasse === 1 && !!m.heizleistung;
  return {
    sl: schutzleiterGrenze(g, m.laenge, m.querschnitt),
    slMax: g.slMax,
    iso: m.klasse === 3 ? g.iso3 : m.klasse === 2 ? g.iso2 : heiz ? g.isoHeiz : g.iso1,
    // Über 3,5 kW Heizleistung: 1 mA je kW, höchstens 10 mA
    ableit:
      m.klasse !== 1
        ? g.ableit2
        : heiz && m.heizleistung! > 3.5
          ? Math.max(g.ableit1, Math.min(10, m.heizleistung!))
          : g.ableit1,
    fi: g.fi,
  };
}

/** Liest „Länge: 25m“ und „Kabel: 3x1,5mm²“, denn so steht es bei vielen Geräten in den Bemerkungen. */
export function leitungAusText(text: string | null | undefined) {
  const treffer = (muster: RegExp) => {
    const n = zahl(text?.match(muster)?.[1] ?? "");
    return brauchbar(n) ? n : null;
  };
  return {
    laenge: treffer(/Länge:\s*(\d+(?:[.,]\d+)?)\s*m(?![\wm²])/i),
    querschnitt: treffer(/\d\s*[xG×]\s*(\d+(?:[.,]\d+)?)\s*(?:mm|²|qmm)/i),
  };
}

/** Eingetragene Werte gehen vor; sonst zählt, was in den Bemerkungen steht. */
export function merkmaleVon(g: Betriebsmittel): Merkmale {
  const text = leitungAusText(g.bemerkungen);
  return {
    klasse: g.schutzklasse ?? 1,
    laenge: g.leitungslaenge ?? text.laenge,
    querschnitt: g.querschnitt ?? text.querschnitt,
    heizleistung: g.heizleistung ?? null,
    fiStrom: g.fi_strom ?? null,
  };
}

/** Was mit der Prüfung gespeichert wird: Vorgaben, Gerätedaten und die daraus folgenden Grenzen. */
export const grenzwerteFesthalten = (g: Grenzwerte, m: Merkmale) => ({ ...g, merkmale: m, gilt: fuerGeraet(g, m) });

/** Grenzen und Gerätedaten, die bei der Prüfung galten; ältere Prüfungen haben sie nicht gespeichert. */
export function standDerPruefung(p: Pruefung, geraet: Betriebsmittel): { merkmale: Merkmale; grenzen: Grenzen } {
  const roh = p.grenzwerte as { merkmale?: Merkmale; gilt?: Partial<Grenzen> } | null;
  const gilt = roh?.gilt;
  if (roh?.merkmale && gilt && [gilt.sl, gilt.slMax, gilt.iso, gilt.ableit, gilt.fi].every(brauchbar))
    return { merkmale: roh.merkmale, grenzen: gilt as Grenzen };
  const merkmale = { ...merkmaleVon(geraet), klasse: p.schutzklasse ?? geraet.schutzklasse ?? 1 };
  return { merkmale, grenzen: fuerGeraet(grenzwerteAus(p.grenzwerte), merkmale) };
}

type Messwerte = { sl: number | null; iso: number | null; ableit: number | null; fi?: number | null };
type Urteil = "ok" | "mangel" | "offen";

const urteil = (wert: number | null | undefined, passt: (n: number) => boolean): Urteil =>
  wert == null ? "offen" : passt(wert) ? "ok" : "mangel";

export const beurteilen = (g: Grenzen, w: Messwerte) => ({
  sl: urteil(w.sl, (n) => n <= g.sl),
  iso: urteil(w.iso, (n) => n >= g.iso),
  ableit: urteil(w.ableit, (n) => n <= g.ableit),
  fi: urteil(w.fi, (n) => n <= g.fi),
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
