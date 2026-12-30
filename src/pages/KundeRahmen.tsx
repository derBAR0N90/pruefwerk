import { Fragment } from "react";
import { Link, Outlet, useOutletContext, useParams } from "react-router-dom";
import { Skeleton } from "../components/Skeleton";
import { useKunden } from "../helpers/useKunden";
import type { Kunde } from "../helpers/dbTypes";

type Auswahl = {
  /** Der gewählte Kunde, null = alle */
  kunde: Kunde | null;
  /** Kunden, deren Einträge zu sehen sind: der gewählte oder alle nicht archivierten */
  kunden: Kunde[];
};

/** Nur auf Seiten unter KundeRahmen (Geräte, Orte, Protokolle). */
export const useAuswahl = () => useOutletContext<Auswahl>();

export const KundeRahmen = () => {
  const { kundeId } = useParams();
  const kunden = useKunden();
  if (kunden.isLoading) return <Skeleton style={{ height: "12rem" }} />;
  const kunde = kunden.data?.find((k) => k.id === kundeId) ?? null;
  if (!kunden.data || (kundeId && !kunde))
    return (
      <p>
        {kunden.isError
          ? `Die Kunden konnten nicht geladen werden: ${kunden.error.message}`
          : "Diesen Kunden gibt es nicht (mehr)."}{" "}
        <Link to="/">Zur Kundenliste</Link>
      </p>
    );
  const auswahl: Auswahl = {
    kunde,
    kunden: kunde ? [kunde] : kunden.data.filter((k) => !k.archiviert),
  };
  // key: beim Kundenwechsel beginnen Filter, Auswahl und Protokollkopf von vorn
  return (
    <Fragment key={kunde?.id ?? "alle"}>
      <Outlet context={auswahl} />
    </Fragment>
  );
};
