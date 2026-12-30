import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Printer } from "lucide-react";
import styles from "./Orte.module.css";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Textarea } from "../components/Textarea";
import { Skeleton } from "../components/Skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/Dialog";
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
import { useOrte } from "../helpers/useOrte";
import { ORT_TYPEN } from "../helpers/ortTypen";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { useKunde } from "./KundeRahmen";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import type { Ort, OrtTyp } from "../helpers/dbTypes";

export default function Orte() {
  const kunde = useKunde();
  const orte = useOrte(kunde.id);
  const geraete = useBetriebsmittelListe(kunde.id);
  const queryClient = useQueryClient();
  const [bearbeiten, setBearbeiten] = useState<Ort | "neu" | null>(null);
  const [name, setName] = useState("");
  const [typ, setTyp] = useState<OrtTyp>("container");
  const [etikett, setEtikett] = useState("");
  const [bemerkung, setBemerkung] = useState("");

  const anzahl = useMemo(() => {
    const m = new Map<string, number>();
    geraete.data?.forEach((g) => {
      if (g.container_id) m.set(g.container_id, (m.get(g.container_id) ?? 0) + 1);
    });
    return m;
  }, [geraete.data]);

  const oeffnen = (c: Ort | "neu") => {
    setBearbeiten(c);
    setName(c === "neu" ? "" : c.name);
    // Neuer Ort: die Art vorschlagen, die dieser Kunde schon benutzt
    setTyp(c === "neu" ? (orte.data?.at(-1)?.typ ?? "raum") : c.typ);
    setEtikett(c === "neu" ? "" : (c.etiketten_id ?? ""));
    setBemerkung(c === "neu" ? "" : (c.bemerkungen ?? ""));
  };

  const speichern = useMutation({
    mutationFn: async () => {
      const werte = {
        typ,
        name: name.trim(),
        etiketten_id: etikett.trim() || null,
        bemerkungen: bemerkung.trim() || null,
      };
      if (bearbeiten === "neu") await supabase.insert("containers", { kunde_id: kunde.id, ...werte });
      else if (bearbeiten)
        await supabase.update("containers", `id=eq.${bearbeiten.id}`, werte);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orte"] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      toast.success("Ort gespeichert");
      setBearbeiten(null);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Speichern fehlgeschlagen";
      toast.error(/duplicate|unique/i.test(msg) ? "Diesen Ort gibt es bei diesem Kunden schon." : msg);
    },
  });

  return (
    <div className={styles.seite}>
      <title>{`Orte ${kunde.name} – PrüfWerk`}</title>
      <div className={styles.kopfzeile}>
        <div>
          <h1 className={styles.titel}>Orte</h1>
          <p className={styles.untertitel}>
            {kunde.name}: Gebäude, Räume oder Container, in denen Geräte liegen
          </p>
        </div>
        <Button size="lg" onClick={() => oeffnen("neu")}>
          <Plus size={20} /> Neuer Ort
        </Button>
      </div>

      <div className={styles.liste}>
        {orte.isLoading &&
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "4.5rem", margin: "0.5rem" }} />
          ))}
        {orte.isError && (
          <p>Die Orte konnten nicht geladen werden: {orte.error.message}</p>
        )}
        {orte.data?.length === 0 && <p>Dieser Kunde hat noch keine Orte.</p>}
        {orte.data?.map((c) => {
          const { label, Icon } = ORT_TYPEN[c.typ];
          const geraete = anzahl.get(c.id) ?? 0;
          return (
          <div key={c.id} className={styles.reihe}>
            <span className={styles.icon} role="img" aria-label={label} title={label}>
              <Icon size={22} strokeWidth={1.6} />
            </span>
            <div>
              <h2 className={styles.name}>{c.name}</h2>
              {c.etiketten_id && <p className={styles.klein}>Etikett {c.etiketten_id}</p>}
              {c.bemerkungen && <p className={styles.klein}>{c.bemerkungen}</p>}
            </div>
            <div className={styles.anzahl}>
              <strong>{geraete}</strong> {geraete === 1 ? "Gerät" : "Geräte"}
            </div>
            <div className={styles.drucken}>
              {geraete > 0 && (
                <Button variant="outline" asChild>
                  <Link to={`/kunde/${kunde.id}/protokoll?ort=${c.id}`}>
                    <Printer size={18} /> Protokolle drucken
                  </Link>
                </Button>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-md"
              className={styles.bearbeiten}
              aria-label={`${c.name} bearbeiten`}
              onClick={() => oeffnen(c)}
            >
              <Pencil size={18} />
            </Button>
          </div>
          );
        })}
      </div>

      <Dialog open={bearbeiten !== null} onOpenChange={(o) => !o && setBearbeiten(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bearbeiten === "neu" ? "Neuer Ort" : "Ort bearbeiten"}
            </DialogTitle>
            <DialogDescription>
              Name und optional die Nummer vom Etikett.
            </DialogDescription>
          </DialogHeader>
          <div className={styles.form}>
            <div className={styles.feld}>
              <span>Art</span>
              <ToggleGroup
                type="single"
                size="lg"
                value={typ}
                onValueChange={(v) => v && setTyp(v as OrtTyp)}
              >
                {Object.entries(ORT_TYPEN).map(([wert, { label }]) => (
                  <ToggleGroupItem key={wert} value={wert}>
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <label className={styles.feld}>
              <span>Name *</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className={styles.feld}>
              <span>Etiketten-ID</span>
              <Input value={etikett} onChange={(e) => setEtikett(e.target.value)} />
            </label>
            <label className={styles.feld}>
              <span>Bemerkungen</span>
              <Textarea rows={3} value={bemerkung} onChange={(e) => setBemerkung(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setBearbeiten(null)}>
              Abbrechen
            </Button>
            <Button
              size="lg"
              disabled={!name.trim() || speichern.isPending}
              onClick={() => speichern.mutate()}
            >
              Speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
