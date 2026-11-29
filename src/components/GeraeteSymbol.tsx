import type { ComponentType } from "react";
import {
  BatteryCharging,
  Cable,
  Cog,
  Disc3,
  Drill,
  Flame,
  Lightbulb,
  Plug,
  Refrigerator,
  Droplets,
  Gauge,
  Wind,
  Zap,
} from "lucide-react";
import styles from "./GeraeteSymbol.module.css";
import { useFotoUrl } from "../helpers/useFotoUrl";

type Gruppe = {
  name: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  farbe: "blau" | "gelb" | "gruen" | "rot" | "grau";
  muster: RegExp;
};

// Reihenfolge zählt: der erste Treffer gewinnt.
const GRUPPEN: Gruppe[] = [
  { name: "Ladegerät", Icon: BatteryCharging, farbe: "gruen", muster: /ladeger|akku/i },
  { name: "Staubsauger", Icon: Wind, farbe: "grau", muster: /staubsauger|sauger/i },
  { name: "Leuchte", Icon: Lightbulb, farbe: "gelb", muster: /led|strahler|fluter|lampe|leuchte/i },
  { name: "Heizgerät", Icon: Flame, farbe: "rot", muster: /heiz|wandheizer|heizl/i },
  { name: "Kühlgerät", Icon: Refrigerator, farbe: "blau", muster: /k[üu]hl/i },
  { name: "Pumpe", Icon: Droplets, farbe: "blau", muster: /pumpe/i },
  { name: "Kompressor", Icon: Gauge, farbe: "grau", muster: /kompressor|k[äa]ser|elmag/i },
  { name: "Bohrmaschine", Icon: Drill, farbe: "blau", muster: /bohr|schrauber|bohrhammer|hilti/i },
  {
    name: "Elektrowerkzeug",
    Icon: Cog,
    farbe: "gelb",
    muster: /schleif|flex|säge|saege|kapp|kreis|hobel|fräse|fraese|sch[äa]rfer|stihl|metabo|makita|festool|protool/i,
  },
  { name: "Verteiler", Icon: Plug, farbe: "gruen", muster: /verteiler|steckdose|tischverteiler/i },
  { name: "Kabeltrommel", Icon: Disc3, farbe: "gelb", muster: /^kt\b|trommel/i },
  { name: "Handkabel", Icon: Cable, farbe: "grau", muster: /^hk\b|kabel|cee|verl[äa]nger/i },
];

export function gruppeFuer(geraeteart: string | null | undefined): Gruppe {
  const text = geraeteart ?? "";
  return (
    GRUPPEN.find((g) => g.muster.test(text)) ?? {
      name: "Betriebsmittel",
      Icon: Zap,
      farbe: "grau",
      muster: /./,
    }
  );
}

/** Kleines Bild in der Liste: eigenes Foto, sonst das Symbol der Geräteart. */
export function GeraeteBild({
  geraeteart,
  hersteller,
  fotoPfad,
}: {
  geraeteart: string | null | undefined;
  hersteller?: string | null;
  fotoPfad: string | null | undefined;
}) {
  const foto = useFotoUrl(fotoPfad);
  if (fotoPfad && foto.data)
    return (
      <img
        src={foto.data}
        alt={`Foto von ${geraeteart ?? "Gerät"}`}
        className={styles.vorschau}
        loading="lazy"
      />
    );
  if (fotoPfad && foto.isLoading) return <div className={`${styles.kachel} ${styles.grau}`} />;
  return <GeraeteSymbol geraeteart={geraeteart} hersteller={hersteller} />;
}

export function GeraeteSymbol({
  geraeteart,
  hersteller,
  groesse = "klein",
}: {
  geraeteart: string | null | undefined;
  hersteller?: string | null;
  groesse?: "klein" | "gross";
}) {
  const { Icon, farbe, name } = gruppeFuer(`${geraeteart ?? ""} ${hersteller ?? ""}`);
  const px = groesse === "gross" ? 72 : 22;
  return (
    <div
      className={`${styles.kachel} ${styles[farbe]} ${groesse === "gross" ? styles.gross : ""}`}
      role="img"
      aria-label={`Symbolbild ${name}`}
      title={`Symbolbild: ${name}`}
    >
      <Icon size={px} strokeWidth={1.6} />
      {groesse === "gross" && <span className={styles.beschriftung}>Symbolbild · {name}</span>}
    </div>
  );
}
