import { useMatch, useNavigate } from "react-router-dom";
import styles from "./AuthGate.module.css";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { useKunden } from "../helpers/useKunden";

/** Kundenwechsel im Kopf; bleibt auf demselben Reiter (Geräte, Orte, Protokolle). */
export const KundenWahl = ({ kundeId }: { kundeId: string }) => {
  const kunden = useKunden();
  const navigate = useNavigate();
  const reiter = useMatch("/kunde/:kundeId/:reiter")?.params.reiter;
  return (
    <Select
      value={kundeId}
      onValueChange={(id) => navigate(`/kunde/${id}${reiter ? `/${reiter}` : ""}`)}
    >
      <SelectTrigger className={styles.kundenWahl} aria-label="Kunde wechseln">
        <SelectValue placeholder="Kunde" />
      </SelectTrigger>
      <SelectContent>
        {kunden.data
          ?.filter((k) => !k.archiviert || k.id === kundeId)
          .map((k) => (
            <SelectItem key={k.id} value={k.id}>
              {k.name}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );
};
