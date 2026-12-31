import { useEffect, useState } from "react";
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
import { VorschlagFeld } from "./VorschlagFeld";
import { GeraeteSymbol, gruppeFuer } from "./GeraeteSymbol";
import { fotoEndung } from "../helpers/bildKomprimieren";
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";
import { useOrte } from "../helpers/useOrte";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import { platzhalterBild } from "../helpers/platzhalterBild";
import { fotoVonGleichen, klasseVonGleichen, vorschlaege } from "../helpers/vorschlaege";
import { useFotoUrl } from "../helpers/useFotoUrl";
import { merkmaleVon } from "../helpers/grenzwerte";
import { ROEMISCH } from "../helpers/pruefangaben";
import { komma, zahl } from "../helpers/zahl";
import type { Betriebsmittel, Klasse, Kunde } from "../helpers/dbTypes";

type Props = {
  open: boolean;
  /** null: Der Kunde wird im Formular gewählt (nur beim Anlegen). */
  kundeId: string | null;
  kunden?: Kunde[];
  onOpenChange: (offen: boolean) => void;
  geraet?: Betriebsmittel | null;
  /** Vorbelegte Etiketten-ID beim Anlegen, z. B. nach dem Scannen */
  neuesEtikett?: string;
  onGespeichert?: (id: string) => void;
};

const KEIN_ORT = "__keiner";

const fotoLaden = async (pfad: string): Promise<Blob> => {
  const antwort = await fetch(await daten.fotoUrl(pfad));
  if (!antwort.ok) throw new Error("Das vorgeschlagene Bild konnte nicht geladen werden.");
  return antwort.blob();
};

export const BetriebsmittelForm = ({
  open,
  kundeId: festerKunde,
  kunden = [],
  onOpenChange,
  geraet,
  neuesEtikett = "",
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
  /** null = noch nicht selbst gewählt, dann gilt die der gleichen Geräte */
  const [gewaehlteKlasse, setGewaehlteKlasse] = useState<Klasse | null>(null);
  const [laenge, setLaenge] = useState("");
  const [querschnitt, setQuerschnitt] = useState("");
  const [heizleistung, setHeizleistung] = useState("");
  const [fiStrom, setFiStrom] = useState("");
  const [ortId, setOrtId] = useState(KEIN_ORT);
  const [intervall, setIntervall] = useState("6");
  const [bemerkung, setBemerkung] = useState("");
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoVorschau, setFotoVorschau] = useState<string | null>(null);
  /** Vorgeschlagenes Foto, das nicht übernommen werden soll */
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);
  // Vorschläge kommen aus den Geräten aller Kunden.
  const bekannte = useBetriebsmittelListe(null, open).data ?? [];
  const angaben = { geraeteart, hersteller, typenbezeichnung: typ };
  const bekannteKlasse = gewaehlteKlasse ? null : klasseVonGleichen(bekannte, angaben);
  const klasse = gewaehlteKlasse ?? bekannteKlasse ?? 1;
  const beispielbild = platzhalterBild(gruppeFuer(`${geraeteart} ${hersteller}`).name, geraeteart, hersteller, bemerkung);
  const gleichesFoto = geraet
    ? null
    : fotoVonGleichen(bekannte, angaben, !!beispielbild);
  const uebernommen = foto || gleichesFoto === abgelehnt ? null : gleichesFoto;
  const bestehendesFoto = useFotoUrl(geraet?.foto_pfad ?? uebernommen);

  useEffect(() => {
    if (!open) return;
    setGewaehlterKunde(kunden.length === 1 ? kunden[0].id : "");
    setEtikett(geraet?.etiketten_id ?? neuesEtikett);
    setGeraeteart(geraet?.geraeteart ?? "");
    setHersteller(geraet?.hersteller ?? "");
    setTyp(geraet?.typenbezeichnung ?? "");
    const m = geraet && merkmaleVon(geraet);
    const text = (n?: number | null) => (n == null ? "" : komma(n));
    setGewaehlteKlasse(m?.klasse ?? null);
    setLaenge(text(m?.laenge));
    setQuerschnitt(text(m?.querschnitt));
    setHeizleistung(text(m?.heizleistung));
    setFiStrom(text(m?.fiStrom));
    setOrtId(geraet?.container_id ?? KEIN_ORT);
    setIntervall(String(geraet?.pruefintervall ?? 6));
    setBemerkung(geraet?.bemerkungen ?? "");
    setFoto(null);
    setFotoVorschau(null);
    setAbgelehnt(null);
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
      // Eigene Kopie: Wird das andere Gerät gelöscht, bleibt das Bild hier erhalten.
      const bild = foto ?? (uebernommen && (await fotoLaden(uebernommen)));
      if (bild) {
        fotoPfad = `${id}/${Date.now()}.${fotoEndung(bild)}`;
        await daten.uploadFoto(fotoPfad, bild);
      }
      const werte = {
        etiketten_id: etikett.trim(),
        geraeteart: geraeteart.trim() || null,
        hersteller: hersteller.trim() || null,
        typenbezeichnung: typ.trim() || null,
        schutzklasse: klasse,
        leitungslaenge: zahl(laenge),
        querschnitt: zahl(querschnitt),
        heizleistung: zahl(heizleistung),
        fi_strom: zahl(fiStrom),
        container_id: ortId === KEIN_ORT ? null : ortId,
        pruefintervall: Math.max(1, Number(intervall) || 6),
        bemerkungen: bemerkung.trim() || null,
        foto_pfad: fotoPfad,
      };
      if (geraet) await daten.update("betriebsmittel", `id=eq.${id}`, werte);
      else await daten.insert("betriebsmittel", { id, kunde_id: kundeId, ...werte });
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

  const zahlenGueltig = [laenge, querschnitt, heizleistung, fiStrom].every(
    (s) => !s.trim() || (zahl(s) ?? 0) > 0,
  );
  const gueltig = etikett.trim().length > 0 && !!kundeId && zahlenGueltig;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={styles.inhalt}
        // Escape schließt zuerst die offene Vorschlagsliste, erst danach das Formular.
        onEscapeKeyDown={(e) => {
          if ((e.target as HTMLElement).getAttribute("aria-expanded") === "true") e.preventDefault();
        }}
      >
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
              ) : beispielbild ? (
                <GeraeteSymbol geraeteart={geraeteart} hersteller={hersteller} bemerkungen={bemerkung} groesse="gross" />
              ) : (
                <span className={styles.kein}>Noch kein Foto</span>
              )}
            </div>
            <FotoAufnahme
              beschriftung={anzeigeFoto ? "Neues Foto" : "Foto aufnehmen"}
              onFoto={setFoto}
            />
            {uebernommen && (
              <Button variant="ghost" onClick={() => setAbgelehnt(uebernommen)}>
                Bild nicht übernehmen
              </Button>
            )}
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
            <VorschlagFeld
              label="Bezeichnung"
              value={geraeteart}
              onChange={setGeraeteart}
              vorschlaege={vorschlaege(bekannte, "geraeteart", geraeteart)}
              placeholder="z. B. Bohrhammer"
            />
            <div className={styles.zwei}>
              <VorschlagFeld
                label="Hersteller"
                value={hersteller}
                onChange={setHersteller}
                vorschlaege={vorschlaege(bekannte, "hersteller", hersteller, { geraeteart })}
              />
              <VorschlagFeld
                label="Typ"
                value={typ}
                onChange={setTyp}
                vorschlaege={vorschlaege(bekannte, "typenbezeichnung", typ, { geraeteart, hersteller })}
              />
            </div>
            <div className={styles.zwei}>
              <div className={styles.feld}>
                <span>Schutzklasse</span>
                <ToggleGroup
                  type="single"
                  size="lg"
                  aria-label="Schutzklasse"
                  value={String(klasse)}
                  // Leer = die schon markierte Klasse wurde angetippt und damit bestätigt.
                  onValueChange={(v) => setGewaehlteKlasse(v ? (Number(v) as Klasse) : klasse)}
                >
                  {([1, 2, 3] as const).map((k) => (
                    <ToggleGroupItem key={k} value={String(k)} aria-label={`Klasse ${ROEMISCH[k]}`}>
                      {ROEMISCH[k]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {bekannteKlasse && (
                  <span className={styles.hinweis}>Wie bei gleichen Geräten, bitte mit dem Typenschild vergleichen.</span>
                )}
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
            <fieldset className={styles.gruppe}>
              <legend>Für die Grenzwerte, falls zutreffend</legend>
              <div className={styles.zwei}>
                {klasse === 1 && (
                  <>
                    <label className={styles.feld}>
                      <span>Leitungslänge (m)</span>
                      <Input inputMode="decimal" value={laenge} onChange={(e) => setLaenge(e.target.value)} placeholder="z. B. 25" />
                    </label>
                    <label className={styles.feld}>
                      <span>Querschnitt (mm²)</span>
                      <Input inputMode="decimal" value={querschnitt} onChange={(e) => setQuerschnitt(e.target.value)} placeholder="z. B. 1,5" />
                    </label>
                    <label className={styles.feld}>
                      <span>Heizleistung (kW)</span>
                      <Input inputMode="decimal" value={heizleistung} onChange={(e) => setHeizleistung(e.target.value)} placeholder="nur bei Heizgeräten" />
                    </label>
                  </>
                )}
                <label className={styles.feld}>
                  <span>FI eingebaut, Auslösestrom (mA)</span>
                  <Input inputMode="decimal" value={fiStrom} onChange={(e) => setFiStrom(e.target.value)} placeholder="z. B. 30" />
                </label>
              </div>
              {!zahlenGueltig && (
                <p className={styles.fehler} role="alert">
                  Bitte nur Zahlen größer als 0 eintragen oder das Feld leer lassen.
                </p>
              )}
            </fieldset>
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
