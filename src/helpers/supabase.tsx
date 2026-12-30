import { alleSeiten } from "./alleSeiten";
import type { Session } from "./dbTypes";

// Direkte Anbindung an Supabase über die Web-Schnittstelle (ohne Bibliothek).
// Der "anon"-Schlüssel ist öffentlich vorgesehen; geschützt sind die Daten
// durch Anmeldung und die Zugriffsliste (Row Level Security in Supabase).
const BASE_URL = "https://zoplutgdeflxwovzgujr.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpvcGx1dGdkZWZseHdvdnpndWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5MjIxMjEsImV4cCI6MjExMTQ5ODEyMX0.PGGaUCw2bWiASt41eXlz9VPCvvfq0tTYLP88hXNLano";
const STORAGE_KEY = "pruefwerk.session";

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let session: Session | null = loadSession();
const listeners = new Set<() => void>();

function saveSession(next: Session | null) {
  session = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* Speicher nicht verfügbar – Sitzung gilt nur bis zum Neuladen */
  }
  listeners.forEach((l) => l());
}

function toSession(data: any): Session {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    email: data.user?.email ?? "",
  };
}

function deutscherFehler(d: any): string {
  const msg = String(d?.error_description ?? d?.msg ?? d?.message ?? "");
  if (/invalid login/i.test(msg)) return "E-Mail oder Passwort stimmt nicht.";
  if (/not confirmed/i.test(msg))
    return "Bitte zuerst den Link in der Bestätigungs-Mail anklicken.";
  if (/already registered/i.test(msg))
    return "Diese E-Mail ist schon registriert – bitte anmelden.";
  if (/rate limit|too many/i.test(msg))
    return "Zu viele Versuche. Bitte in einer Minute noch einmal probieren.";
  if (/password/i.test(msg) && /(6|short|weak|least)/i.test(msg))
    return "Das Passwort ist zu kurz (mindestens 6 Zeichen).";
  if (/row-level security/i.test(msg))
    return "Dieses Konto ist noch nicht für PrüfWerk freigeschaltet.";
  return msg || "Das hat nicht geklappt.";
}

async function authRequest(path: string, body: unknown): Promise<any> {
  const res = await fetch(`${BASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(deutscherFehler(data));
  return data;
}

async function gueltigerToken(): Promise<string> {
  if (!session) throw new Error("Nicht angemeldet.");
  if (session.expiresAt - Date.now() < 60_000) {
    try {
      const data = await authRequest("token?grant_type=refresh_token", {
        refresh_token: session.refreshToken,
      });
      saveSession(toSession(data));
    } catch {
      saveSession(null);
      throw new Error("Sitzung abgelaufen. Bitte neu anmelden.");
    }
  }
  return session!.accessToken;
}

async function rest<T>(
  method: string,
  pfad: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<T[]> {
  const token = await gueltigerToken();
  const res = await fetch(`${BASE_URL}/rest/v1/${pfad}`, {
    method,
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(deutscherFehler(e) || `Fehler ${res.status}`);
  }
  if (res.status === 204) return [];
  const text = await res.text();
  return text ? (JSON.parse(text) as T[]) : [];
}

export const supabase = {
  getSession: (): Session | null => session,

  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async signIn(email: string, password: string) {
    const data = await authRequest("token?grant_type=password", {
      email,
      password,
    });
    saveSession(toSession(data));
  },

  /** true = Bestätigungs-Mail wurde verschickt, false = sofort angemeldet */
  async signUp(email: string, password: string): Promise<boolean> {
    const data = await authRequest("signup", { email, password });
    if (data.access_token) {
      saveSession(toSession(data));
      return false;
    }
    return true;
  },

  signOut() {
    saveSession(null);
  },

  select<T>(tabelle: string, abfrage = "select=*"): Promise<T[]> {
    return rest<T>("GET", `${tabelle}?${abfrage}`);
  },

  /** Wie select, aber ohne die Grenze von 1000 Zeilen. Braucht eine eindeutige Sortierung. */
  selectAlle<T>(tabelle: string, abfrage: string): Promise<T[]> {
    return alleSeiten((ab, anzahl) =>
      rest<T>("GET", `${tabelle}?${abfrage}&limit=${anzahl}&offset=${ab}`),
    );
  },

  insert<T>(tabelle: string, zeile: unknown): Promise<T[]> {
    return rest<T>("POST", tabelle, zeile);
  },

  /** Legt die Zeile an oder ändert sie, wenn es sie (gleicher Wert in `spalte`) schon gibt. */
  upsert<T>(tabelle: string, spalte: string, zeile: unknown): Promise<T[]> {
    return rest<T>("POST", `${tabelle}?on_conflict=${spalte}`, zeile, {
      Prefer: "return=representation,resolution=merge-duplicates",
    });
  },

  update<T>(tabelle: string, filter: string, werte: unknown): Promise<T[]> {
    return rest<T>("PATCH", `${tabelle}?${filter}`, werte);
  },

  remove(tabelle: string, filter: string): Promise<unknown[]> {
    return rest<unknown>("DELETE", `${tabelle}?${filter}`);
  },

  async istZugelassen(): Promise<boolean> {
    const token = await gueltigerToken();
    const res = await fetch(`${BASE_URL}/rest/v1/rpc/ist_zugelassen`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    if (!res.ok) return false;
    return (await res.json()) === true;
  },

  async uploadFoto(pfad: string, datei: Blob): Promise<void> {
    const token = await gueltigerToken();
    const res = await fetch(`${BASE_URL}/storage/v1/object/fotos/${pfad}`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": datei.type || "image/jpeg",
        "x-upsert": "true",
      },
      body: datei,
    });
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      throw new Error(deutscherFehler(e) || "Foto konnte nicht gespeichert werden.");
    }
  },

  async fotoUrl(pfad: string): Promise<string> {
    const token = await gueltigerToken();
    const res = await fetch(`${BASE_URL}/storage/v1/object/sign/fotos/${pfad}`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: 3600 }),
    });
    if (!res.ok) throw new Error("Foto konnte nicht geladen werden.");
    const data = await res.json();
    return `${BASE_URL}/storage/v1${data.signedURL}`;
  },
};
