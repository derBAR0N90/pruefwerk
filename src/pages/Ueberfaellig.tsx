import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import styles from "./Ueberfaellig.module.css";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import { geraetename, listenSeiten, ueberfaelligeListe, type ListenZeile } from "../helpers/ueberfaelligeListe";
import { formatDatum, pruefStatus } from "../helpers/pruefStatus";
import { drucken } from "../helpers/huelle";
import { toast } from "../helpers/toast";
import { pfad } from "../helpers/pfad";
import { useAuswahl } from "./KundeRahmen";
import type { Kunde } from "../helpers/dbTypes";

/** Druckbare Arbeitsliste: alle Geräte, deren Prüffrist abgelaufen ist. */
export default function Ueberfaellig() {
  const { kunde, kunden } = useAuswahl();
  const [params] = useSearchParams();
  const ort = params.get("ort");
  const liste = useBetriebsmittelListe(kunde?.id ?? null);
  const gruppen = useMemo(
    () => ueberfaelligeListe(liste.data ?? [], kunden.map((k) => k.id), ort),
    [liste.data, kunden, ort],
  );
  const seiten = useMemo(() => listenSeiten(gruppen, !kunde), [gruppen, kunde]);
  const anzahl = gruppen.reduce((n, g) => n + g.geraete.length, 0);
  const heute = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className={styles.seite}>
      <title>{`Überfällige Geräte ${kunde?.name ?? ""} – PrüfWerk`}</title>
      <div className={styles.leiste}>
        <Button variant="outline" size="lg" asChild>
          <Link to={pfad("geraete", kunde?.id)}>
            <ArrowLeft size={18} /> Zurück zu Geräte
          </Link>
        </Button>
        <Button size="lg" onClick={() => drucken().catch((e) => toast.error(e.message))} disabled={anzahl === 0}>
          <Printer size={20} /> Drucken / als PDF speichern
        </Button>
      </div>
      {liste.isLoading && <Skeleton style={{ height: "30rem" }} />}
      {liste.isError && <p>Die Geräte konnten nicht geladen werden: {liste.error.message}</p>}
      {liste.data &&
        seiten.map((zeilen, i) => (
          <article key={i} className={styles.blatt}>
            {i === 0 && (
              <>
                <h1 className={styles.titel}>Überfällige Geräte</h1>
                <p className={styles.untertitel}>
                  {kunde && <strong>{kunde.name} · </strong>}
                  Stand {heute} · {anzahl} {anzahl === 1 ? "Gerät" : "Geräte"}
                </p>
              </>
            )}
            {anzahl === 0 ? (
              <p>Keine überfälligen Geräte.</p>
            ) : (
              <table className={styles.tabelle}>
                <thead>
                  <tr>
                    <th className={styles.etikett}>Etikett</th>
                    <th>Gerät</th>
                    <th className={styles.letzte}>Letzte Prüfung</th>
                    <th className={styles.faellig}>Fällig seit</th>
                    <th className={styles.tage}>Überfällig</th>
                    <th className={styles.haken}>Erledigt</th>
                  </tr>
                </thead>
                <tbody>
                  {zeilen.map((z) => (
                    <Zeile
                      key={z.art === "geraet" ? z.geraet.id : z.art === "ort" ? `ort-${z.ort}` : z.kundeId}
                      zeile={z}
                      kunden={kunden}
                    />
                  ))}
                </tbody>
              </table>
            )}
            {seiten.length > 1 && (
              <p className={styles.seitenzahl}>
                Seite {i + 1}/{seiten.length}
              </p>
            )}
          </article>
        ))}
    </div>
  );
}

function Zeile({ zeile, kunden }: { zeile: ListenZeile; kunden: Kunde[] }) {
  if (zeile.art === "kunde")
    return (
      <tr className={styles.kunde}>
        <th colSpan={6}>Kunde: {kunden.find((k) => k.id === zeile.kundeId)?.name}</th>
      </tr>
    );
  if (zeile.art === "ort")
    return (
      <tr className={styles.standort}>
        <th colSpan={6}>
          Standort: {zeile.ort} {zeile.fortsetzung ? "– Fortsetzung" : `(${zeile.anzahl})`}
        </th>
      </tr>
    );
  const g = zeile.geraet;
  const tage = -pruefStatus(g.naechste_pruefung).tage!;
  return (
    <tr>
      <td>{g.etiketten_id}</td>
      <td>{geraetename(g)}</td>
      <td>{formatDatum(g.letzte_pruefung)}</td>
      <td>{formatDatum(g.naechste_pruefung)}</td>
      <td>
        {tage} {tage === 1 ? "Tag" : "Tage"}
      </td>
      <td className={styles.erledigt}>
        <span />
      </td>
    </tr>
  );
}
