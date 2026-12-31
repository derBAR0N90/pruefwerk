import type { Messverfahren, Pruefart } from "./pruefangaben";

export type Session = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  email: string;
};

export type Kunde = {
  id: string;
  name: string;
  kunden_nr: string | null;
  anschrift: string | null;
  ansprechpartner: string | null;
  telefon: string | null;
  email: string | null;
  bemerkungen: string | null;
  /** Firmenlogo als kleines Bild (Data-URL), null = Anfangsbuchstabe */
  logo: string | null;
  archiviert: boolean;
};

export type Klasse = 1 | 2 | 3;

export type OrtTyp = "gebaeude" | "raum" | "container";

/** Ort eines Kunden; die Tabelle heißt aus der ersten Version noch "containers". */
export type Ort = {
  id: string;
  kunde_id: string;
  typ: OrtTyp;
  name: string;
  etiketten_id: string | null;
  bemerkungen: string | null;
};

export type Betriebsmittel = {
  id: string;
  kunde_id: string;
  etiketten_id: string;
  hersteller: string | null;
  geraeteart: string | null;
  typenbezeichnung: string | null;
  schutzklasse: Klasse | null;
  container_id: string | null;
  pruefintervall: number;
  letzte_pruefung: string | null;
  naechste_pruefung: string | null;
  letztes_ergebnis: string | null;
  bemerkungen: string | null;
  foto_pfad: string | null;
  /** m */
  leitungslaenge: number | null;
  /** mm² */
  querschnitt: number | null;
  /** kW; leer = keine Heizelemente */
  heizleistung: number | null;
  /** Auslösestrom in mA; leer = kein FI eingebaut */
  fi_strom: number | null;
  containers?: { name: string } | null;
};

export type Pruefung = {
  id: string;
  betriebsmittel_id: string;
  etiketten_id: string | null;
  geraete_name: string | null;
  schutzklasse: Klasse | null;
  schutzleiterwiderstand: number | null;
  isolationswiderstand: number | null;
  pruefspannung: number | null;
  ersatzableitstrom: number | null;
  pruefdatum: string;
  ergebnis: string;
  pruefer: string | null;
  sichtpruefung: boolean | null;
  funktionspruefung: boolean | null;
  bemerkungen: string | null;
  /** Die folgenden Angaben fehlen bei älteren Prüfungen. */
  pruefart: Pruefart | null;
  messverfahren: Messverfahren | null;
  /** Auslösezeit des FI in ms */
  fi_zeit: number | null;
  pruefgeraet: string | null;
  pruefgeraet_nr: string | null;
  kalibriert_bis: string | null;
  /** Grenzwerte zum Zeitpunkt der Prüfung; leer = Standard */
  grenzwerte: Record<string, unknown> | null;
};
