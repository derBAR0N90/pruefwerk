import { useMatch, useNavigate } from "react-router-dom";
import styles from "./AuthGate.module.css";
import { Select } from "./Select";
import { useKunden } from "../helpers/useKunden";

/** Kundenwechsel im Kopf; bleibt auf demselben Reiter (Geräte, Orte, Protokolle). */
export const KundenWahl = ({ kundeId }: { kundeId: string }) => {
  const kunden = useKunden();
  const navigate = useNavigate();
  const reiter = useMatch("/kunde/:kundeId/:reiter")?.params.reiter;
  return (
    <Select
      aria-label="Kunde wechseln"
      className={styles.kundenWahl}
      value={kundeId}
      onValueChange={(id) => navigate(`/kunde/${id}${reiter ? `/${reiter}` : ""}`)}
    >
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
