import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ChevronRight, ClipboardCheck, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import layout from "./Orte.module.css";
import styles from "./Kunden.module.css";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { KundeForm } from "../components/KundeForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/Dialog";
import { daten } from "../helpers/daten";
import { pfad } from "../helpers/pfad";
import { toast } from "../helpers/toast";
import { useKunden } from "../helpers/useKunden";
import { useKundenStatistik } from "../helpers/useKundenStatistik";
import { KEINE_ZAHLEN } from "../helpers/kundenStatistik";
import { KundenKachel } from "../components/KundenKachel";
import type { Kunde } from "../helpers/dbTypes";

export default function Kunden() {
  const kunden = useKunden();
  const statistik = useKundenStatistik();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [bearbeiten, setBearbeiten] = useState<Kunde | "neu" | null>(null);
  const [zuLoeschen, setZuLoeschen] = useState<Kunde | null>(null);
  const [mitArchiv, setMitArchiv] = useState(false);

  const archivieren = useMutation({
    mutationFn: (k: Kunde) =>
      daten.update("kunden", `id=eq.${k.id}`, { archiviert: !k.archiviert }),
    onSuccess: (_, k) => toast.success(k.archiviert ? "Kunde wieder aktiv" : "Kunde archiviert"),
    onError: (e) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["kunden"] }),
  });

  // Seine Orte löscht die Datenbank mit; hat der Kunde Geräte, lehnt sie ab.
  const loeschen = useMutation({
    mutationFn: async (k: Kunde) => {
      const geloescht = await daten.remove("kunden", `id=eq.${k.id}`);
      if (geloescht.length === 0) throw new Error("Der Kunde konnte nicht gelöscht werden.");
    },
    onSuccess: () => toast.success("Kunde gelöscht"),
    onError: (e) =>
      toast.error(
        /foreign key/i.test(e.message)
          ? "Dieser Kunde hat noch Geräte und kann nur archiviert werden."
          : e.message,
      ),
    onSettled: () => {
      setZuLoeschen(null);
      queryClient.invalidateQueries({ queryKey: ["kunden"] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
    },
  });

  const archivierte = kunden.data?.filter((k) => k.archiviert).length ?? 0;
  const sichtbar = kunden.data?.filter((k) => mitArchiv || !k.archiviert);

  return (
    <div className={layout.seite}>
      <title>Kunden – PrüfWerk</title>
      <div className={layout.kopfzeile}>
        <div>
          <h1 className={layout.titel}>Kunden</h1>
          <p className={layout.untertitel}>
            Kunde öffnen, um seine Geräte, Orte und Protokolle zu sehen.
          </p>
        </div>
        <Button size="lg" onClick={() => setBearbeiten("neu")}>
          <Plus size={20} /> Neuer Kunde
        </Button>
      </div>

      {kunden.isError && <p>Die Kunden konnten nicht geladen werden: {kunden.error.message}</p>}
      {statistik.isError && (
        <p>Die Gerätezahlen konnten nicht geladen werden: {statistik.error.message}</p>
      )}
      <div className={styles.raster}>
        {sichtbar?.length === 0 && <p className={styles.leer}>Noch keine aktiven Kunden. Über „Neuer Kunde“ legst du einen an.</p>}
        {kunden.isLoading &&
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "9rem", borderRadius: "var(--radius-lg)" }} />
          ))}
        {sichtbar?.map((k) => {
          const z = statistik.data && (statistik.data.get(k.id) ?? KEINE_ZAHLEN);
          return (
            <article key={k.id} className={`${styles.karte} ${k.archiviert ? styles.archiviert : ""}`}>
              <div className={styles.kopf}>
                <KundenKachel name={k.name} logo={k.logo} groesse="gross" />
                <div className={styles.titelblock}>
                  <h2 className={styles.name}>
                    <Link to={`/kunde/${k.id}`}>{k.name}</Link>
                  </h2>
                  {k.kunden_nr && <p className={styles.klein}>Kunden-Nr. {k.kunden_nr}</p>}
                  {k.anschrift && <p className={styles.klein}>{k.anschrift}</p>}
                </div>
                <ChevronRight size={22} className={styles.weiter} aria-hidden="true" />
              </div>
              <div className={styles.zahlen}>
                <span className={styles.chip}>
                  <ClipboardCheck size={16} />
                  {z ? `${z.geraete} ${z.geraete === 1 ? "Gerät" : "Geräte"}` : "…"}
                </span>
                <span className={styles.chip}>
                  <MapPin size={16} />
                  {z ? `${z.orte} ${z.orte === 1 ? "Ort" : "Orte"}` : "…"}
                </span>
              </div>
              <div className={styles.fuss}>
                <div className={styles.badges}>
                  {z && z.ueberfaellig > 0 && (
                    <Badge variant="destructive">{z.ueberfaellig} überfällig</Badge>
                  )}
                  {z && z.bald > 0 && <Badge variant="warning">{z.bald} bald fällig</Badge>}
                  {z && z.geraete > 0 && z.ueberfaellig + z.bald === 0 && (
                    <Badge variant="success">Nichts fällig</Badge>
                  )}
                  {k.archiviert && <Badge variant="outline">Archiviert</Badge>}
                </div>
                <div className={styles.aktionen}>
                  <button
                    type="button"
                    className={styles.taste}
                    aria-label={`${k.name} bearbeiten`}
                    title="Bearbeiten"
                    onClick={() => setBearbeiten(k)}
                  >
                    <Pencil size={18} />
                  </button>
                  <button
                    type="button"
                    className={styles.taste}
                    aria-label={`${k.name} ${k.archiviert ? "wieder aktivieren" : "archivieren"}`}
                    title={k.archiviert ? "Wieder aktivieren" : "Archivieren"}
                    disabled={archivieren.isPending}
                    onClick={() => archivieren.mutate(k)}
                  >
                    {k.archiviert ? <ArchiveRestore size={18} /> : <Archive size={18} />}
                  </button>
                  {z?.geraete === 0 && (
                    <button
                      type="button"
                      className={`${styles.taste} ${styles.gefahr}`}
                      aria-label={`${k.name} löschen`}
                      title="Löschen"
                      onClick={() => setZuLoeschen(k)}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {archivierte > 0 && (
        <div>
          <Button variant="ghost" onClick={() => setMitArchiv(!mitArchiv)}>
            {mitArchiv ? "Archivierte ausblenden" : `Archivierte anzeigen (${archivierte})`}
          </Button>
        </div>
      )}

      <KundeForm
        kunde={bearbeiten}
        onSchliessen={() => setBearbeiten(null)}
        onAngelegt={(id) => navigate(pfad("orte", id))}
      />

      <Dialog
        open={!!zuLoeschen}
        onOpenChange={(offen) => !offen && !loeschen.isPending && setZuLoeschen(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kunde löschen?</DialogTitle>
            <DialogDescription>
              {zuLoeschen?.name} und alle angelegten Orte werden endgültig gelöscht.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="lg"
              disabled={loeschen.isPending}
              onClick={() => setZuLoeschen(null)}
            >
              Abbrechen
            </Button>
            <Button
              variant="destructive"
              size="lg"
              disabled={loeschen.isPending}
              onClick={() => zuLoeschen && loeschen.mutate(zuLoeschen)}
            >
              Endgültig löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
