import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import styles from "./BetriebsmittelForm.module.css";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./Dialog";
import { Button } from "./Button";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Select } from "./Select";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
import { CodeScanner } from "./CodeScanner";
import { FotoAufnahme } from "./FotoAufnahme";
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
import { useOrte } from "../helpers/useOrte";
import { useFotoUrl } from "../helpers/useFotoUrl";
import type { Betriebsmittel, Kunde } from "../helpers/dbTypes";

type Props = {
  open: boolean;
  /** null: Der Kunde wird im Formular gewählt (nur beim Anlegen). */
  kundeId: string | null;
  kunden?: Kunde[];
  onOpenChange: (offen: boolean) => void;
  geraet?: Betriebsmittel | null;
  onGespeichert?: (id: string) => void;
};

const KEIN_ORT = "__keiner";

export const BetriebsmittelForm = ({
  open,
  kundeId: festerKunde,
  kunden = [],
  onOpenChange,
  geraet,
  onGespeichert,
}: Props) => {
  const queryClient = useQueryClient();
  const [gewaehlterKunde, setGewaehlterKunde] = useState("");
  const kundeId = festerKunde ?? gewaehlterKunde;
  const orte = useOrte(kundeId || undefined);
  const [etikett, setEtikett] = useState("");
  const [geraeteart, setGeraeteart] = useState("");
  const [hersteller, setHersteller] = useState("");
  const [typ, setTyp] = useState("");
  const [serie, setSerie] = useState("");
  const [klasse, setKlasse] = useState<"1" | "2">("1");
  const [ortId, setOrtId] = useState(KEIN_ORT);
  const [intervall, setIntervall] = useState("6");
  const [bemerkung, setBemerkung] = useState("");
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoVorschau, setFotoVorschau] = useState<string | null>(null);
  const bestehendesFoto = useFotoUrl(geraet?.foto_pfad);

  useEffect(() => {
    if (!open) return;
    setGewaehlterKunde(kunden.length === 1 ? kunden[0].id : "");
    setEtikett(geraet?.etiketten_id ?? "");
    setGeraeteart(geraet?.geraeteart ?? "");
    setHersteller(geraet?.hersteller ?? "");
    setTyp(geraet?.typenbezeichnung ?? "");
    setSerie(geraet?.seriennummer ?? "");
    setKlasse(geraet?.schutzklasse === 2 ? "2" : "1");
    setOrtId(geraet?.container_id ?? KEIN_ORT);
    setIntervall(String(geraet?.pruefintervall ?? 6));
    setBemerkung(geraet?.bemerkungen ?? "");
    setFoto(null);
    setFotoVorschau(null);
  }, [open, geraet]);

  useEffect(() => {
    if (!foto) return;
    const url = URL.createObjectURL(foto);
    setFotoVorschau(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const anzeigeFoto = fotoVorschau ?? bestehendesFoto.data ?? null;

  const speichern = useMutation({
    mutationFn: async () => {
      const id = geraet?.id ?? crypto.randomUUID();
      let fotoPfad = geraet?.foto_pfad ?? null;
      if (foto) {
        fotoPfad = `${id}/${Date.now()}.jpg`;
        await supabase.uploadFoto(fotoPfad, foto);
      }
      const werte = {
        etiketten_id: etikett.trim(),
        geraeteart: geraeteart.trim() || null,
        hersteller: hersteller.trim() || null,
        typenbezeichnung: typ.trim() || null,
        seriennummer: serie.trim() || null,
        schutzklasse: Number(klasse),
        container_id: ortId === KEIN_ORT ? null : ortId,
        pruefintervall: Math.max(1, Number(intervall) || 6),
        bemerkungen: bemerkung.trim() || null,
        foto_pfad: fotoPfad,
      };
      if (geraet) await supabase.update("betriebsmittel", `id=eq.${id}`, werte);
      else await supabase.insert("betriebsmittel", { id, kunde_id: kundeId, ...werte });
      return id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      queryClient.invalidateQueries({ queryKey: ["geraet", id] });
      queryClient.invalidateQueries({ queryKey: ["foto"] });
      toast.success(geraet ? "Gerät gespeichert" : "Gerät angelegt");
      onOpenChange(false);
      onGespeichert?.(id);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Speichern fehlgeschlagen";
      toast.error(
        /duplicate|unique/i.test(msg)
          ? "Diese Etiketten-ID gibt es bei diesem Kunden schon."
          : msg,
      );
    },
  });

  const gueltig = useMemo(() => etikett.trim().length > 0 && !!kundeId, [etikett, kundeId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.inhalt}>
        <DialogHeader>
          <DialogTitle>
            {geraet ? "Gerät bearbeiten" : "Neues Betriebsmittel"}
          </DialogTitle>
          <DialogDescription>
            Mit dem Plus öffnest du die Kamera und fotografierst das Gerät.
          </DialogDescription>
        </DialogHeader>

        <div className={styles.raster}>
          <div className={styles.fotoSpalte}>
            <div className={styles.fotoFlaeche}>
              {anzeigeFoto ? (
                <img src={anzeigeFoto} alt="Foto des Geräts" className={styles.foto} />
              ) : (
                <span className={styles.kein}>Noch kein Foto</span>
              )}
            </div>
            <FotoAufnahme
              beschriftung={anzeigeFoto ? "Neues Foto" : "Foto aufnehmen"}
              onFoto={setFoto}
            />
          </div>

          <div className={styles.felder}>
            {festerKunde === null && (
              <div className={styles.feld}>
                <span>Kunde *</span>
                <Select
                  aria-label="Kunde"
                  value={gewaehlterKunde}
                  onValueChange={(id) => {
                    setGewaehlterKunde(id);
                    setOrtId(KEIN_ORT);
                  }}
                >
                  <option value="" disabled>
                    Bitte wählen
                  </option>
                  {kunden.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className={styles.feld}>
              <label htmlFor="etikett">Etiketten-ID *</label>
              <div className={styles.mitScanner}>
                <Input
                  id="etikett"
                  value={etikett}
                  onChange={(e) => setEtikett(e.target.value)}
                  placeholder="z. B. 455411320"
                  inputMode="text"
                />
                <CodeScanner onCode={setEtikett} />
              </div>
            </div>
            <label className={styles.feld}>
              <span>Bezeichnung</span>
              <Input
                value={geraeteart}
                onChange={(e) => setGeraeteart(e.target.value)}
                placeholder="z. B. Bohrhammer"
              />
            </label>
            <div className={styles.zwei}>
              <label className={styles.feld}>
                <span>Hersteller</span>
                <Input value={hersteller} onChange={(e) => setHersteller(e.target.value)} />
              </label>
              <label className={styles.feld}>
                <span>Typ</span>
                <Input value={typ} onChange={(e) => setTyp(e.target.value)} />
              </label>
            </div>
            <label className={styles.feld}>
              <span>Seriennummer</span>
              <Input value={serie} onChange={(e) => setSerie(e.target.value)} />
            </label>
            <div className={styles.zwei}>
              <div className={styles.feld}>
                <span>Schutzklasse</span>
                <ToggleGroup
                  type="single"
                  size="lg"
                  value={klasse}
                  onValueChange={(v) => v && setKlasse(v as "1" | "2")}
                >
                  <ToggleGroupItem value="1">Klasse I</ToggleGroupItem>
                  <ToggleGroupItem value="2">Klasse II</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <label className={styles.feld}>
                <span>Prüfintervall (Monate)</span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={intervall}
                  onChange={(e) => setIntervall(e.target.value)}
                />
              </label>
            </div>
            <div className={styles.feld}>
              <span>Ort</span>
              <Select aria-label="Ort" value={ortId} onValueChange={setOrtId}>
                <option value={KEIN_ORT}>{kundeId ? "Kein Ort" : "Erst den Kunden wählen"}</option>
                {orte.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <label className={styles.feld}>
              <span>Bemerkungen</span>
              <Textarea
                rows={3}
                value={bemerkung}
                onChange={(e) => setBemerkung(e.target.value)}
              />
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button
            size="lg"
            disabled={!gueltig || speichern.isPending}
            onClick={() => speichern.mutate()}
          >
            {speichern.isPending ? "Speichert …" : "Speichern"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
