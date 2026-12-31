import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, Printer, Search, Trash2 } from "lucide-react";
import styles from "./Geraete.module.css";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/Dialog";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Skeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import { GeraeteBild } from "../components/GeraeteSymbol";
import { BetriebsmittelForm } from "../components/BetriebsmittelForm";
import { GeraetScannen } from "../components/GeraetScannen";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { Select } from "../components/Select";
import { OrtFilter } from "../components/OrtFilter";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import { pfad } from "../helpers/pfad";
import { useAuswahl } from "./KundeRahmen";
import { pruefStatus } from "../helpers/pruefStatus";
import { sortieren, Sortierung, Spalte, SPALTEN } from "../helpers/sortierung";
import { ROEMISCH } from "../helpers/pruefangaben";
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";
import type { Betriebsmittel } from "../helpers/dbTypes";

type Ansicht = "alle" | "faellig" | "ohneid";

// Bleibt beim Wechsel zu einem Gerät und zurück erhalten, bis die App neu geladen wird.
let gemerkt: Sortierung = { spalte: "pruefung", ab: false };

export default function Geraete() {
  const { kunde, kunden } = useAuswahl();
  const liste = useBetriebsmittelListe(kunde?.id ?? null);
  const kundenName = useMemo(() => new Map(kunden.map((k) => [k.id, k.name])), [kunden]);
  const sichtbar = useMemo(
    () => liste.data?.filter((g) => kundenName.has(g.kunde_id)),
    [liste.data, kundenName],
  );
  const navigate = useNavigate();
  const [suche, setSuche] = useState("");
  const [ortFilter, setOrtFilter] = useState("alle");
  const [ansicht, setAnsicht] = useState<Ansicht>("alle");
  const [gewaehlteSortierung, setGewaehlteSortierung] = useState(gemerkt);
  /** Etiketten-ID des neuen Geräts („“ = noch leer), null = Formular zu */
  const [neu, setNeu] = useState<string | null>(null);
  const [zuLoeschen, setZuLoeschen] = useState<Betriebsmittel | null>(null);
  const queryClient = useQueryClient();

  // Die Prüfungen des Geräts löscht die Datenbank automatisch mit.
  const loeschen = useMutation({
    mutationFn: async (id: string) => {
      const geloescht = await daten.remove("betriebsmittel", `id=eq.${id}`);
      if (geloescht.length === 0)
        throw new Error("Das Gerät konnte nicht gelöscht werden.");
    },
    onSuccess: () => {
      setZuLoeschen(null);
      toast.success("Gerät gelöscht");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Löschen fehlgeschlagen"),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
    },
  });

  const zaehler = useMemo(() => {
    const z = { ueberfaellig: 0, bald: 0, ok: 0 };
    sichtbar?.forEach((g) => {
      const t = pruefStatus(g.naechste_pruefung).tone;
      if (t === "ueberfaellig") z.ueberfaellig++;
      else if (t === "bald") z.bald++;
      else if (t === "ok") z.ok++;
    });
    return z;
  }, [sichtbar]);

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return (sichtbar ?? []).filter((g) => {
      if (ortFilter !== "alle" && g.container_id !== ortFilter)
        return false;
      const tone = pruefStatus(g.naechste_pruefung).tone;
      if (ansicht === "faellig" && tone !== "ueberfaellig" && tone !== "bald")
        return false;
      if (ansicht === "ohneid" && !g.etiketten_id.startsWith("OHNE-ID"))
        return false;
      if (!q) return true;
      return [g.etiketten_id, g.geraeteart, g.hersteller, g.bemerkungen, !kunde && kundenName.get(g.kunde_id)]
        .filter(Boolean)
        .some((t) => String(t).toLowerCase().includes(q));
    });
  }, [sichtbar, kundenName, kunde, suche, ortFilter, ansicht]);

  // Mit gewähltem Kunden gibt es die Spalte "Kunde" nicht.
  const { spalte, ab } =
    kunde && gewaehlteSortierung.spalte === "kunde"
      ? { spalte: "pruefung" as const, ab: false }
      : gewaehlteSortierung;
  const sortiert = useMemo(
    () => sortieren(gefiltert, { spalte, ab }, kundenName),
    [gefiltert, spalte, ab, kundenName],
  );
  const sortiere = (s: Sortierung) => {
    gemerkt = s;
    setGewaehlteSortierung(s);
  };
  const richtung = ab ? "absteigend" : "aufsteigend";
  const Pfeil = ab ? ArrowDown : ArrowUp;
  const kopf = (s: Spalte) => {
    const aktiv = s === spalte;
    const Zeichen = aktiv ? Pfeil : ArrowUpDown;
    return (
      <button
        type="button"
        className={`${styles.spaltenKopf} ${aktiv ? styles.sortiert : ""}`}
        aria-label={`Nach ${SPALTEN[s]} sortieren${aktiv ? `, jetzt ${richtung}` : ""}`}
        onClick={() => sortiere({ spalte: s, ab: aktiv && !ab })}
      >
        {SPALTEN[s]} <Zeichen size={15} aria-hidden />
      </button>
    );
  };

  return (
    <div className={styles.seite}>
      <title>{`Geräte ${kunde?.name ?? ""} – PrüfWerk`}</title>
      <div className={styles.kopfzeile}>
        <div>
          <h1 className={styles.titel}>Geräte</h1>
          <p className={styles.untertitel}>
            {sichtbar ? `${kunde?.name ?? "Alle Kunden"}, ${sichtbar.length} Betriebsmittel` : "Wird geladen …"}
          </p>
        </div>
        <div className={styles.aktionen}>
          <GeraetScannen kunde={kunde} onAnlegen={setNeu} />
          <Button size="lg" onClick={() => setNeu("")}>
            <Plus size={20} /> Neues Gerät
          </Button>
        </div>
      </div>

      <div className={styles.kennzahlen}>
        <button
          type="button"
          className={`${styles.zahl} ${zaehler.ok ? styles.gruen : ""}`}
          onClick={() => setAnsicht("alle")}
        >
          <span className={styles.zahlWert}>{zaehler.ok}</span>
          <span>in Ordnung</span>
        </button>
        <button
          type="button"
          className={`${styles.zahl} ${zaehler.bald ? styles.gelb : ""}`}
          onClick={() => setAnsicht("faellig")}
        >
          <span className={styles.zahlWert}>{zaehler.bald}</span>
          <span title="in den nächsten 14 Tagen">bald fällig</span>
        </button>
        <button
          type="button"
          className={`${styles.zahl} ${zaehler.ueberfaellig ? styles.rot : ""}`}
          onClick={() => setAnsicht("faellig")}
        >
          <span className={styles.zahlWert}>{zaehler.ueberfaellig}</span>
          <span>überfällig</span>
        </button>
      </div>

      <div className={styles.werkzeug}>
        <div className={styles.suche}>
          <Search size={18} className={styles.sucheIcon} />
          <Input
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Suchen: Nummer, Gerät, Hersteller …"
            className={styles.sucheFeld}
          />
        </div>
        <OrtFilter
          kunde={kunde}
          kunden={kunden}
          className={styles.containerWahl}
          value={ortFilter}
          onValueChange={setOrtFilter}
        />
        {ortFilter !== "alle" && (
          <Button variant="outline" size="lg" asChild>
            <Link to={`${pfad("protokoll", kunde?.id)}?ort=${ortFilter}`}>
              <Printer size={18} /> Protokolle drucken
            </Link>
          </Button>
        )}
        {zaehler.ueberfaellig > 0 && (
          <Button variant="outline" size="lg" asChild>
            <Link to={`${pfad("ueberfaellig", kunde?.id)}${ortFilter === "alle" ? "" : `?ort=${ortFilter}`}`}>
              <Printer size={18} /> Überfällige drucken
            </Link>
          </Button>
        )}
        <ToggleGroup
          type="single"
          size="lg"
          value={ansicht}
          onValueChange={(v) => v && setAnsicht(v as Ansicht)}
        >
          <ToggleGroupItem value="alle">Alle</ToggleGroupItem>
          <ToggleGroupItem value="faellig">Fällig</ToggleGroupItem>
          <ToggleGroupItem value="ohneid">Ohne echte ID</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className={styles.liste}>
        {liste.isLoading &&
          Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "4.25rem", margin: "0.5rem" }} />
          ))}
        {liste.isError && (
          <p className={styles.leer}>
            Die Geräte konnten nicht geladen werden: {liste.error.message}
          </p>
        )}
        {sichtbar && gefiltert.length === 0 && (
          <p className={styles.leer}>{sichtbar.length === 0 ? "Noch keine Geräte angelegt." : "Keine Geräte gefunden."}</p>
        )}
        {gefiltert.length > 0 && (
          <>
            <div className={styles.spalten}>
              <span>{kopf("etikett")}</span>
              <span />
              <span>{kopf("geraet")}</span>
              <span>{kopf("klasse")}</span>
              <span className={styles.doppelKopf}>
                {kopf("ort")}
                {!kunde && kopf("kunde")}
              </span>
              <span>{kopf("pruefung")}</span>
            </div>
            <div className={styles.sortierwahl}>
              <Select
                aria-label="Sortieren nach"
                value={spalte}
                onValueChange={(s) => sortiere({ spalte: s as Spalte, ab: false })}
              >
                {(Object.keys(SPALTEN) as Spalte[])
                  .filter((s) => s !== "kunde" || !kunde)
                  .map((s) => (
                    <option key={s} value={s}>
                      Sortiert nach: {SPALTEN[s]}
                    </option>
                  ))}
              </Select>
              <Button
                variant="outline"
                size="icon-md"
                aria-label={`Reihenfolge umkehren, jetzt ${richtung}`}
                title={`Jetzt ${richtung}`}
                onClick={() => sortiere({ spalte, ab: !ab })}
              >
                <Pfeil size={18} />
              </Button>
            </div>
          </>
        )}
        {sortiert.map((g) => (
          <div key={g.id} className={styles.reihe}>
            <Link to={`/geraet/${g.id}`} className={styles.zeile}>
              <span className={styles.nummer}>{g.etiketten_id}</span>
              <GeraeteBild
                geraeteart={g.geraeteart}
                hersteller={g.hersteller}
                bemerkungen={g.bemerkungen}
                fotoPfad={g.foto_pfad}
              />
              <div className={styles.haupt}>
                <span className={styles.name}>
                  {g.geraeteart || g.hersteller || "Ohne Bezeichnung"}
                </span>
                <span className={styles.klein}>
                  {g.geraeteart && g.hersteller}
                </span>
              </div>
              <span className={styles.klasse}>
                <span className={styles.klasseWort}>Klasse </span>
                {ROEMISCH[g.schutzklasse ?? 1]}
              </span>
              <span className={styles.ort}>
                {g.containers?.name ?? "Kein Ort"}
                {!kunde && <span className={styles.kunde}>{kundenName.get(g.kunde_id)}</span>}
              </span>
              <span className={styles.status}>
                <StatusBadge naechste={g.naechste_pruefung} />
              </span>
            </Link>
          <Button
            variant="ghost"
            size="icon-md"
            className={styles.loeschen}
            aria-label={`Gerät ${g.etiketten_id} löschen`}
            title="Gerät löschen"
            onClick={() => setZuLoeschen(g)}
          >
            <Trash2 size={18} />
          </Button>
          </div>
        ))}
      </div>

      <Dialog
        open={!!zuLoeschen}
        onOpenChange={(offen) => {
          if (!offen && !loeschen.isPending) setZuLoeschen(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerät löschen?</DialogTitle>
            <DialogDescription>
              {zuLoeschen &&
                [zuLoeschen.etiketten_id, zuLoeschen.hersteller, zuLoeschen.geraeteart]
                  .filter(Boolean)
                  .join(" · ")}
              {" – "}
              Das Gerät und alle seine Prüfungen werden endgültig gelöscht. Das lässt
              sich nicht rückgängig machen.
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
              onClick={() => zuLoeschen && loeschen.mutate(zuLoeschen.id)}
            >
              {loeschen.isPending ? "Löscht …" : "Endgültig löschen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BetriebsmittelForm
        kundeId={kunde?.id ?? null}
        kunden={kunden}
        open={neu !== null}
        neuesEtikett={neu ?? ""}
        onOpenChange={(offen) => !offen && setNeu(null)}
        onGespeichert={(id) => navigate(`/geraet/${id}`)}
      />
    </div>
  );
}
