import { useQuery } from "@tanstack/react-query";
import { daten } from "./daten";
import { Grenzwerte, grenzwerteAus } from "./grenzwerte";
import { useSession } from "./useSession";

/** Firma des Prüfers: Visitenkarte im Menü und Briefkopf auf dem Protokoll */
export type Firma = {
  firma: string;
  /** Kleines Bild (Data-URL), null = keines */
  firmenlogo: string | null;
  anschrift: string;
  telefon: string;
  email: string;
  web: string;
};

export type Einstellungen = {
  pruefer: string;
  firma: Firma;
  /** Kleines Bild (Data-URL), null = keines */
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
  firma_anschrift: string | null;
  firma_telefon: string | null;
  firma_email: string | null;
  firma_web: string | null;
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
        firma: {
          firma: z?.firma ?? "",
          firmenlogo: z?.firmenlogo ?? null,
          anschrift: z?.firma_anschrift ?? "",
          telefon: z?.firma_telefon ?? "",
          email: z?.firma_email ?? "",
          web: z?.firma_web ?? "",
        },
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
    firma: e.firma.firma.trim() || null,
    firmenlogo: e.firma.firmenlogo,
    firma_anschrift: e.firma.anschrift.trim() || null,
    firma_telefon: e.firma.telefon.trim() || null,
    firma_email: e.firma.email.trim() || null,
    firma_web: e.firma.web.trim() || null,
    pruefgeraet_bild: e.pruefgeraetBild,
    pruefgeraet_nr: e.pruefgeraetNr || null,
    kalibriert_bis: e.kalibriertBis || null,
    pruefspannung: e.pruefspannung,
    grenzwerte: e.grenzwerte,
    geaendert: new Date().toISOString(),
  });
