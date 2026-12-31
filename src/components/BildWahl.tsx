import { ReactNode, useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import styles from "./BildWahl.module.css";
import { Button } from "./Button";
import { logoKomprimieren } from "../helpers/logoKomprimieren";
import { toast } from "../helpers/toast";

type Props = {
  titel: string;
  /** Wort auf den Knöpfen, z. B. "Logo" */
  art: string;
  bild: string | null;
  onBild: (bild: string | null) => void;
  vorschau: ReactNode;
  /** Weißen Hintergrund entfernen */
  freistellen?: boolean;
};

/** Kleines Bild (Data-URL) wählen, ändern oder entfernen. */
export const BildWahl = ({ titel, art, bild, onBild, vorschau, freistellen }: Props) => {
  const dateiRef = useRef<HTMLInputElement>(null);
  const waehlen = async (datei: File | undefined) => {
    if (!datei) return;
    try {
      onBild(await logoKomprimieren(datei, freistellen));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Das Bild konnte nicht gelesen werden.");
    }
  };

  return (
    <div className={styles.wahl} role="group" aria-label={titel}>
      {vorschau}
      <div className={styles.knoepfe}>
        <span className={styles.titel}>{titel}</span>
        <div className={styles.reihe}>
          <Button type="button" variant="outline" size="sm" onClick={() => dateiRef.current?.click()}>
            <ImagePlus size={16} /> {bild ? `${art} ändern` : `${art} wählen`}
          </Button>
          {bild && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onBild(null)}>
              <X size={16} /> Entfernen
            </Button>
          )}
        </div>
        <input
          ref={dateiRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            waehlen(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
};
