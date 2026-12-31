import { useSyncExternalStore } from "react";
import { beiDarstellung, leisteFaerben } from "./huelle";

export type Thema = "auto" | "hell" | "dunkel";

/** Auch in index.html verwendet, damit die Seite nicht erst hell aufblitzt. */
const KEY = "pruefwerk.thema";
const KOPFFARBE = { hell: "#0c3640", dunkel: "#0a1114" };

export const alsThema = (wert: unknown): Thema =>
  wert === "hell" || wert === "dunkel" ? wert : "auto";

export const istDunkel = (thema: Thema, geraetDunkel: boolean) =>
  thema === "auto" ? geraetDunkel : thema === "dunkel";

let thema: Thema = "auto";
const zuhoerer = new Set<() => void>();
let gemeldet: boolean | null = null;
const geraet = () => window.matchMedia("(prefers-color-scheme: dark)");

function lesen(): Thema {
  try {
    return alsThema(localStorage.getItem(KEY));
  } catch {
    return thema;
  }
}

function anwenden() {
  const name = istDunkel(thema, gemeldet ?? geraet().matches) ? "dunkel" : "hell";
  document.documentElement.dataset.thema = name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", KOPFFARBE[name]);
  leisteFaerben(KOPFFARBE[name]);
  zuhoerer.forEach((f) => f());
}

/** Einmal beim Start: gespeicherte Wahl anwenden und auf Änderungen am Gerät achten. */
export function themaStarten() {
  thema = lesen();
  anwenden();
  geraet().addEventListener("change", anwenden);
  beiDarstellung((dunkel) => {
    gemeldet = dunkel;
    anwenden();
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY && e.key !== null) return;
    thema = lesen();
    anwenden();
  });
}

export function themaSetzen(neu: Thema) {
  thema = neu;
  try {
    localStorage.setItem(KEY, neu);
  } catch {
    /* gilt dann nur bis zum Neuladen */
  }
  anwenden();
}

const abonnieren = (f: () => void) => {
  zuhoerer.add(f);
  return () => void zuhoerer.delete(f);
};

export const useThema = () => useSyncExternalStore(abonnieren, () => thema);
export const useIstDunkel = () =>
  useSyncExternalStore(abonnieren, () => document.documentElement.dataset.thema === "dunkel");
