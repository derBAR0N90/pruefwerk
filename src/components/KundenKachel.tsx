import type { CSSProperties } from "react";
import { kundenFarbe } from "../helpers/kundenFarbe";
import styles from "./KundenKachel.module.css";

type Props = { name: string; logo?: string | null; groesse?: "klein" | "gross" };

/** Glas-Kachel eines Kunden: sein Logo, sonst der Anfangsbuchstabe in Blau-/Grautönen. */
export const KundenKachel = ({ name, logo, groesse = "klein" }: Props) => {
  const farbe = kundenFarbe(name);
  return (
    <span
      className={`${styles.kachel} ${styles[groesse]} ${logo ? styles.mitLogo : ""}`}
      style={farbe.stil as CSSProperties}
      aria-hidden="true"
    >
      {logo ? <img src={logo} alt="" className={styles.bild} /> : farbe.buchstabe}
    </span>
  );
};
