import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const KEY = "pruefwerk.menue";
export const istSchmal = () => window.matchMedia("(max-width: 900px)").matches;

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
  const { pathname } = useLocation();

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
  }, [pathname]);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && istSchmal()) setOffen(false);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  return { offen, umschalten, schliessen };
};
