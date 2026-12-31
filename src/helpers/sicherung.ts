import { daten } from "./daten";
import { heuteIso } from "./heuteIso";

/** Alle Tabellen in der Reihenfolge, in der sie aufeinander aufbauen. */
export const TABELLEN = ["kunden", "containers", "betriebsmittel", "pruefungen"] as const;
type Zeile = Record<string, unknown>;

export type Sicherung = {
  format: "pruefwerk-sicherung";
  version: 1;
  erstellt: string;
  tabellen: Record<(typeof TABELLEN)[number] | "einstellungen", Zeile[]>;
  fotos: { pfad: string; typ: string; base64: string }[];
};

export const alsBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

export const ausBase64 = (base64: string, typ: string): Blob =>
  new Blob([Uint8Array.from(atob(base64), (z) => z.charCodeAt(0))], { type: typ });

export const fotoPfade = (geraete: Zeile[]): string[] =>
  geraete.map((g) => g.foto_pfad).filter((p): p is string => typeof p === "string" && p !== "");

export async function sicherungErstellen(): Promise<Sicherung> {
  const zeilen = await Promise.all(
    TABELLEN.map((t) => daten.selectAlle<Zeile>(t, "select=*&order=id.asc")),
  );
  const einstellungen = await daten.select<Zeile>("einstellungen");
  const tabellen = Object.fromEntries(TABELLEN.map((t, i) => [t, zeilen[i]]));
  const fotos: Sicherung["fotos"] = [];
  for (const pfad of fotoPfade(tabellen.betriebsmittel)) {
    const antwort = await fetch(await daten.fotoUrl(pfad));
    if (!antwort.ok) throw new Error("Ein Foto konnte nicht geladen werden. Es wurde nichts gesichert.");
    const blob = await antwort.blob();
    fotos.push({ pfad, typ: blob.type || "image/jpeg", base64: await alsBase64(blob) });
  }
  return {
    format: "pruefwerk-sicherung",
    version: 1,
    erstellt: new Date().toISOString(),
    // Zu wem die Einstellungen gehören, weiß die neue Ablage selbst.
    tabellen: {
      ...(tabellen as Record<(typeof TABELLEN)[number], Zeile[]>),
      einstellungen: einstellungen.map(({ nutzer: _n, geaendert: _g, ...rest }) => rest),
    },
    fotos,
  };
}

export async function sicherungHerunterladen(): Promise<Sicherung> {
  const s = await sicherungErstellen();
  const url = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `pruefwerk-sicherung-${heuteIso()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  daten.lokal?.gesichert();
  return s;
}

/** Liest die Datei und prüft, ob sie vollständig ist. */
export function sicherungLesen(text: string): Sicherung {
  let s: Sicherung;
  try {
    s = JSON.parse(text);
  } catch {
    throw new Error("Das ist keine PrüfWerk-Sicherung oder die Datei ist beschädigt.");
  }
  if (s?.format !== "pruefwerk-sicherung") throw new Error("Das ist keine PrüfWerk-Sicherung.");
  if (s.version !== 1) throw new Error("Diese Sicherung stammt aus einer neueren Version von PrüfWerk.");
  if (!Array.isArray(s.fotos) || !TABELLEN.every((t) => Array.isArray(s.tabellen?.[t])))
    throw new Error("Die Sicherung ist unvollständig.");
  const da = new Set(s.fotos.map((f) => f.pfad));
  if (fotoPfade(s.tabellen.betriebsmittel).some((p) => !da.has(p)))
    throw new Error("Die Sicherung ist unvollständig: Es fehlen Fotos.");
  return s;
}

/** Erst die Fotos, dann in einem Schritt alle Daten: Bricht es vorher ab, bleibt der alte Stand. */
export async function sicherungEinspielen(s: Sicherung): Promise<void> {
  if (!daten.wiederherstellen) throw new Error("Hier kann keine Sicherung eingespielt werden.");
  for (const f of s.fotos) await daten.uploadFoto(f.pfad, ausBase64(f.base64, f.typ));
  const anzahl = await daten.wiederherstellen(s.tabellen);
  if (TABELLEN.some((t) => anzahl[t] !== s.tabellen[t].length))
    throw new Error("Nicht alle Einträge sind angekommen. Bitte noch einmal einspielen.");
}
