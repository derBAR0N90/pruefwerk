import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import layout from "./Orte.module.css";
import styles from "./KundeWaehlen.module.css";
import { Skeleton } from "../components/Skeleton";
import { useKunden } from "../helpers/useKunden";

/** Geräte, Orte oder Protokolle im Menü angetippt, ohne dass ein Kunde offen ist. */
export default function KundeWaehlen({ titel, reiter }: { titel: string; reiter: string }) {
  const kunden = useKunden();
  const aktive = kunden.data?.filter((k) => !k.archiviert);
  return (
    <div className={layout.seite}>
      <title>{`${titel} – PrüfWerk`}</title>
      <div>
        <h1 className={layout.titel}>{titel}</h1>
        <p className={layout.untertitel}>Für welchen Kunden?</p>
      </div>
      <div className={layout.liste}>
        {kunden.isLoading &&
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "3.5rem", margin: "0.5rem" }} />
          ))}
        {kunden.isError && <p>Die Kunden konnten nicht geladen werden: {kunden.error.message}</p>}
        {aktive?.length === 0 && (
          <p>
            Noch keine aktiven Kunden. <Link to="/">Kunden verwalten</Link>
          </p>
        )}
        {aktive?.map((k) => (
          <Link key={k.id} to={`/kunde/${k.id}${reiter}`} className={styles.kunde}>
            {k.name} <ChevronRight size={20} />
          </Link>
        ))}
      </div>
    </div>
  );
}
