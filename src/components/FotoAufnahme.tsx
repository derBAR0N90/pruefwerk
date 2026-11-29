import { useRef } from "react";
import { Plus } from "lucide-react";
import styles from "./FotoAufnahme.module.css";
import { bildKomprimieren } from "../helpers/bildKomprimieren";
import { toast } from "../helpers/toast";

type Props = {
  onFoto: (foto: Blob) => void;
  beschriftung?: string;
  disabled?: boolean;
};

// Das "+": öffnet auf dem Tablet direkt die Kamera (capture="environment").
export const FotoAufnahme = ({
  onFoto,
  beschriftung = "Foto aufnehmen",
  disabled,
}: Props) => {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        className={styles.plus}
        disabled={disabled}
        onClick={() => ref.current?.click()}
        aria-label={beschriftung}
      >
        <Plus size={28} strokeWidth={2.25} />
        <span>{beschriftung}</span>
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        className={styles.versteckt}
        onChange={async (e) => {
          const datei = e.target.files?.[0];
          e.target.value = "";
          if (!datei) return;
          try {
            onFoto(await bildKomprimieren(datei));
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Foto konnte nicht gelesen werden.",
            );
          }
        }}
      />
    </>
  );
};
