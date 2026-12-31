import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const KEY = "pruefwerk.menue";
const SCHMAL = "(max-width: 900px)";
export const istSchmal = () => window.matchMedia(SCHMAL).matches;

function anfangs(): boolean {
  if (istSchmal()) return false;
  try {
    return localStorage.getItem(KEY) !== "zu";
  } catch {
    return true;
  }
}

/** Seitenmenü: am Rechner merkt es sich auf/zu, am Handy schließt es nach jeder Auswahl. */
export const useMenue = () => {
  const [offen, setOffen] = useState(anfangs);
  // key ändert sich bei jedem Antippen, auch wenn die Seite dieselbe bleibt
  const { key } = useLocation();

  const schliessen = () => setOffen(false);
  const umschalten = () => {
    setOffen(!offen);
    if (istSchmal()) return;
    try {
      localStorage.setItem(KEY, offen ? "zu" : "auf");
    } catch {
      /* gilt dann nur bis zum Neuladen */
    }
  };

  useEffect(() => {
    if (istSchmal()) setOffen(false);
  }, [key]);

  // Wird das Fenster schmal (Handy gedreht, Fenster verkleinert), verdeckt ein offenes Menü die Seite.
  useEffect(() => {
    const breite = window.matchMedia(SCHMAL);
    const schmaler = () => breite.matches && setOffen(false);
    breite.addEventListener("change", schmaler);
    return () => breite.removeEventListener("change", schmaler);
  }, []);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && istSchmal()) setOffen(false);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  return { offen, umschalten, schliessen };
};
