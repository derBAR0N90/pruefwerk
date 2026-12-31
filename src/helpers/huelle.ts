import { App } from "@capacitor/app";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { istSchmal } from "./useMenue";

/** Läuft PrüfWerk als installierte App (Ordner android/) statt im Browser? */
export const istApp = Capacitor.isNativePlatform();

// Gegenstück: android/app/src/main/java/de/pruefwerk/app/HuellePlugin.java
const huelle = registerPlugin<{
  drucken(o: { titel: string }): Promise<void>;
  leiste(o: { farbe: string }): Promise<void>;
  dateiAnlegen(o: { name: string; typ: string }): Promise<{ angelegt: boolean }>;
  dateiSchreiben(o: { base64: string }): Promise<void>;
  dateiFertig(): Promise<void>;
  addListener(ereignis: "darstellung", f: (e: { dunkel: boolean }) => void): Promise<PluginListenerHandle>;
}>("Huelle");

export const alsBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

export async function drucken(): Promise<void> {
  if (!istApp) return window.print();
  await huelle.drucken({ titel: document.title.replace(" – PrüfWerk", "").trim() });
}

export function leisteFaerben(farbe: string) {
  if (istApp) huelle.leiste({ farbe }).catch(() => {});
}

/** Meldet in der App, wenn das Handy zwischen hell und dunkel wechselt. */
export function beiDarstellung(f: (dunkel: boolean) => void) {
  if (istApp) huelle.addListener("darstellung", (e) => f(e.dunkel)).catch(() => {});
}

const STUECK = 768 * 1024;

/** Legt eine Datei ab: im Browser als Download, in der App an einem gewählten Ort. false = abgebrochen. */
export async function dateiSpeichern(inhalt: Blob, name: string): Promise<boolean> {
  if (istApp) {
    if (!(await huelle.dateiAnlegen({ name, typ: inhalt.type })).angelegt) return false;
    for (let i = 0; i < inhalt.size; i += STUECK)
      await huelle.dateiSchreiben({ base64: await alsBase64(inhalt.slice(i, i + STUECK)) });
    await huelle.dateiFertig();
    return true;
  }
  const url = URL.createObjectURL(inhalt);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

let eigenesZurueck: (() => void) | null = null;

/** Für Ansichten ohne eigene Adresse: Die Zurück-Taste ruft f auf, statt die Seite zu verlassen. */
export const zurueckBelegen = (f: () => void) => {
  eigenesZurueck = f;
  return () => {
    if (eigenesZurueck === f) eigenesZurueck = null;
  };
};

/** Zurück-Taste: erst Fenster, dann Menü, dann Seite; auf der Startseite geht die App in den Hintergrund. */
export function zurueck(kannZurueck: boolean, verlassen: () => void) {
  if (document.querySelector('[role="dialog"]') || (istSchmal() && document.getElementById("seitenmenue")))
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  else if (eigenesZurueck) eigenesZurueck();
  else if (["", "#", "#/"].includes(window.location.hash)) verlassen();
  else if (kannZurueck) window.history.back();
  else window.location.hash = "#/";
}

export function huelleStarten() {
  if (istApp) App.addListener("backButton", ({ canGoBack }) => zurueck(canGoBack, () => App.minimizeApp()));
}
