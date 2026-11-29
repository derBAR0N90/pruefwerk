import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import styles from "./Pruefung.module.css";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { Input } from "../components/Input";
import { Textarea } from "../components/Textarea";
import { Checkbox } from "../components/Checkbox";
import { Skeleton } from "../components/Skeleton";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { PruefAnleitung, SchrittId } from "../components/PruefAnleitung";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/Dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/Select";
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
import { heuteIso } from "../helpers/heuteIso";
import { naechstePruefung } from "../helpers/naechstePruefung";
import { formatDatum } from "../helpers/pruefStatus";
import { useContainerListe } from "../helpers/useContainerListe";
import type { Betriebsmittel } from "../helpers/dbTypes";

const KEIN_CONTAINER = "__keiner";
const PRUEFER_KEY = "pruefwerk.pruefer";

const zahl = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isNaN(n) ? null : n;
};

function gespeicherterPruefer(): string {
  try {
    return localStorage.getItem(PRUEFER_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function Pruefung() {
  const { geraetId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const container = useContainerListe();

  const geraet = useQuery({
    queryKey: ["geraet", geraetId],
    queryFn: async () => {
      const r = await supabase.select<Betriebsmittel>(
        "betriebsmittel",
        `select=*,containers(name)&id=eq.${geraetId}`,
      );
      return r[0] ?? null;
    },
  });

  const [aktiv, setAktiv] = useState<SchrittId>("start");
  const [sicht, setSicht] = useState(false);
  const [funk, setFunk] = useState(false);
  const [sl, setSl] = useState("");
  const [iso, setIso] = useState("");
  const [spannung, setSpannung] = useState("525");
  const [ableit, setAbleit] = useState("");
  const [datum, setDatum] = useState(heuteIso());
  const [pruefer, setPruefer] = useState(gespeicherterPruefer());
  const [bemerkung, setBemerkung] = useState("");
  const [ergebnis, setErgebnis] = useState<"bestanden" | "durchgefallen">("bestanden");
  const [angefasst, setAngefasst] = useState(false);
  const [abschluss, setAbschluss] = useState(false);
  const [lagerort, setLagerort] = useState(KEIN_CONTAINER);

  const g = geraet.data;
  const klasse: 1 | 2 = g?.schutzklasse === 2 ? 2 : 1;

  useEffect(() => {
    if (g) setLagerort(g.container_id ?? KEIN_CONTAINER);
  }, [g?.id]);

  const werte = {
    sl: zahl(sl),
    iso: zahl(iso),
    ableit: zahl(ableit),
  };
  const grenzeIso = klasse === 1 ? 1 : 2;
  const grenzeAbleit = klasse === 1 ? 3.5 : 0.5;

  const hinweise = useMemo(() => {
    const h: string[] = [];
    if (klasse === 1 && werte.sl !== null) {
      if (werte.sl > 1)
        h.push("Schutzleiterwiderstand über 1,0 Ω – das ist auch bei langer Leitung zu viel.");
      else if (werte.sl > 0.3)
        h.push("Schutzleiterwiderstand über 0,30 Ω – bei Leitungen über 5 m sind bis 1,0 Ω erlaubt.");
    }
    if (werte.iso !== null && werte.iso < grenzeIso)
      h.push(`Isolationswiderstand unter ${String(grenzeIso)} MΩ.`);
    if (werte.ableit !== null && werte.ableit > grenzeAbleit)
      h.push(`Ableitstrom über ${String(grenzeAbleit).replace(".", ",")} mA.`);
    return h;
  }, [werte.sl, werte.iso, werte.ableit, klasse, grenzeIso, grenzeAbleit]);

  const hartDurchgefallen =
    (klasse === 1 && werte.sl !== null && werte.sl > 1) ||
    (werte.iso !== null && werte.iso < grenzeIso) ||
    (werte.ableit !== null && werte.ableit > grenzeAbleit);

  useEffect(() => {
    if (!angefasst) setErgebnis(hartDurchgefallen ? "durchgefallen" : "bestanden");
  }, [hartDurchgefallen, angefasst]);

  const vollstaendig =
    sicht &&
    funk &&
    werte.iso !== null &&
    werte.ableit !== null &&
    (klasse === 2 || werte.sl !== null);
  const darfAbschliessen =
    ergebnis === "durchgefallen" || (vollstaendig && !hartDurchgefallen);

  const speichern = useMutation({
    mutationFn: async () => {
      if (!g) return;
      const bestanden = ergebnis === "bestanden";
      await supabase.insert("pruefungen", {
        betriebsmittel_id: g.id,
        etiketten_id: g.etiketten_id,
        geraete_name: g.geraeteart,
        schutzklasse: klasse,
        schutzleiterwiderstand: klasse === 1 ? werte.sl : null,
        isolationswiderstand: werte.iso,
        pruefspannung: zahl(spannung),
        ersatzableitstrom: werte.ableit,
        pruefdatum: datum,
        ergebnis,
        pruefer: pruefer.trim() || null,
        sichtpruefung: sicht,
        funktionspruefung: funk,
        bemerkungen: bemerkung.trim() || null,
      });
      await supabase.update("betriebsmittel", `id=eq.${g.id}`, {
        letzte_pruefung: datum,
        naechste_pruefung: bestanden ? naechstePruefung(datum, g.pruefintervall) : datum,
        letztes_ergebnis: ergebnis,
        container_id: lagerort === KEIN_CONTAINER ? null : lagerort,
      });
    },
    onSuccess: () => {
      try {
        localStorage.setItem(PRUEFER_KEY, pruefer.trim());
      } catch {
        /* egal */
      }
      queryClient.invalidateQueries({ queryKey: ["betriebsmittel"] });
      queryClient.invalidateQueries({ queryKey: ["geraet", geraetId] });
      queryClient.invalidateQueries({ queryKey: ["pruefungen", geraetId] });
      toast.success("Prüfung gespeichert");
      setAbschluss(false);
      navigate(`/geraet/${geraetId}`);
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Die Prüfung konnte nicht gespeichert werden."),
  });

  if (geraet.isLoading)
    return (
      <div className={styles.seite}>
        <Skeleton style={{ height: "2.5rem", width: "20rem" }} />
        <Skeleton style={{ height: "24rem", borderRadius: "var(--radius-md)" }} />
      </div>
    );

  if (!g)
    return (
      <div className={styles.seite}>
        <Link to="/" className={styles.zurueck}>
          <ArrowLeft size={18} /> Zur Übersicht
        </Link>
        <p>Dieses Gerät gibt es nicht (mehr).</p>
      </div>
    );

  const feld = (id: SchrittId) => ({ onFocusCapture: () => setAktiv(id) });

  return (
    <div className={styles.seite}>
      <title>{`Prüfung ${g.etiketten_id} – PrüfWerk`}</title>
      <Link to={`/geraet/${g.id}`} className={styles.zurueck}>
        <ArrowLeft size={18} /> Zurück zum Gerät
      </Link>

      <div className={styles.raster}>
        <form
          className={styles.links}
          onSubmit={(e) => {
            e.preventDefault();
            setAbschluss(true);
          }}
        >
          <div className={styles.kopf}>
            <div className={styles.nummer}>{g.etiketten_id}</div>
            <h1 className={styles.titel}>{g.geraeteart || "Ohne Bezeichnung"}</h1>
            <div className={styles.badges}>
              <Badge variant="secondary">Schutzklasse {klasse === 1 ? "I" : "II"}</Badge>
              <Badge variant="outline">{g.containers?.name ?? "Kein Container"}</Badge>
              <span className={styles.letzte}>
                Letzte Prüfung: {formatDatum(g.letzte_pruefung)}
              </span>
            </div>
          </div>

          <section className={styles.block} {...feld("sicht")}>
            <h2 className={styles.h2}>Sichtprüfung</h2>
            <label className={styles.haken}>
              <Checkbox checked={sicht} onChange={(e) => setSicht(e.target.checked)} />
              <span>Gerät, Leitung und Stecker ohne sichtbare Mängel</span>
            </label>
          </section>

          <section className={styles.block}>
            <h2 className={styles.h2}>Messwerte</h2>
            <div className={styles.messraster}>
              {klasse === 1 && (
                <div className={styles.messfeld} {...feld("pe")}>
                  <label htmlFor="sl">Schutzleiterwiderstand</label>
                  <div className={styles.eingabe}>
                    <Input
                      id="sl"
                      inputMode="decimal"
                      className={styles.zahl}
                      value={sl}
                      onChange={(e) => setSl(e.target.value)}
                      placeholder="0,05"
                    />
                    <span className={styles.einheit}>Ω</span>
                  </div>
                  <span className={styles.grenze}>Grenzwert ≤ 0,30 Ω</span>
                </div>
              )}

              <div className={styles.messfeld} {...feld("iso")}>
                <label htmlFor="iso">Isolationswiderstand</label>
                <div className={styles.eingabe}>
                  <Input
                    id="iso"
                    inputMode="decimal"
                    className={styles.zahl}
                    value={iso}
                    onChange={(e) => setIso(e.target.value)}
                    placeholder="200"
                  />
                  <span className={styles.einheit}>MΩ</span>
                </div>
                <div className={styles.unterzeile}>
                  <span className={styles.grenze}>Grenzwert ≥ {grenzeIso} MΩ</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIso("200")}
                  >
                    &gt; 200 MΩ
                  </Button>
                </div>
              </div>

              <div className={styles.messfeld} {...feld("iso")}>
                <label htmlFor="spannung">Prüfspannung</label>
                <div className={styles.eingabe}>
                  <Input
                    id="spannung"
                    inputMode="decimal"
                    className={styles.zahl}
                    value={spannung}
                    onChange={(e) => setSpannung(e.target.value)}
                  />
                  <span className={styles.einheit}>V</span>
                </div>
                <span className={styles.grenze}>vom Prüfgerät, meist 500–525 V</span>
              </div>

              <div className={styles.messfeld} {...feld("ableit")}>
                <label htmlFor="ableit">
                  {klasse === 1 ? "Ersatzableitstrom" : "Berührungsstrom"}
                </label>
                <div className={styles.eingabe}>
                  <Input
                    id="ableit"
                    inputMode="decimal"
                    className={styles.zahl}
                    value={ableit}
                    onChange={(e) => setAbleit(e.target.value)}
                    placeholder="0,01"
                  />
                  <span className={styles.einheit}>mA</span>
                </div>
                <span className={styles.grenze}>
                  Grenzwert ≤ {String(grenzeAbleit).replace(".", ",")} mA
                </span>
              </div>
            </div>

            {hinweise.length > 0 && (
              <div className={styles.warnung} role="alert">
                <AlertTriangle size={20} />
                <ul>
                  {hinweise.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className={styles.block} {...feld("funktion")}>
            <h2 className={styles.h2}>Funktionsprüfung</h2>
            <label className={styles.haken}>
              <Checkbox checked={funk} onChange={(e) => setFunk(e.target.checked)} />
              <span>Gerät läuft einwandfrei, Schutzeinrichtungen funktionieren</span>
            </label>
          </section>

          <section className={styles.block} {...feld("abschluss")}>
            <h2 className={styles.h2}>Ergebnis</h2>
            <ToggleGroup
              type="single"
              size="lg"
              value={ergebnis}
              onValueChange={(v) => {
                if (!v) return;
                setAngefasst(true);
                setErgebnis(v as "bestanden" | "durchgefallen");
              }}
            >
              <ToggleGroupItem value="bestanden">
                <CheckCircle2 size={18} /> Bestanden
              </ToggleGroupItem>
              <ToggleGroupItem value="durchgefallen">
                <XCircle size={18} /> Durchgefallen
              </ToggleGroupItem>
            </ToggleGroup>
            <div className={styles.zeile3}>
              <label className={styles.messfeld}>
                <span>Prüfdatum</span>
                <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
              </label>
              <label className={styles.messfeld}>
                <span>Prüfer</span>
                <Input value={pruefer} onChange={(e) => setPruefer(e.target.value)} placeholder="Name" />
              </label>
            </div>
            <label className={styles.messfeld}>
              <span>Bemerkungen</span>
              <Textarea rows={2} value={bemerkung} onChange={(e) => setBemerkung(e.target.value)} />
            </label>
          </section>

          <div className={styles.leiste}>
            {!darfAbschliessen && ergebnis === "bestanden" && (
              <span className={styles.leisteHinweis}>
                {hartDurchgefallen
                  ? "Werte außerhalb der Grenzen – Ergebnis „Durchgefallen“ wählen."
                  : "Zum Abschließen bitte Sicht- und Funktionsprüfung abhaken und alle Messwerte eintragen."}
              </span>
            )}
            <Button type="submit" size="lg" disabled={!darfAbschliessen}>
              Prüfung abschließen
            </Button>
          </div>
        </form>

        <aside className={styles.rechts}>
          <PruefAnleitung schutzklasse={klasse} aktiv={aktiv} onWaehle={setAktiv} />
        </aside>
      </div>

      <Dialog open={abschluss} onOpenChange={setAbschluss}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Wo liegt das Gerät jetzt?</DialogTitle>
            <DialogDescription>
              Wähle den Container, in dem das Gerät nach der Prüfung gelagert wird.
            </DialogDescription>
          </DialogHeader>
          <div className={styles.dialogFeld}>
            <Select value={lagerort} onValueChange={setLagerort}>
              <SelectTrigger>
                <SelectValue placeholder="Container wählen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={KEIN_CONTAINER}>Kein Container</SelectItem>
                {container.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {ergebnis === "bestanden" ? (
              <p className={styles.dialogText}>
                Nächste Prüfung: <strong>{formatDatum(naechstePruefung(datum, g.pruefintervall))}</strong>
              </p>
            ) : (
              <p className={styles.dialogText}>
                Das Gerät ist durchgefallen und bleibt bis zur Nachprüfung als fällig markiert.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setAbschluss(false)}>
              Zurück
            </Button>
            <Button size="lg" disabled={speichern.isPending} onClick={() => speichern.mutate()}>
              {speichern.isPending ? "Speichert …" : "Prüfung speichern"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
