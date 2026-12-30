import { alleSeiten } from "./alleSeiten";
import type { Datenquelle } from "./daten";

// Anbindung an den eigenen Webspace (server/api/index.php). Angemeldet ist man über ein Cookie,
// das der Browser selbst verwaltet; hier steht nur, mit welcher Adresse.
const API = "./api/index.php";
const STORAGE_KEY = "pruefwerk.angemeldet";

let session: { email: string } | null = null;
try {
  const email = localStorage.getItem(STORAGE_KEY);
  if (email) session = { email };
} catch {
  /* Speicher nicht verfügbar */
}
const listeners = new Set<() => void>();

function merken(email: string | null) {
  session = email ? { email } : null;
  try {
    if (email) localStorage.setItem(STORAGE_KEY, email);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* gilt dann nur bis zum Neuladen */
  }
  listeners.forEach((l) => l());
}

async function anfrage<T>(aktion: string, abfrage = "", body?: unknown): Promise<T> {
  const istBlob = body instanceof Blob;
  let res: Response;
  try {
    res = await fetch(`${API}?aktion=${aktion}${abfrage && `&${abfrage}`}`, {
      method: body === undefined ? "GET" : "POST",
      headers:
        body === undefined
          ? {}
          : { "X-PruefWerk": "1", "Content-Type": istBlob ? body.type : "application/json" },
      body: body === undefined ? undefined : istBlob ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error("Keine Verbindung zum Server.");
  }
  const antwort = await res.json().catch(() => undefined);
  if (res.status === 401) merken(null);
  if (!res.ok || antwort === undefined)
    throw new Error(antwort?.message ?? `Der Server antwortet nicht richtig (Fehler ${res.status}).`);
  return antwort as T;
}

const select = <T>(tabelle: string, abfrage = "select=*") =>
  anfrage<T[]>("zeilen", `tabelle=${tabelle}&${abfrage}`);

export const daten: Datenquelle = {
  getSession: () => session,
  subscribe: (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  signIn: async (email, passwort) =>
    merken((await anfrage<{ email: string }>("anmelden", "", { email, passwort })).email),
  signOut: () => {
    // Das Cookie kann nur der Server löschen; klappt das nicht, ist man hier trotzdem draußen.
    anfrage("abmelden", "", {}).catch(() => {});
    merken(null);
  },
  passwortAendern: async (alt, neu) => {
    await anfrage("passwort", "", { alt, neu });
  },
  // Wer ein Konto hat, ist zugelassen – gefragt wird nur, ob die Anmeldung noch gilt.
  istZugelassen: async () => {
    await anfrage("ich");
    return true;
  },
  select,
  selectAlle: <T>(tabelle: string, abfrage: string) =>
    alleSeiten((ab, anzahl) => select<T>(tabelle, `${abfrage}&limit=${anzahl}&offset=${ab}`)),
  insert: (tabelle, zeile) => anfrage("anlegen", `tabelle=${tabelle}`, zeile),
  update: (tabelle, filter, werte) => anfrage("aendern", `tabelle=${tabelle}&${filter}`, werte),
  remove: (tabelle, filter) => anfrage("loeschen", `tabelle=${tabelle}&${filter}`, {}),
  einstellungenSpeichern: (zeile) => anfrage("einstellungen", "", zeile),
  uploadFoto: async (pfad, datei) => {
    await anfrage("foto-speichern", `pfad=${encodeURIComponent(pfad)}`, datei);
  },
  fotoUrl: async (pfad) => `${API}?aktion=foto&pfad=${encodeURIComponent(pfad)}`,
  wiederherstellen: (tabellen) => anfrage("wiederherstellen", "", { tabellen }),
};
