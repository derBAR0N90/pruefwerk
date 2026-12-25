import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, ChevronRight, Plus, Printer, Search, Trash2 } from "lucide-react";
import styles from "./Index.module.css";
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
import { Badge } from "../components/Badge";
import { Skeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import { GeraeteBild } from "../components/GeraeteSymbol";
import { BetriebsmittelForm } from "../components/BetriebsmittelForm";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/Select";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import { useContainerListe } from "../helpers/useContainerListe";
import { pruefStatus } from "../helpers/pruefStatus";
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
import type { Betriebsmittel } from "../helpers/dbTypes";

type Ansicht = "alle" | "faellig" | "ohneid";

export default function Uebersicht() {
  const liste = useBetriebsmittelListe();
  const container = useContainerListe();
  const navigate = useNavigate();
  const [suche, setSuche] = useState("");
  const [containerFilter, setContainerFilter] = useState("alle");
  const [ansicht, setAnsicht] = useState<Ansicht>("alle");
  const [neu, setNeu] = useState(false);
  const [zuLoeschen, setZuLoeschen] = useState<Betriebsmittel | null>(null);
  const queryClient = useQueryClient();

  // Die Prüfungen des Geräts löscht die Datenbank automatisch mit.
  const loeschen = useMutation({
    mutationFn: async (id: string) => {
      const geloescht = await supabase.remove("betriebsmittel", `id=eq.${id}`);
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
    liste.data?.forEach((g) => {
      const t = pruefStatus(g.naechste_pruefung).tone;
      if (t === "ueberfaellig") z.ueberfaellig++;
      else if (t === "bald") z.bald++;
      else if (t === "ok") z.ok++;
    });
    return z;
  }, [liste.data]);

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return (liste.data ?? []).filter((g) => {
      if (containerFilter !== "alle" && g.container_id !== containerFilter)
        return false;
      const tone = pruefStatus(g.naechste_pruefung).tone;
      if (ansicht === "faellig" && tone !== "ueberfaellig" && tone !== "bald")
        return false;
      if (ansicht === "ohneid" && !g.etiketten_id.startsWith("OHNE-ID"))
        return false;
      if (!q) return true;
      return [g.etiketten_id, g.geraeteart, g.hersteller, g.seriennummer]
        .filter(Boolean)
        .some((t) => String(t).toLowerCase().includes(q));
    });
  }, [liste.data, suche, containerFilter, ansicht]);

  return (
    <div className={styles.seite}>
      <title>Geräte – PrüfWerk</title>
      <div className={styles.kopfzeile}>
        <div>
          <h1 className={styles.titel}>Geräte</h1>
          <p className={styles.untertitel}>
            {liste.data ? `${liste.data.length} Betriebsmittel` : "Wird geladen …"}
          </p>
        </div>
        <Button size="lg" onClick={() => setNeu(true)}>
          <Plus size={20} /> Neues Gerät
        </Button>
      </div>

      <div className={styles.kennzahlen}>
        <button
          type="button"
          className={`${styles.zahl} ${styles.rot}`}
          onClick={() => setAnsicht("faellig")}
        >
          <span className={styles.zahlWert}>{zaehler.ueberfaellig}</span>
          <span>überfällig</span>
        </button>
        <button
          type="button"
          className={`${styles.zahl} ${styles.gelb}`}
          onClick={() => setAnsicht("faellig")}
        >
          <span className={styles.zahlWert}>{zaehler.bald}</span>
          <span>in 14 Tagen fällig</span>
        </button>
        <button
          type="button"
          className={`${styles.zahl} ${styles.gruen}`}
          onClick={() => setAnsicht("alle")}
        >
          <span className={styles.zahlWert}>{zaehler.ok}</span>
          <span>in Ordnung</span>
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
        <Select value={containerFilter} onValueChange={setContainerFilter}>
          <SelectTrigger className={styles.containerWahl}>
            <SelectValue placeholder="Container" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle Container</SelectItem>
            {container.data?.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {containerFilter !== "alle" && (
          <Button variant="outline" size="lg" asChild>
            <Link to={`/protokoll?container=${containerFilter}`}>
              <Printer size={18} /> Protokolle drucken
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
            <Skeleton key={i} style={{ height: "4.5rem", borderRadius: "var(--radius-md)" }} />
          ))}
        {liste.isError && (
          <p className={styles.leer}>
            Die Geräte konnten nicht geladen werden: {liste.error.message}
          </p>
        )}
        {liste.data && gefiltert.length === 0 && (
          <p className={styles.leer}>Keine Geräte gefunden.</p>
        )}
        {gefiltert.map((g) => (
          <div key={g.id} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
          <Link
            to={`/geraet/${g.id}`}
            className={styles.zeile}
            style={{ flex: 1, minWidth: 0 }}
          >
            <GeraeteBild
              geraeteart={g.geraeteart}
              hersteller={g.hersteller}
              fotoPfad={g.foto_pfad}
            />
            <div className={styles.haupt}>
              <span className={styles.nummer}>{g.etiketten_id}</span>
              <span className={styles.name}>
                {[g.hersteller, g.geraeteart].filter(Boolean).join(" ") || "Ohne Bezeichnung"}
              </span>
            </div>
            <div className={styles.meta}>
              <Badge variant="outline">{g.containers?.name ?? "Kein Container"}</Badge>
              <Badge variant="secondary">
                Klasse {g.schutzklasse === 2 ? "II" : "I"}
              </Badge>
              {g.foto_pfad && <Camera size={16} className={styles.fotoMarke} aria-label="Foto vorhanden" />}
            </div>
            <StatusBadge naechste={g.naechste_pruefung} />
            <ChevronRight size={20} className={styles.pfeil} />
          </Link>
          <Button
            variant="ghost"
            size="icon-md"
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
        open={neu}
        onOpenChange={setNeu}
        onGespeichert={(id) => navigate(`/geraet/${id}`)}
      />
    </div>
  );
}
