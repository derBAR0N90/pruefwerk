import type { ComponentType } from "react";
import {
  BatteryCharging,
  BatteryFull,
  Cable,
  Cog,
  CookingPot,
  Copy,
  CreditCard,
  Disc3,
  Drill,
  Flame,
  HeartPulse,
  Lightbulb,
  Microwave,
  Monitor,
  Network,
  Orbit,
  Phone,
  PcCase,
  Plug,
  Printer,
  Refrigerator,
  Droplets,
  Gauge,
  ScanLine,
  Shredder,
  Sparkles,
  Wind,
  Zap,
} from "lucide-react";
import styles from "./GeraeteSymbol.module.css";
import { istFreigestellt } from "../helpers/bildKomprimieren";
import { istHellesBild, platzhalterBild } from "../helpers/platzhalterBild";
import { useFotoUrl } from "../helpers/useFotoUrl";

type Gruppe = {
  name: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  muster: RegExp;
};

// Reihenfolge zählt: der erste Treffer gewinnt.
const GRUPPEN: Gruppe[] = [
  { name: "Zentrifuge", Icon: Orbit, muster: /zentrifuge/i },
  { name: "EKG", Icon: HeartPulse, muster: /(^|\s)ekg/i },
  { name: "Kartenlesegerät", Icon: CreditCard, muster: /kartenles/i },
  { name: "Wasserkocher", Icon: CookingPot, muster: /wasserkocher/i },
  { name: "Mikrowelle", Icon: Microwave, muster: /mikrowelle/i },
  { name: "Kopierer", Icon: Copy, muster: /kopierer|kopierger/i },
  { name: "Scanner", Icon: ScanLine, muster: /(^|\s)(dokumenten)?scanner/i },
  { name: "Aktenvernichter", Icon: Shredder, muster: /schredder|shredder|aktenvernichter/i },
  { name: "Netzwerk-Switch", Icon: Network, muster: /(^|\s)(netzwerk[- ]?)?switch(\s|$)/i },
  { name: "Sterilisator", Icon: Sparkles, muster: /sterilisator/i },
  { name: "Drucker", Icon: Printer, muster: /drucker|printer/i },
  { name: "Telefon", Icon: Phone, muster: /telefon/i },
  { name: "USV", Icon: BatteryFull, muster: /(^|\s)usv(\s|$)/i },
  { name: "Bildschirm", Icon: Monitor, muster: /(^|\s)(pc[- ]?)?(monitor|bildschirm)/i },
  { name: "Computer", Icon: PcCase, muster: /(^|\s)pc(\s|$)|computer/i },
  { name: "Ladegerät", Icon: BatteryCharging, muster: /ladeger|akku/i },
  { name: "Staubsauger", Icon: Wind, muster: /staubsauger|sauger/i },
  { name: "Leuchte", Icon: Lightbulb, muster: /led|strahler|fluter|lampe|leuchte/i },
  { name: "Heizgerät", Icon: Flame, muster: /heiz|wandheizer|heizl/i },
  { name: "Kühlgerät", Icon: Refrigerator, muster: /k[üu]hl/i },
  { name: "Pumpe", Icon: Droplets, muster: /pumpe/i },
  { name: "Kompressor", Icon: Gauge, muster: /kompressor|k[äa]ser|elmag/i },
  { name: "Winkelschleifer", Icon: Cog, muster: /winkelschl|(^|\s)gws/i },
  { name: "Bohrmaschine", Icon: Drill, muster: /bohr|schrauber|bohrhammer|hilti/i },
  {
    name: "Elektrowerkzeug",
    Icon: Cog,
   
    muster: /schleif|flex|säge|saege|kapp|kreis|hobel|fräse|fraese|sch[äa]rfer|stihl|metabo|makita|festool|protool/i,
  },
  { name: "Verteiler", Icon: Plug, muster: /verteiler|steckdose|tischverteiler/i },
  { name: "Kabeltrommel", Icon: Disc3, muster: /^kt\b|trommel/i },
  { name: "Handkabel", Icon: Cable, muster: /^hk\b|kabel|cee|verl[äa]nger/i },
];

export function gruppeFuer(geraeteart: string | null | undefined): Gruppe {
  const text = geraeteart ?? "";
  return (
    GRUPPEN.find((g) => g.muster.test(text)) ?? {
      name: "Betriebsmittel",
      Icon: Zap,
     
      muster: /./,
    }
  );
}

/** Kleines Bild in der Liste: eigenes Foto, sonst das Symbol der Geräteart. */
export function GeraeteBild({
  geraeteart,
  hersteller,
  bemerkungen,
  fotoPfad,
}: {
  geraeteart: string | null | undefined;
  hersteller?: string | null;
  bemerkungen?: string | null;
  fotoPfad: string | null | undefined;
}) {
  const foto = useFotoUrl(fotoPfad);
  if (fotoPfad && foto.data)
    return (
      <img
        src={foto.data}
        alt={`Foto von ${geraeteart ?? "Gerät"}`}
        className={`${styles.vorschau} ${istFreigestellt(fotoPfad) ? styles.frei : ""}`}
        loading="lazy"
      />
    );
  if (fotoPfad && foto.isLoading) return <div className={styles.kachel} />;
  return <GeraeteSymbol geraeteart={geraeteart} hersteller={hersteller} bemerkungen={bemerkungen} />;
}

export function GeraeteSymbol({
  geraeteart,
  hersteller,
  bemerkungen,
  groesse = "klein",
}: {
  geraeteart: string | null | undefined;
  hersteller?: string | null;
  bemerkungen?: string | null;
  groesse?: "klein" | "gross";
}) {
  const { Icon, name } = gruppeFuer(`${geraeteart ?? ""} ${hersteller ?? ""}`);
  const bild = platzhalterBild(name, geraeteart ?? "", hersteller ?? "", bemerkungen ?? "");
  const px = groesse === "gross" ? 72 : 22;
  return (
    <div
      className={`${styles.kachel} ${groesse === "gross" ? styles.gross : ""} ${bild ? styles.mitBild : ""}`}
      role="img"
      aria-label={name}
    >
      {bild ? (
        <img src={bild} alt="" className={`${styles.bild} ${istHellesBild(bild) ? "" : styles.dunklesBild}`} />
      ) : (
        <Icon size={px} strokeWidth={1.6} />
      )}
    </div>
  );
}
