import { useEffect } from "react";
import { useLocation, useMatch } from "react-router-dom";

const KEY = "pruefwerk.kunde";

function gemerkt(): string | undefined {
  try {
    return sessionStorage.getItem(KEY) || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Der gewählte Kunde; undefined = alle Kunden. Er steht in der Adresse. Geräte-, Prüfungs-,
 * Einstellungs- und Hilfeseite ändern die Auswahl nicht, dort gilt die zuletzt gemerkte weiter.
 */
export const useAktuelleKundeId = (): string | undefined => {
  const { pathname } = useLocation();
  const inAdresse = useMatch("/kunde/:kundeId/*")?.params.kundeId;
  const neutral = /^\/(geraet|pruefung|einstellungen|hilfe)(\/|$)/.test(pathname);
  const kundeId = neutral ? gemerkt() : inAdresse;

  useEffect(() => {
    if (neutral) return;
    try {
      sessionStorage.setItem(KEY, inAdresse ?? "");
    } catch {
      /* dann gilt auf diesen Seiten „alle Kunden“ */
    }
  }, [neutral, inAdresse]);

  return kundeId;
};
