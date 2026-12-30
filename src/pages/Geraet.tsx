import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ClipboardCheck, Pencil, Printer, Trash2, XCircle } from "lucide-react";
import styles from "./Geraet.module.css";
import { Button } from "../components/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/Dialog";
import { Badge } from "../components/Badge";
import { Skeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import { GeraeteSymbol } from "../components/GeraeteSymbol";
import { FotoAufnahme } from "../components/FotoAufnahme";
import { BetriebsmittelForm } from "../components/BetriebsmittelForm";
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
import { useFotoUrl } from "../helpers/useFotoUrl";
import { formatDatum } from "../helpers/pruefStatus";
import { geraetStand } from "../helpers/geraetStand";
import { Input } from "../components/Input";
import { pfad } from "../helpers/pfad";
import { useAktuelleKundeId } from "../helpers/useAktuelleKundeId";
import { useKunden } from "../helpers/useKunden";
import { useGeraet } from "../helpers/useGeraet";
import type { Pruefung } from "../helpers/dbTypes";

const zahl = (v: number | null, einheit: string) =>
  v === null || v === undefined
    ? "–"
    : `${String(v).replace(".", ",")} ${einheit}`;

export default function GeraetDetail() {
  const { geraetId } = useParams();
  const queryClient = useQueryClient();
  const [bearbeiten, setBearbeiten] = useState(false);

  const geraet = useGeraet(geraetId);
  const kundeId = useAktuelleKundeId();
  const kundenName = useKunden().data?.find((k) => k.id === geraet.data?.kunde_id)?.name;

  const historie = useQuery({
    queryKey: ["pruefungen", geraetId],
    queryFn: () =>
      supabase.select<Pruefung>(
        "pruefungen",
        `select=*&betriebsmittel_id=eq.${geraetId}&order=pruefdatum.desc,created_at.desc`,
      ),
  });

  const foto = useFotoUrl(geraet.data?.foto_pfad);

  const fotoSpeichern = useMutation({
    mutationFn: async (blob: Blob) => {
      const pfad = `${geraetId}/${Date.now()}.jpg`;
      await supabase.uploadFoto(pfad, blob);
      await supabase.update("betriebsmittel", `id=eq.${geraetId}`, {
        foto_pfad: pfad,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["geraet", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      queryClient.invalidateQueries({ queryKey: ["foto"] });
      toast.success("Foto gespeichert");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Foto konnte nicht gespeichert werden."),
  });

  const [datumEdit, setDatumEdit] = useState<{ id: string; datum: string } | null>(null);

  const [zuLoeschen, setZuLoeschen] = useState<Pruefung | null>(null);

  /** Nach einer Änderung an der Historie: Gerät an die jüngste Prüfung anpassen. */
  const standAktualisieren = async () => {
    if (!geraet.data) return;
    const [juengste] = await supabase.select<Pruefung>(
      "pruefungen",
      `select=pruefdatum,ergebnis&betriebsmittel_id=eq.${geraetId}&order=pruefdatum.desc,created_at.desc&limit=1`,
    );
    await supabase.update(
      "betriebsmittel",
      `id=eq.${geraetId}`,
      geraetStand(juengste, geraet.data.pruefintervall),
    );
  };

  const pruefungLoeschen = useMutation({
    mutationFn: async (id: string) => {
      const geloescht = await supabase.remove("pruefungen", `id=eq.${id}`);
      if (geloescht.length === 0) throw new Error("Die Prüfung konnte nicht gelöscht werden.");
      await standAktualisieren();
    },
    onSuccess: () => toast.success("Prüfung gelöscht"),
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Die Prüfung konnte nicht gelöscht werden."),
    onSettled: () => {
      setZuLoeschen(null);
      queryClient.invalidateQueries({ queryKey: ["pruefungen", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["geraet", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
    },
  });

  const datumSpeichern = useMutation({
    mutationFn: async ({ id, datum }: { id: string; datum: string }) => {
      await supabase.update("pruefungen", `id=eq.${id}`, { pruefdatum: datum });
      await standAktualisieren();
    },
    onSuccess: () => {
      setDatumEdit(null);
      queryClient.invalidateQueries({ queryKey: ["pruefungen", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["geraet", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      toast.success("Prüfdatum geändert");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Datum konnte nicht gespeichert werden."),
  });

  if (geraet.isLoading)
    return (
      <div className={styles.seite}>
        <Skeleton style={{ height: "2.5rem", width: "20rem" }} />
        <Skeleton style={{ height: "18rem", borderRadius: "var(--radius-md)" }} />
      </div>
    );

  const g = geraet.data;
  if (!g)
    return (
      <div className={styles.seite}>
        <Link to="/" className={styles.zurueck}>
          <ArrowLeft size={18} /> Zur Übersicht
        </Link>
        <p>Dieses Gerät gibt es nicht (mehr).</p>
      </div>
    );

  return (
    <div className={styles.seite}>
      <title>{`${g.geraeteart ?? "Gerät"} – PrüfWerk`}</title>
      <Link to={pfad("geraete", kundeId)} className={styles.zurueck}>
        <ArrowLeft size={18} /> Zur Übersicht
      </Link>

      <div className={styles.kopfzeile}>
        <div>
          <div className={styles.nummer}>{g.etiketten_id}</div>
          <h1 className={styles.titel}>{g.geraeteart || "Ohne Bezeichnung"}</h1>
          <div className={styles.badges}>
            {kundenName && <Badge variant="outline">{kundenName}</Badge>}
            <Badge variant="outline">{g.containers?.name ?? "Kein Ort"}</Badge>
            <Badge variant="secondary">
              Schutzklasse {g.schutzklasse === 2 ? "II" : "I"}
            </Badge>
            <StatusBadge naechste={g.naechste_pruefung} />
          </div>
        </div>
        <div className={styles.aktionen}>
          <Button variant="outline" size="lg" onClick={() => setBearbeiten(true)}>
            <Pencil size={18} /> Bearbeiten
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link to={`${pfad("protokoll", kundeId)}?ids=${g.id}`}>
              <Printer size={18} /> Protokoll
            </Link>
          </Button>
          <Button size="lg" asChild>
            <Link to={`/pruefung/${g.id}`}>
              <ClipboardCheck size={20} /> Prüfung starten
            </Link>
          </Button>
        </div>
      </div>

      {g.bemerkungen && <div className={styles.hinweis}>{g.bemerkungen}</div>}

      <div className={styles.raster}>
        <section className={styles.karte}>
          <h2 className={styles.h2}>Foto</h2>
          <div className={styles.fotoFlaeche}>
            {foto.data ? (
              <img src={foto.data} alt={`Foto von ${g.geraeteart ?? "Gerät"}`} className={styles.foto} />
            ) : (
              foto.isLoading ? (
                <span className={styles.kein}>Foto wird geladen …</span>
              ) : (
                <GeraeteSymbol geraeteart={g.geraeteart} hersteller={g.hersteller} groesse="gross" />
              )
            )}
          </div>
          <FotoAufnahme
            beschriftung={g.foto_pfad ? "Neues Foto" : "Foto aufnehmen"}
            disabled={fotoSpeichern.isPending}
            onFoto={(b) => fotoSpeichern.mutate(b)}
          />
        </section>

        <section className={styles.karte}>
          <h2 className={styles.h2}>Daten</h2>
          <dl className={styles.daten}>
            <dt>Hersteller</dt>
            <dd>{g.hersteller || "–"}</dd>
            <dt>Typ</dt>
            <dd>{g.typenbezeichnung || "–"}</dd>
            <dt>Prüfintervall</dt>
            <dd>{g.pruefintervall} Monate</dd>
            <dt>Letzte Prüfung</dt>
            <dd className={styles.mono}>{formatDatum(g.letzte_pruefung)}</dd>
            <dt>Nächste Prüfung</dt>
            <dd className={styles.mono}>{formatDatum(g.naechste_pruefung)}</dd>
            <dt>Letztes Ergebnis</dt>
            <dd>{g.letztes_ergebnis || "–"}</dd>
          </dl>
        </section>
      </div>

      <section className={styles.karte}>
        <h2 className={styles.h2}>Prüfhistorie</h2>
        {historie.isLoading && <Skeleton style={{ height: "4rem" }} />}
        {historie.data && historie.data.length === 0 && (
          <p className={styles.kein}>Noch keine Prüfung erfasst.</p>
        )}
        {historie.data && historie.data.length > 0 && (
          <div className={styles.tabelleRahmen}>
            <table className={styles.tabelle}>
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Ergebnis</th>
                  <th>Schutzleiter</th>
                  <th>Isolation</th>
                  <th>Ableitstrom</th>
                  <th>Prüfer</th>
                  <th aria-label="Löschen" />
                </tr>
              </thead>
              <tbody>
                {historie.data.map((p) => (
                  <tr key={p.id}>
                    <td className={styles.mono}>
                      {datumEdit?.id === p.id ? (
                        <span style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                          <Input
                            type="date"
                            value={datumEdit.datum}
                            onChange={(e) => setDatumEdit({ id: p.id, datum: e.target.value })}
                          />
                          <Button
                            size="sm"
                            disabled={!datumEdit.datum || datumSpeichern.isPending}
                            onClick={() => datumSpeichern.mutate(datumEdit)}
                          >
                            OK
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDatumEdit(null)}>
                            ✕
                          </Button>
                        </span>
                      ) : (
                        <span style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                          {formatDatum(p.pruefdatum)}
                          <Button
                            size="icon-md"
                            variant="ghost"
                            aria-label="Prüfdatum ändern"
                            onClick={() => setDatumEdit({ id: p.id, datum: p.pruefdatum })}
                          >
                            <Pencil size={14} />
                          </Button>
                        </span>
                      )}
                    </td>
                    <td>
                      {p.ergebnis === "bestanden" ? (
                        <span className={styles.gut}>
                          <CheckCircle2 size={16} /> bestanden
                        </span>
                      ) : (
                        <span className={styles.schlecht}>
                          <XCircle size={16} /> {p.ergebnis}
                        </span>
                      )}
                    </td>
                    <td className={styles.mono}>{zahl(p.schutzleiterwiderstand, "Ω")}</td>
                    <td className={styles.mono}>
                      {p.isolationswiderstand === 200
                        ? "> 200 MΩ"
                        : zahl(p.isolationswiderstand, "MΩ")}
                    </td>
                    <td className={styles.mono}>{zahl(p.ersatzableitstrom, "mA")}</td>
                    <td>{p.pruefer || "–"}</td>
                    <td>
                      <Button
                        size="icon-md"
                        variant="ghost"
                        aria-label={`Prüfung vom ${formatDatum(p.pruefdatum)} löschen`}
                        onClick={() => setZuLoeschen(p)}
                      >
                        <Trash2 size={18} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog
        open={zuLoeschen !== null}
        onOpenChange={(o) => !o && !pruefungLoeschen.isPending && setZuLoeschen(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Prüfung löschen?</DialogTitle>
            <DialogDescription>
              {zuLoeschen && `Prüfung vom ${formatDatum(zuLoeschen.pruefdatum)}, ${zuLoeschen.ergebnis}. `}
              Sie wird mit allen Messwerten endgültig gelöscht und erscheint auf keinem Protokoll mehr. Das
              lässt sich nicht rückgängig machen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="lg"
              disabled={pruefungLoeschen.isPending}
              onClick={() => setZuLoeschen(null)}
            >
              Abbrechen
            </Button>
            <Button
              variant="destructive"
              size="lg"
              disabled={pruefungLoeschen.isPending}
              onClick={() => zuLoeschen && pruefungLoeschen.mutate(zuLoeschen.id)}
            >
              {pruefungLoeschen.isPending ? "Löscht …" : "Endgültig löschen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BetriebsmittelForm
        kundeId={g.kunde_id}
        open={bearbeiten}
        onOpenChange={setBearbeiten}
        geraet={g}
      />
    </div>
  );
}
