import { useMatch } from "react-router-dom";
import { useGeraet } from "./useGeraet";

/** Kunde aus der Adresse – auf Geräte- und Prüfungsseiten der Kunde des Geräts. */
export const useAktuelleKundeId = (): string | undefined => {
  const kunde = useMatch("/kunde/:kundeId/*");
  const geraet = useMatch("/geraet/:geraetId");
  const pruefung = useMatch("/pruefung/:geraetId");
  const g = useGeraet(geraet?.params.geraetId ?? pruefung?.params.geraetId);
  return kunde?.params.kundeId ?? g.data?.kunde_id;
};
