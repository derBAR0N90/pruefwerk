import { useLocation, useNavigate } from "react-router-dom";
import styles from "./AuthGate.module.css";
import { Select } from "./Select";
import { pfad } from "../helpers/pfad";
import { useKunden } from "../helpers/useKunden";

const ALLE = "alle";

/** Kundenwechsel im Menü; bleibt auf demselben Reiter (Geräte, Orte, Protokolle). */
export const KundenWahl = ({ kundeId }: { kundeId: string | undefined }) => {
  const kunden = useKunden();
  const navigate = useNavigate();
  const reiter = useLocation().pathname.match(/\/(orte|protokoll)$/)?.[1] as "orte" | "protokoll" | undefined;
  return (
    <Select
      aria-label="Kunde wechseln"
      className={styles.kundenWahl}
      value={kundeId ?? ALLE}
      onValueChange={(id) => navigate(pfad(reiter ?? "geraete", id === ALLE ? null : id))}
    >
      <option value={ALLE}>Alle Kunden</option>
      {kunden.data
        ?.filter((k) => !k.archiviert || k.id === kundeId)
        .map((k) => (
          <option key={k.id} value={k.id}>
            {k.name}
          </option>
        ))}
    </Select>
  );
};
