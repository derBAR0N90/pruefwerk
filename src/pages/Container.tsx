import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Boxes, Pencil, Plus, Printer } from "lucide-react";
import styles from "./Container.module.css";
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
import { useContainerListe } from "../helpers/useContainerListe";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import type { Container } from "../helpers/dbTypes";

export default function Container() {
  const container = useContainerListe();
  const geraete = useBetriebsmittelListe();
  const queryClient = useQueryClient();
  const [bearbeiten, setBearbeiten] = useState<Container | "neu" | null>(null);
  const [name, setName] = useState("");
  const [etikett, setEtikett] = useState("");
  const [bemerkung, setBemerkung] = useState("");

  const anzahl = useMemo(() => {
    const m = new Map<string, number>();
    geraete.data?.forEach((g) => {
      if (g.container_id) m.set(g.container_id, (m.get(g.container_id) ?? 0) + 1);
    });
    return m;
  }, [geraete.data]);

  const oeffnen = (c: Container | "neu") => {
    setBearbeiten(c);
    setName(c === "neu" ? "" : c.name);
    setEtikett(c === "neu" ? "" : (c.etiketten_id ?? ""));
    setBemerkung(c === "neu" ? "" : (c.bemerkungen ?? ""));
  };

  const speichern = useMutation({
    mutationFn: async () => {
      const werte = {
        name: name.trim(),
        etiketten_id: etikett.trim() || null,
        bemerkungen: bemerkung.trim() || null,
      };
      if (bearbeiten === "neu") await supabase.insert("containers", werte);
      else if (bearbeiten)
        await supabase.update("containers", `id=eq.${bearbeiten.id}`, werte);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["containers"] });
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      toast.success("Container gespeichert");
      setBearbeiten(null);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Speichern fehlgeschlagen";
      toast.error(/duplicate|unique/i.test(msg) ? "Diesen Namen gibt es schon." : msg);
    },
  });

  return (
    <div className={styles.seite}>
      <title>Container – PrüfWerk</title>
      <div className={styles.kopfzeile}>
        <div>
          <h1 className={styles.titel}>Container</h1>
          <p className={styles.untertitel}>
            Der Container ist der Lagerort. Platzhalter-Namen kannst du nach dem
            Scannen des Hilti-Etiketts ersetzen.
          </p>
        </div>
        <Button size="lg" onClick={() => oeffnen("neu")}>
          <Plus size={20} /> Neuer Container
        </Button>
      </div>

      <div className={styles.raster}>
        {container.isLoading &&
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "7rem", borderRadius: "var(--radius-md)" }} />
          ))}
        {container.data?.map((c) => (
          <div key={c.id} className={styles.karte}>
            <div className={styles.kartenKopf}>
              <Boxes size={22} className={styles.icon} />
              <h2 className={styles.name}>{c.name}</h2>
              <Button
                variant="ghost"
                size="icon-md"
                aria-label={`${c.name} bearbeiten`}
                onClick={() => oeffnen(c)}
              >
                <Pencil size={18} />
              </Button>
            </div>
            <div className={styles.anzahl}>
              <span className={styles.zahl}>{anzahl.get(c.id) ?? 0}</span> Geräte
            </div>
            {c.etiketten_id && (
              <div className={styles.etikett}>Etikett {c.etiketten_id}</div>
            )}
            {c.bemerkungen && <p className={styles.bemerkung}>{c.bemerkungen}</p>}
            {(anzahl.get(c.id) ?? 0) > 0 && (
              <Button variant="outline" asChild>
                <Link to={`/protokoll?container=${c.id}`}>
                  <Printer size={18} /> Protokolle drucken
                </Link>
              </Button>
            )}
          </div>
        ))}
      </div>

      <Dialog open={bearbeiten !== null} onOpenChange={(o) => !o && setBearbeiten(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bearbeiten === "neu" ? "Neuer Container" : "Container bearbeiten"}
            </DialogTitle>
            <DialogDescription>
              Name und optional die Nummer vom Hilti-Etikett.
            </DialogDescription>
          </DialogHeader>
          <div className={styles.form}>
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
