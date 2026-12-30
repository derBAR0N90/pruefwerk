import { Fragment } from "react";
import { Link, Outlet, useOutletContext, useParams } from "react-router-dom";
import { Skeleton } from "../components/Skeleton";
import { useKunden } from "../helpers/useKunden";
import type { Kunde } from "../helpers/dbTypes";

/** Der gerade geöffnete Kunde – nur auf Seiten unter /kunde/:kundeId. */
export const useKunde = () => useOutletContext<Kunde>();

export const KundeRahmen = () => {
  const { kundeId } = useParams();
  const kunden = useKunden();
  if (kunden.isLoading) return <Skeleton style={{ height: "12rem" }} />;
  const kunde = kunden.data?.find((k) => k.id === kundeId);
  if (!kunde)
    return (
      <p>
        {kunden.isError
          ? `Der Kunde konnte nicht geladen werden: ${kunden.error.message}`
          : "Diesen Kunden gibt es nicht (mehr)."}{" "}
        <Link to="/">Zur Kundenliste</Link>
      </p>
    );
  // key: beim Kundenwechsel beginnen Filter, Auswahl und Protokollkopf von vorn
  return (
    <Fragment key={kunde.id}>
      <Outlet context={kunde} />
    </Fragment>
  );
};
