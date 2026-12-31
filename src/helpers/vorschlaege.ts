import type { Betriebsmittel, Klasse } from "./dbTypes";

type Feld = "geraeteart" | "hersteller" | "typenbezeichnung";
export type Angaben = Partial<Pick<Betriebsmittel, Feld>>;
type Geraet = Pick<Betriebsmittel, Feld | "foto_pfad">;

const MAX = 6;
const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** 3 = beginnt so, 2 = ein Wort darin beginnt so, 1 = kommt darin vor, 0 = passt nicht */
const treffer = (wert: string, text: string) =>
  wert.startsWith(text) ? 3 : wert.split(/[\s/+-]/).some((w) => w.startsWith(text)) ? 2 : wert.includes(text) ? 1 : 0;

/**
 * Schon verwendete Werte für ein Feld, passendste zuerst. `rest` sind die übrigen Angaben:
 * Was dazu schon einmal eingetragen war, steht oben und wird auch ohne Tippen angeboten.
 */
export function vorschlaege(geraete: Geraet[], feld: Feld, eingabe: string, rest: Angaben = {}): string[] {
  const text = norm(eingabe);
  const bedingungen = (Object.entries(rest) as [Feld, string][]).filter(([, w]) => norm(w));
  type Eintrag = { wert: string; guete: number; passend: number; anzahl: number };
  const werte = new Map<string, Eintrag>();
  for (const g of geraete) {
    const wert = g[feld]?.trim();
    if (!wert) continue;
    const e = werte.get(norm(wert)) ?? { wert, guete: treffer(norm(wert), text), passend: 0, anzahl: 0 };
    e.anzahl++;
    if (bedingungen.length > 0 && bedingungen.every(([f, w]) => norm(g[f]) === norm(w))) e.passend++;
    werte.set(norm(wert), e);
  }
  const liste = [...werte.values()]
    .filter((e) => (text ? e.guete > 0 : e.passend > 0))
    .sort(
      (a, b) =>
        Number(b.passend > 0) - Number(a.passend > 0) ||
        b.guete - a.guete ||
        b.passend - a.passend ||
        b.anzahl - a.anzahl ||
        a.wert.localeCompare(b.wert, "de"),
    )
    .slice(0, MAX)
    .map((e) => e.wert);
  // Steht der einzige Vorschlag schon genau so da, hilft er nicht mehr.
  return liste.length === 1 && liste[0] === eingabe.trim() ? [] : liste;
}

/** Geräte mit gleicher Bezeichnung und gleichem Hersteller, wenn möglich auch gleichem Typ */
function gleiche<T extends Angaben>(geraete: T[], angaben: Angaben): T[] {
  if (!norm(angaben.geraeteart)) return [];
  const gleich = (f: Feld) => (g: T) => norm(g[f]) === norm(angaben[f]);
  const alle = geraete.filter(gleich("geraeteart")).filter(gleich("hersteller"));
  const mitTyp = norm(angaben.typenbezeichnung) ? alle.filter(gleich("typenbezeichnung")) : [];
  return mitTyp.length > 0 ? mitTyp : alle;
}

/** Schutzklasse, die mehr als die Hälfte der gleichen Geräte hat; sonst null. */
export function klasseVonGleichen(
  geraete: (Angaben & Pick<Betriebsmittel, "schutzklasse">)[],
  angaben: Angaben,
): Klasse | null {
  const klassen = gleiche(geraete, angaben).flatMap((g) => g.schutzklasse ?? []);
  return ([1, 2, 3] as const).find((k) => klassen.filter((x) => x === k).length > klassen.length / 2) ?? null;
}

/**
 * Das bei gleichen Geräten meistgenutzte eigene Foto.
 * null = keines, oder die meisten zeigen das eingebaute Beispielbild.
 */
export function fotoVonGleichen(geraete: Geraet[], angaben: Angaben, hatBeispielbild: boolean): string | null {
  const auswahl = gleiche(geraete, angaben);
  const fotos = auswahl.map((g) => g.foto_pfad).filter((p): p is string => !!p);
  if (fotos.length === 0 || (hatBeispielbild && auswahl.length - fotos.length > fotos.length)) return null;
  const zeit = (p: string) => Number(/\/(\d+)\./.exec(p)?.[1] ?? 0);
  return fotos.reduce((a, b) => (zeit(b) > zeit(a) ? b : a));
}
