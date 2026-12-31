import { Link } from "react-router-dom";
import { Gauge, UserRound } from "lucide-react";
import styles from "./Visitenkarte.module.css";
import { FreiesBild } from "./FreiesBild";
import { Skeleton } from "./Skeleton";
import { heuteIso } from "../helpers/heuteIso";
import { useEinstellungen } from "../helpers/useEinstellungen";

const datum = (iso: string) => iso.split("-").reverse().join(".");

/** Prüfer und Prüfgerät aus den Einstellungen, oben im Menü. Antippen öffnet die Einstellungen. */
export const Visitenkarte = () => {
  // Nicht bei jedem Aufklappen neu laden: Ein Fehler dabei würde eine offene Prüfung verdrängen.
  const { data: e, isError } = useEinstellungen({ immerFrisch: false });
  if (!e) return isError ? null : <Skeleton className={styles.laden} />;
  const abgelaufen = !!e.kalibriertBis && e.kalibriertBis < heuteIso();

  return (
    <Link to="/einstellungen" className={styles.karte} title="In den Einstellungen ändern">
      {(e.firma.firmenlogo || e.firma.firma) && (
        <span className={styles.firma}>
          {e.firma.firmenlogo && <FreiesBild src={e.firma.firmenlogo} alt="" className={styles.logo} />}
          {e.firma.firma && <span className={styles.name}>{e.firma.firma}</span>}
        </span>
      )}
      <span className={styles.zeile}>
        <span className={styles.symbol}>
          <UserRound size={20} />
        </span>
        <span className={styles.text}>
          <span className={styles.art}>Prüfer</span>
          <span className={styles.name}>{e.pruefer || "Noch nicht eingetragen"}</span>
        </span>
      </span>
      <span className={styles.zeile}>
        <span className={`${styles.symbol} ${e.pruefgeraetBild ? styles.mitBild : ""}`}>
          {e.pruefgeraetBild ? <FreiesBild src={e.pruefgeraetBild} alt="" /> : <Gauge size={20} />}
        </span>
        <span className={styles.text}>
          <span className={styles.art}>Prüfgerät</span>
          <span className={styles.geraet}>{e.pruefgeraet || "Noch nicht eingetragen"}</span>
          {e.pruefgeraetNr && <span className={styles.klein}>Nr. {e.pruefgeraetNr}</span>}
          {e.kalibriertBis && (
            <span className={`${styles.klein} ${abgelaufen ? styles.abgelaufen : ""}`}>
              {abgelaufen ? "Kalibrierung abgelaufen am" : "Kalibriert bis"} {datum(e.kalibriertBis)}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
};
