import type { Datenquelle } from "./daten";

// Ablage auf dem Gerät selbst (IndexedDB): keine Anmeldung, kein Server, kein Internet nötig.
// Die Regeln der Datenbank – eindeutige Namen, Verweise, Mitlöschen – gelten hier genauso.

type Zeile = Record<string, unknown> & { id: string };
const TABELLEN = ["kunden", "containers", "betriebsmittel", "pruefungen"] as const;
type Tabelle = (typeof TABELLEN)[number];
type Foto = { typ: string; bytes: ArrayBuffer };

const leer = (...spalten: string[]) => Object.fromEntries(spalten.map((s) => [s, null]));
/** Alle Spalten mit ihrer Vorgabe, damit jede Zeile vollständig ist. */
const VORGABEN: Record<Tabelle, Record<string, unknown>> = {
  kunden: {
    ...leer("name", "kunden_nr", "anschrift", "ansprechpartner", "telefon", "email", "bemerkungen", "logo"),
    archiviert: false,
  },
  containers: { ...leer("kunde_id", "name", "etiketten_id", "bemerkungen"), typ: "container" },
  betriebsmittel: {
    ...leer("kunde_id", "etiketten_id", "hersteller", "geraeteart", "typenbezeichnung", "seriennummer"),
    ...leer("schutzklasse", "container_id", "letzte_pruefung", "naechste_pruefung", "letztes_ergebnis"),
    ...leer("bemerkungen", "foto_pfad", "leitungslaenge", "querschnitt", "heizleistung", "fi_strom"),
    pruefintervall: 6,
  },
  pruefungen: {
    ...leer("betriebsmittel_id", "etiketten_id", "geraete_name", "schutzklasse", "schutzleiterwiderstand"),
    ...leer("isolationswiderstand", "pruefspannung", "ersatzableitstrom", "pruefdatum", "pruefer"),
    ...leer("sichtpruefung", "funktionspruefung", "bemerkungen", "grenzwerte", "pruefart", "messverfahren"),
    ...leer("fi_zeit", "pruefgeraet", "pruefgeraet_nr", "kalibriert_bis"),
    ergebnis: "bestanden",
  },
};
const PFLICHT: Record<Tabelle, string[]> = {
  kunden: ["name"],
  containers: ["kunde_id", "name"],
  betriebsmittel: ["kunde_id", "etiketten_id"],
  pruefungen: ["betriebsmittel_id", "pruefdatum"],
};
const FEST = ["id", "kunde_id", "betriebsmittel_id", "created_at"];

// ---------- IndexedDB ----------

const fertig = <T>(anfrage: IDBRequest<T>) =>
  new Promise<T>((ja, nein) => {
    anfrage.onsuccess = () => ja(anfrage.result);
    anfrage.onerror = () => nein(anfrage.error);
  });

let offen: Promise<IDBDatabase> | null = null;
function oeffnen(): Promise<IDBDatabase> {
  offen ??= new Promise<IDBDatabase>((ja, nein) => {
    const anfrage = indexedDB.open("pruefwerk", 1);
    anfrage.onupgradeneeded = () => {
      TABELLEN.forEach((t) => anfrage.result.createObjectStore(t, { keyPath: "id" }));
      anfrage.result.createObjectStore("einstellungen");
      anfrage.result.createObjectStore("fotos");
    };
    anfrage.onsuccess = () => ja(anfrage.result);
    anfrage.onerror = () => nein(new Error("Der Speicher auf diesem Gerät ist nicht verfügbar."));
  }).catch((e) => {
    offen = null;
    throw e;
  });
  return offen;
}

/** Führt alles oder nichts aus: Wirft die Arbeit einen Fehler, bleibt der alte Stand. */
async function vorgang<T>(
  modus: IDBTransactionMode,
  arbeit: (tabelle: (name: string) => IDBObjectStore) => Promise<T>,
): Promise<T> {
  const tx = (await oeffnen()).transaction([...TABELLEN, "einstellungen", "fotos"], modus);
  const ende = new Promise<void>((ja, nein) => {
    tx.oncomplete = () => ja();
    tx.onabort = () =>
      nein(
        tx.error?.name === "QuotaExceededError"
          ? new Error("Auf diesem Gerät ist kein Speicherplatz mehr frei.")
          : (tx.error ?? new Error("Das Speichern wurde abgebrochen.")),
      );
  });
  let ergebnis: T;
  try {
    ergebnis = await arbeit((name) => tx.objectStore(name));
  } catch (e) {
    ende.catch(() => {});
    try {
      tx.abort();
    } catch {
      /* schon abgebrochen */
    }
    throw e;
  }
  await ende;
  return ergebnis;
}

type Speicher = Parameters<Parameters<typeof vorgang>[1]>[0];
const alle = (t: Speicher, name: Tabelle) => fertig(t(name).getAll() as IDBRequest<Zeile[]>);

// ---------- Abfragen ----------

const bekannt = (tabelle: string): Tabelle => {
  if (!TABELLEN.includes(tabelle as Tabelle)) throw new Error(`Unbekannte Tabelle: ${tabelle}`);
  return tabelle as Tabelle;
};

/** Filter wie "id=eq.…" oder "id=in.(…,…)" */
function passend(abfrage: URLSearchParams): (z: Zeile) => boolean {
  const filter = [...abfrage]
    .filter(([s]) => !["select", "order", "limit", "offset"].includes(s))
    .map(([spalte, ausdruck]) => {
      const liste = ausdruck.startsWith("eq.")
        ? [ausdruck.slice(3)]
        : ausdruck.match(/^in\.\((.*)\)$/s)?.[1].split(",");
      if (!liste) throw new Error("Unbekannter Filter.");
      return [spalte, new Set(liste)] as const;
    });
  return (z) => filter.every(([spalte, werte]) => z[spalte] != null && werte.has(String(z[spalte])));
}

const { compare } = new Intl.Collator("de");
function vergleich(spalte: string, a: unknown, b: unknown): number {
  // Zeitpunkte aus einer Sicherung können anders geschrieben sein als hier erzeugte.
  if (spalte === "created_at") return Date.parse(String(a)) - Date.parse(String(b));
  return typeof a === "number" && typeof b === "number" ? a - b : compare(String(a), String(b));
}

/** Sortierung wie "name.asc,id.asc"; leere Werte aufsteigend am Ende, absteigend am Anfang. */
function sortiert(zeilen: Zeile[], order: string | null): Zeile[] {
  if (!order) return zeilen;
  const regeln = order.split(",").map((r) => r.split("."));
  return zeilen.sort((a, b) => {
    for (const [spalte, richtung, nullen] of regeln) {
      const ab = richtung === "desc";
      const [x, y] = [a[spalte], b[spalte]];
      if (x == null || y == null) {
        if (x == null && y == null) continue;
        return (x == null) === (ab && nullen !== "nullslast") ? -1 : 1;
      }
      const v = vergleich(spalte, x, y);
      if (v) return ab ? -v : v;
    }
    return 0;
  });
}

async function lesen<T>(t: Speicher, tabelle: Tabelle, abfrage: string): Promise<T[]> {
  const q = new URLSearchParams(abfrage);
  const ab = Number(q.get("offset") ?? 0);
  const zeilen = sortiert((await alle(t, tabelle)).filter(passend(q)), q.get("order")).slice(
    ab,
    q.has("limit") ? ab + Number(q.get("limit")) : undefined,
  );
  if (!q.get("select")?.includes("containers(name)")) return zeilen as T[];
  const orte = new Map((await alle(t, "containers")).map((o) => [o.id, o.name]));
  return zeilen.map((z) => ({
    ...z,
    containers: z.container_id ? { name: orte.get(z.container_id as string) } : null,
  })) as T[];
}

// ---------- Regeln ----------

/** Prüft Zeilen gegen den gesamten Bestand der Tabelle (die neuen Zeilen schon eingerechnet). */
function pruefen(
  tabelle: Tabelle,
  neue: Zeile[],
  bestand: Zeile[],
  kunden: Set<unknown>,
  orte: Map<unknown, unknown>,
  geraete: Set<unknown>,
) {
  const eindeutig = (z: Zeile) =>
    tabelle === "kunden"
      ? z.name
      : tabelle === "containers"
        ? JSON.stringify([z.kunde_id, z.name])
        : JSON.stringify([z.kunde_id, z.etiketten_id]);
  const anzahl = new Map<unknown, number>();
  if (tabelle !== "pruefungen")
    bestand.forEach((z) => anzahl.set(eindeutig(z), (anzahl.get(eindeutig(z)) ?? 0) + 1));
  for (const z of neue) {
    const fehlt = PFLICHT[tabelle].find((s) => z[s] == null || String(z[s]).trim() === "");
    if (fehlt) throw new Error(`Darf nicht leer sein: ${fehlt}`);
    // Die Seiten erkennen die Wörter "duplicate" und "foreign key" und zeigen dann ihren eigenen Text.
    if (tabelle !== "pruefungen" && anzahl.get(eindeutig(z))! > 1) throw new Error("duplicate key");
    if ("kunde_id" in z && !kunden.has(z.kunde_id)) throw new Error("Diesen Kunden gibt es nicht mehr.");
    if (tabelle === "betriebsmittel" && z.container_id && orte.get(z.container_id) !== z.kunde_id)
      throw new Error("Der Ort gehört zu einem anderen Kunden.");
    if (tabelle === "pruefungen" && !geraete.has(z.betriebsmittel_id))
      throw new Error("Dieses Gerät gibt es nicht mehr.");
  }
}

async function schreiben(t: Speicher, tabelle: Tabelle, neue: Zeile[]) {
  const ids = new Set(neue.map((z) => z.id));
  const bestand = [...(await alle(t, tabelle)).filter((z) => !ids.has(z.id)), ...neue];
  const verweist = tabelle !== "kunden";
  pruefen(
    tabelle,
    neue,
    bestand,
    new Set(verweist ? (await alle(t, "kunden")).map((k) => k.id) : []),
    new Map(tabelle === "betriebsmittel" ? (await alle(t, "containers")).map((o) => [o.id, o.kunde_id]) : []),
    new Set(tabelle === "pruefungen" ? (await alle(t, "betriebsmittel")).map((g) => g.id) : []),
  );
  neue.forEach((z) => t(tabelle).put(z));
}

const vollstaendig = (tabelle: Tabelle, zeile: Record<string, unknown>): Zeile => {
  const { containers: _ort, ...werte } = zeile;
  return {
    ...VORGABEN[tabelle],
    created_at: new Date().toISOString(),
    ...werte,
    id: (werte.id as string) ?? crypto.randomUUID(),
  };
};

// ---------- Fotos ----------

const fotoAdressen = new Map<string, string>();
const adresseFreigeben = (pfad: string) => {
  const url = fotoAdressen.get(pfad);
  if (url) URL.revokeObjectURL(url);
  fotoAdressen.delete(pfad);
};

/** Löscht alle Fotos, die zu keinem Gerät mehr gehören. */
async function fotosAufraeumen(t: Speicher) {
  const gebraucht = new Set((await alle(t, "betriebsmittel")).map((g) => g.foto_pfad));
  for (const pfad of await fertig(t("fotos").getAllKeys()))
    if (!gebraucht.has(pfad)) {
      t("fotos").delete(pfad);
      adresseFreigeben(String(pfad));
    }
}

// ---------- Erinnerung an die Sicherung ----------

const UNGESICHERT = "pruefwerk.ungesichert";
const listeners = new Set<() => void>();

function merken(seit: number | null) {
  try {
    if (seit === null) localStorage.removeItem(UNGESICHERT);
    else if (!localStorage.getItem(UNGESICHERT)) localStorage.setItem(UNGESICHERT, String(seit));
  } catch {
    /* dann gibt es keine Erinnerung */
  }
  listeners.forEach((l) => l());
}

let dauerhaftAngefragt = false;
async function aendern<T>(arbeit: (t: Speicher) => Promise<T>): Promise<T> {
  const ergebnis = await vorgang("readwrite", arbeit);
  merken(Date.now());
  // Bittet den Browser, die Daten bei knappem Speicher nicht von selbst zu löschen.
  if (!dauerhaftAngefragt) {
    dauerhaftAngefragt = true;
    navigator.storage?.persist?.().catch(() => {});
  }
  return ergebnis;
}

const ICH = { email: "lokal" };
const select = <T>(tabelle: string, abfrage = "select=*"): Promise<T[]> =>
  vorgang("readonly", async (t) =>
    tabelle === "einstellungen"
      ? await fertig(t("einstellungen").getAll() as IDBRequest<T[]>)
      : await lesen<T>(t, bekannt(tabelle), abfrage),
  );

export const daten: Datenquelle = {
  lokal: {
    ungesichertSeit: () => {
      try {
        return Number(localStorage.getItem(UNGESICHERT)) || null;
      } catch {
        return null;
      }
    },
    gesichert: () => merken(null),
  },
  getSession: () => ICH,
  subscribe: (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  signIn: async () => {},
  signOut: () => {},
  istZugelassen: async () => true,

  select,
  selectAlle: select,

  insert: <T>(tabelle: string, zeile: unknown) =>
    aendern(async (t) => {
      const name = bekannt(tabelle);
      const neu = vollstaendig(name, zeile as Record<string, unknown>);
      if (await fertig(t(name).get(neu.id))) throw new Error("duplicate key");
      await schreiben(t, name, [neu]);
      return [neu] as T[];
    }),

  update: <T>(tabelle: string, filter: string, werte: unknown) =>
    aendern(async (t) => {
      const name = bekannt(tabelle);
      const fest = FEST.find((s) => s in (werte as object));
      if (fest) throw new Error(`Nicht änderbar: ${fest}`);
      if (!filter) throw new Error("Unvollständige Änderung.");
      const neue = (await lesen<Zeile>(t, name, filter)).map((z) => ({ ...z, ...(werte as object) }));
      await schreiben(t, name, neue);
      if ("foto_pfad" in (werte as object)) await fotosAufraeumen(t);
      return neue as T[];
    }),

  remove: (tabelle, filter) =>
    aendern(async (t) => {
      const name = bekannt(tabelle);
      if (!filter) throw new Error("Unvollständige Löschung.");
      const weg = await lesen<Zeile>(t, name, filter);
      const ids = new Set<unknown>(weg.map((z) => z.id));
      const geraete = name === "pruefungen" ? [] : await alle(t, "betriebsmittel");
      if (name === "kunden") {
        if (geraete.some((g) => ids.has(g.kunde_id))) throw new Error("foreign key");
        for (const o of await alle(t, "containers")) if (ids.has(o.kunde_id)) t("containers").delete(o.id);
      }
      if (name === "containers")
        for (const g of geraete)
          if (ids.has(g.container_id)) t("betriebsmittel").put({ ...g, container_id: null });
      if (name === "betriebsmittel")
        for (const p of await alle(t, "pruefungen"))
          if (ids.has(p.betriebsmittel_id)) t("pruefungen").delete(p.id);
      weg.forEach((z) => t(name).delete(z.id));
      if (name === "betriebsmittel") await fotosAufraeumen(t);
      return weg;
    }),

  einstellungenSpeichern: (zeile) =>
    aendern(async (t) => {
      t("einstellungen").put(zeile, "ich");
      return [zeile];
    }),

  uploadFoto: async (pfad, datei) => {
    const foto: Foto = { typ: datei.type || "image/jpeg", bytes: await datei.arrayBuffer() };
    await aendern(async (t) => void t("fotos").put(foto, pfad));
    adresseFreigeben(pfad);
  },

  fotoUrl: async (pfad) => {
    const da = fotoAdressen.get(pfad);
    if (da) return da;
    const foto = await vorgang("readonly", (t) => fertig(t("fotos").get(pfad) as IDBRequest<Foto | undefined>));
    if (!foto) throw new Error("Foto nicht gefunden.");
    const url = URL.createObjectURL(new Blob([foto.bytes], { type: foto.typ }));
    fotoAdressen.set(pfad, url);
    return url;
  },

  wiederherstellen: async (tabellen) => {
    const anzahl = await aendern(async (t) => {
      const neu = Object.fromEntries(
        TABELLEN.map((name) => [
          name,
          (tabellen[name] as Record<string, unknown>[]).map((z) => {
            if (!z || typeof z.id !== "string") throw new Error(`Die Sicherung ist beschädigt (${name}).`);
            return vollstaendig(name, z);
          }),
        ]),
      ) as Record<Tabelle, Zeile[]>;
      const kunden = new Set(neu.kunden.map((k) => k.id));
      const orte = new Map(neu.containers.map((o) => [o.id, o.kunde_id]));
      const geraete = new Set(neu.betriebsmittel.map((g) => g.id));
      for (const name of TABELLEN) {
        if (new Set(neu[name].map((z) => z.id)).size !== neu[name].length)
          throw new Error(`Die Sicherung ist beschädigt (${name}).`);
        pruefen(name, neu[name], neu[name], kunden, orte, geraete);
      }
      const fotos = new Set(await fertig(t("fotos").getAllKeys()));
      if (neu.betriebsmittel.some((g) => g.foto_pfad && !fotos.has(g.foto_pfad as string)))
        throw new Error("In der Sicherung fehlen Fotos.");
      for (const name of TABELLEN) {
        t(name).clear();
        neu[name].forEach((z) => t(name).put(z));
      }
      await fotosAufraeumen(t);
      const [eigene] = tabellen.einstellungen ?? [];
      if (eigene) t("einstellungen").put(eigene, "ich");
      return Object.fromEntries(TABELLEN.map((name) => [name, neu[name].length]));
    });
    // Der neue Stand liegt als Datei vor.
    merken(null);
    return anzahl;
  },
};
