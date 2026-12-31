import type { ProtokollEintrag } from "../components/Pruefprotokoll";
import { merkmaleVon, standDerPruefung } from "./grenzwerte";
import { pruefgeraetText, PRUEFARTEN, ROEMISCH } from "./pruefangaben";
import { komma } from "./zahl";

/** Höhen in Pixeln: Platz auf dem Blatt; davon ab gehen Titel und Kunde (auf Folgeseiten
    bleibt der Platz frei, damit das erste Gerät überall gleich hoch beginnt) und am Ende die Unterschrift. */
const PLATZ = 980;
const KOPF = 134;
/** Briefkopf des Prüfers samt Abstand, nur auf Seite 1: Dort passen dann sieben statt acht Geräte. */
const FIRMENKOPF = 72;
/** Mit beiden Normen (Wiederholung und Reparatur) braucht der Text unter dem Titel eine Zeile mehr. */
const NORMZEILE = 15;
const UNTERSCHRIFT = 52;
/** Gerät und Standortbalken samt Abstand, eine Kommentarzeile */
const GERAET = 95;
const BALKEN = 34;
const KOMMENTARZEILE = 20;
/** Mehr Zeichen passen unter dem Gerätenamen nicht in eine Zeile. */
const ZUSATZ_ZEICHEN = 72;
const ZUSATZZEILE = 15;
/** Mit FI sind die Spalten schmaler, die Nebenangaben brechen um. */
const FI_ZEILE = 15;

/** `neuerStandort` steht beim ersten Gerät eines Orts: Davor kommt der Balken mit dem Ortsnamen. */
export type SeitenEintrag = ProtokollEintrag & { neuerStandort: string | null };

const merkmale = ({ geraet: g, pruefung: p }: ProtokollEintrag) =>
  p ? standDerPruefung(p, g).merkmale : merkmaleVon(g);

/** Hat das Protokoll des Geräts eine Spalte für die FI-Auslösung? */
export const mitFi = (e: ProtokollEintrag) => !!merkmale(e).fiStrom || e.pruefung?.fi_zeit != null;

/** Kleine Zeile unter dem Gerätenamen */
export function zusatzzeile({ geraet: g, pruefung: p }: ProtokollEintrag) {
  const { klasse, heizleistung } = merkmale({ geraet: g, pruefung: p });
  return [
    `Schutzklasse ${ROEMISCH[klasse]}`,
    heizleistung && `Heizleistung ${komma(heizleistung)} kW`,
    p?.pruefart && PRUEFARTEN[p.pruefart].name,
    p && pruefgeraetText(p),
  ]
    .filter(Boolean)
    .join(" · ");
}

const hoehe = (e: SeitenEintrag) =>
  GERAET +
  (mitFi(e) ? FI_ZEILE : 0) +
  (e.neuerStandort ? BALKEN : 0) +
  ZUSATZZEILE * Math.floor(zusatzzeile(e).length / ZUSATZ_ZEICHEN) +
  KOMMENTARZEILE *
  (e.pruefung?.bemerkungen ?? "")
    .split("\n")
    .reduce((n, zeile) => n + Math.ceil(zeile.length / 100), 0);

const gesamthoehe = (blatt: SeitenEintrag[]) =>
  blatt.reduce((n, e) => n + hoehe(e), blatt[0].neuerStandort ? 0 : BALKEN);

function aufBlaetter(liste: SeitenEintrag[], firmenkopf: boolean) {
  const normen = new Set(liste.map((e) => PRUEFARTEN[e.pruefung?.pruefart ?? "wiederholung"].norm));
  const platz = (blatt: number) =>
    PLATZ - KOPF - (firmenkopf && blatt === 0 ? FIRMENKOPF : 0) - (normen.size > 1 ? NORMZEILE : 0);
  const blaetter: SeitenEintrag[][] = [];
  liste.forEach((e) => {
    const blatt = blaetter.at(-1);
    if (blatt && gesamthoehe(blatt) + hoehe(e) <= platz(blaetter.length - 1)) blatt.push(e);
    else blaetter.push([e]);
  });
  // Reicht der Platz auf dem Schlussblatt nicht für die Unterschrift, kommt das letzte Gerät auf ein eigenes.
  const schluss = blaetter.at(-1);
  if (schluss && schluss.length > 1 && gesamthoehe(schluss) > platz(blaetter.length - 1) - UNTERSCHRIFT)
    blaetter.push(schluss.splice(-1));
  return blaetter;
}

export type ProtokollSeite = {
  kundeId: string;
  eintraege: SeitenEintrag[];
  /** Alle Geräte dieses Protokolls, für die Angaben im Kopf auf Seite 1. */
  alle: ProtokollEintrag[];
  /** Letztes Blatt des Kunden – nur dort wird unterschrieben. */
  letzte: boolean;
  /** Alle, die für dieses Protokoll geprüft haben, auch auf den Blättern davor. */
  pruefer: string;
  /** Seitenzählung je Kunde, denn jeder bekommt sein eigenes Protokoll. */
  seite: number;
  seiten: number;
};

export function seitenAufteilen(eintraege: ProtokollEintrag[], kundenIds: string[], firmenkopf = false): ProtokollSeite[] {
  return kundenIds.flatMap((kundeId) => {
    const alle = eintraege.filter((e) => e.geraet.kunde_id === kundeId);
    const pruefer = [...new Set(alle.map((e) => e.pruefung?.pruefer?.trim()).filter(Boolean))].join(", ");
    const blaetter = aufBlaetter(nachOrten(alle), firmenkopf);
    return blaetter.map((blatt, i) => ({
      kundeId,
      eintraege: blatt,
      alle,
      pruefer,
      seite: i + 1,
      seiten: blaetter.length,
      letzte: i === blaetter.length - 1,
    }));
  });
}

function nachOrten(eintraege: ProtokollEintrag[]): SeitenEintrag[] {
  const gruppen = new Map<string, ProtokollEintrag[]>();
  [...eintraege]
    .sort(
      (a, b) =>
        (a.geraet.geraeteart ?? "").localeCompare(b.geraet.geraeteart ?? "", "de") ||
        a.geraet.etiketten_id.localeCompare(b.geraet.etiketten_id),
    )
    .forEach((e) => {
      const name = e.geraet.containers?.name ?? "Ohne Ort";
      gruppen.set(name, [...(gruppen.get(name) ?? []), e]);
    });
  return [...gruppen.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "de", { numeric: true }))
    .flatMap(([standort, liste]) => liste.map((e, i) => ({ ...e, neuerStandort: i === 0 ? standort : null })));
}
