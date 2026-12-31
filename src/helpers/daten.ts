import type { Session } from "./dbTypes";

/** Was die App von ihrer Datenablage braucht – bei Supabase, auf dem eigenen Webspace und auf dem Gerät gleich. */
export type Datenquelle = {
  /** Nur bei der Ablage auf dem Gerät: Dort gibt es keine Anmeldung, dafür muss man selbst sichern. */
  lokal?: {
    /** Zeitpunkt der ersten Änderung seit der letzten Sicherung, null = alles gesichert */
    ungesichertSeit: () => number | null;
    gesichert: () => void;
  };
  getSession: () => Pick<Session, "email"> | null;
  subscribe: (listener: () => void) => () => void;
  signIn: (email: string, passwort: string) => Promise<void>;
  /** Fehlt, wenn man sich nicht selbst registrieren kann. true = Bestätigungs-Mail wurde verschickt */
  signUp?: (email: string, passwort: string) => Promise<boolean>;
  signOut: () => void;
  passwortAendern?: (alt: string, neu: string) => Promise<void>;
  istZugelassen: () => Promise<boolean>;
  select: <T>(tabelle: string, abfrage?: string) => Promise<T[]>;
  /** Wie select, aber ohne die Grenze von 1000 Zeilen. Braucht eine eindeutige Sortierung. */
  selectAlle: <T>(tabelle: string, abfrage: string) => Promise<T[]>;
  insert: <T>(tabelle: string, zeile: unknown) => Promise<T[]>;
  update: <T>(tabelle: string, filter: string, werte: unknown) => Promise<T[]>;
  remove: (tabelle: string, filter: string) => Promise<unknown[]>;
  einstellungenSpeichern: (zeile: Record<string, unknown>) => Promise<unknown>;
  uploadFoto: (pfad: string, datei: Blob) => Promise<void>;
  fotoUrl: (pfad: string) => Promise<string>;
  /** Ersetzt alle Daten; liefert die Zahl der Zeilen je Tabelle. */
  wiederherstellen?: (tabellen: Record<string, unknown[]>) => Promise<Record<string, number>>;
};

// Welche Ablage gemeint ist, entscheidet der Bau: siehe vite.config.ts.
export { daten } from "#datenquelle";
