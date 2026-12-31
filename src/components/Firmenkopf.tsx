import styles from "./Pruefprotokoll.module.css";
import type { Firma } from "../helpers/useEinstellungen";

export const hatFirmenkopf = (f: Firma) => Object.values(f).some(Boolean);

/** Briefkopf des Prüfers oben auf dem Protokoll. Feste Höhe, siehe FIRMENKOPF in protokollSeiten.ts. */
export const Firmenkopf = ({ firma: f }: { firma: Firma }) => {
  const zeilen = [
    f.anschrift.split("\n").map((z) => z.trim()).filter(Boolean).join(", "),
    f.telefon && `Tel. ${f.telefon}`,
    f.email,
    f.web,
  ].filter(Boolean);
  return (
    <div className={styles.firmenkopf}>
      {f.firmenlogo && <img src={f.firmenlogo} alt="" />}
      <strong className={f.firma.length > 60 ? styles.langerName : ""}>{f.firma}</strong>
      <div className={styles.firmenkontakt}>
        {zeilen.map((z) => (
          <div key={z}>{z}</div>
        ))}
      </div>
    </div>
  );
};
