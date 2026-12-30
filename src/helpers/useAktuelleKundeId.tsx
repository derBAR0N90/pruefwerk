import { useLocation, useMatch } from "react-router-dom";
import { useGeraet } from "./useGeraet";

/**
 * Kunde aus der Adresse – auf Geräte- und Prüfungsseiten der Kunde des Geräts,
 * in den Einstellungen der Kunde, von dem aus sie geöffnet wurden.
 */
export const useAktuelleKundeId = (): string | undefined => {
  const kunde = useMatch("/kunde/:kundeId/*");
  const geraet = useMatch("/geraet/:geraetId");
  const pruefung = useMatch("/pruefung/:geraetId");
  const mitgegeben = (useLocation().state as { kundeId?: string } | null)?.kundeId;
  const g = useGeraet(geraet?.params.geraetId ?? pruefung?.params.geraetId);
  return kunde?.params.kundeId ?? g.data?.kunde_id ?? mitgegeben;
};
