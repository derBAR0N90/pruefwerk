import { Select } from "./Select";
import { useOrte } from "../helpers/useOrte";
import type { Kunde } from "../helpers/dbTypes";

type Props = {
  kunde: Kunde | null;
  kunden: Kunde[];
  className?: string;
  value: string;
  onValueChange: (id: string) => void;
};

/** „Alle Orte“ oder ein bestimmter; ohne gewählten Kunden nach Kunden gegliedert. */
export const OrtFilter = ({ kunde, kunden, ...select }: Props) => {
  const orte = useOrte(kunde?.id ?? null);
  const optionen = (kundeId: string) =>
    orte.data
      ?.filter((o) => o.kunde_id === kundeId)
      .map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ));
  return (
    <Select aria-label="Ort" {...select}>
      <option value="alle">Alle Orte</option>
      {kunde
        ? optionen(kunde.id)
        : kunden.map((k) => (
            <optgroup key={k.id} label={k.name}>
              {optionen(k.id)}
            </optgroup>
          ))}
    </Select>
  );
};
