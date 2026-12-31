import { useState, useSyncExternalStore } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import styles from "./SicherungHinweis.module.css";
import { Button } from "./Button";
import { daten } from "../helpers/daten";
import { sicherungHerunterladen } from "../helpers/sicherung";
import { toast } from "../helpers/toast";

const TAG = 24 * 60 * 60 * 1000;
const NACH_TAGEN = 7;

/** Erinnert ans Sichern, wenn Änderungen seit einer Woche nur auf diesem Gerät liegen. */
export const SicherungHinweis = () => {
  const seit = useSyncExternalStore(daten.subscribe, () => daten.lokal?.ungesichertSeit() ?? null);
  const [spaeter, setSpaeter] = useState(false);
  const sichern = useMutation({
    mutationFn: sicherungHerunterladen,
    onSuccess: (s) => s && toast.success("Sicherung erstellt"),
    onError: (e) => toast.error(e.message),
  });
  const tage = seit === null ? 0 : Math.floor((Date.now() - seit) / TAG);
  if (spaeter || tage < NACH_TAGEN) return null;
  return (
    <div className={styles.hinweis} role="status">
      <p>
        <strong>Seit {tage} Tagen nicht gesichert.</strong> Deine Daten liegen nur auf diesem Gerät. Geht es
        verloren, sind sie ohne Sicherung weg.
      </p>
      <div className={styles.knoepfe}>
        <Button variant="outline" onClick={() => setSpaeter(true)}>
          Später
        </Button>
        <Button disabled={sichern.isPending} onClick={() => sichern.mutate()}>
          <Download size={18} /> {sichern.isPending ? "Wird erstellt …" : "Jetzt sichern"}
        </Button>
      </div>
    </div>
  );
};
