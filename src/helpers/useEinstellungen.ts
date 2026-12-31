import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import { Grenzwerte, grenzwerteAus } from "./grenzwerte";
import { useSession } from "./useSession";

export type Einstellungen = {
  pruefer: string;
  firma: string;
  /** Kleine Bilder (Data-URL), null = keines */
  firmenlogo: string | null;
  pruefgeraetBild: string | null;
  pruefgeraet: string;
  pruefgeraetNr: string;
  /** JJJJ-MM-TT oder leer */
  kalibriertBis: string;
  pruefspannung: number;
  grenzwerte: Grenzwerte;
};

type Zeile = {
  pruefer: string | null;
  pruefgeraet: string | null;
  pruefgeraet_nr: string | null;
  firma: string | null;
  firmenlogo: string | null;
  pruefgeraet_bild: string | null;
  kalibriert_bis: string | null;
  pruefspannung: number | null;
  grenzwerte: Record<string, unknown> | null;
};

export const STANDARD_SPANNUNG = 525;

/** Früher merkte sich nur der Browser Prüfer und Prüfgerät – bis zum ersten Speichern gilt das weiter. */
function ausDemBrowser() {
  try {
    const kopf = JSON.parse(localStorage.getItem("pruefwerk.protokollkopf") ?? "{}");
    return {
      pruefer: localStorage.getItem("pruefwerk.pruefer") || kopf.pruefer || "",
      pruefgeraet: kopf.pruefgeraet || "",
    };
  } catch {
    return { pruefer: "", pruefgeraet: "" };
  }
}

export const useEinstellungen = ({ immerFrisch = true } = {}) => {
  const email = useSession()?.email;
  return useQuery({
    queryKey: ["einstellungen", email],
    enabled: !!email,
    refetchOnMount: immerFrisch && "always",
    queryFn: async (): Promise<Einstellungen> => {
      // Die Datenbank liefert nur die eigene Zeile.
      const [z] = await daten.select<Zeile>("einstellungen");
      const alt = z ? null : ausDemBrowser();
      return {
        pruefer: alt?.pruefer ?? z?.pruefer ?? "",
        pruefgeraet: alt?.pruefgeraet ?? z?.pruefgeraet ?? "",
        firma: z?.firma ?? "",
        firmenlogo: z?.firmenlogo ?? null,
        pruefgeraetBild: z?.pruefgeraet_bild ?? null,
        pruefgeraetNr: z?.pruefgeraet_nr ?? "",
        kalibriertBis: z?.kalibriert_bis ?? "",
        pruefspannung: z?.pruefspannung ?? STANDARD_SPANNUNG,
        grenzwerte: grenzwerteAus(z?.grenzwerte),
      };
    },
  });
};

export const einstellungenSpeichern = (e: Einstellungen) =>
  daten.einstellungenSpeichern({
    pruefer: e.pruefer || null,
    pruefgeraet: e.pruefgeraet || null,
    firma: e.firma || null,
    firmenlogo: e.firmenlogo,
    pruefgeraet_bild: e.pruefgeraetBild,
    pruefgeraet_nr: e.pruefgeraetNr || null,
    kalibriert_bis: e.kalibriertBis || null,
    pruefspannung: e.pruefspannung,
    grenzwerte: e.grenzwerte,
    geaendert: new Date().toISOString(),
  });
