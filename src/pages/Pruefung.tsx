import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Select } from "../components/Select";
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";
import { heuteIso } from "../helpers/heuteIso";
import { naechstePruefung } from "../helpers/naechstePruefung";
import { formatDatum } from "../helpers/pruefStatus";
import { useOrte } from "../helpers/useOrte";
import type { Einstellungen } from "../helpers/useEinstellungen";
import { MitEinstellungen } from "../components/MitEinstellungen";
import { alsOhm, beurteilen, fuerGeraet, grenzwerteFesthalten, Merkmale, merkmaleVon } from "../helpers/grenzwerte";
import { Messverfahren, Pruefart, PRUEFARTEN, ROEMISCH, stromName, VERFAHREN } from "../helpers/pruefangaben";
import { komma, zahl } from "../helpers/zahl";
import { useGeraet } from "../helpers/useGeraet";

const KEIN_ORT = "__keiner";
const PRUEFER_KEY = "pruefwerk.pruefer";

function gespeicherterPruefer(): string {
  try {
    return localStorage.getItem(PRUEFER_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function Pruefung() {
  return <MitEinstellungen>{(e) => <PruefungSeite vorgaben={e} />}</MitEinstellungen>;
}

function PruefungSeite({ vorgaben }: { vorgaben: Einstellungen }) {
  const { geraetId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const geraet = useGeraet(geraetId);
  const orte = useOrte(geraet.data?.kunde_id);

  const [aktiv, setAktiv] = useState<SchrittId>("start");
  const [sicht, setSicht] = useState(false);
  const [funk, setFunk] = useState(false);
  const [sl, setSl] = useState("");
  const [iso, setIso] = useState("");
  const [spannung, setSpannung] = useState(komma(vorgaben.pruefspannung));
  const [ableit, setAbleit] = useState("");
  const [verfahren, setVerfahren] = useState<Messverfahren>("ersatz");
  const [fi, setFi] = useState("");
  const [pruefart, setPruefart] = useState<Pruefart>("wiederholung");
  const [laenge, setLaenge] = useState("");
  const [querschnitt, setQuerschnitt] = useState("");
  const [pruefgeraet, setPruefgeraet] = useState(vorgaben.pruefgeraet);
  const [pruefgeraetNr, setPruefgeraetNr] = useState(vorgaben.pruefgeraetNr);
  const [kalibriertBis, setKalibriertBis] = useState(vorgaben.kalibriertBis);
  const [datum, setDatum] = useState(heuteIso());
  const [pruefer, setPruefer] = useState(vorgaben.pruefer || gespeicherterPruefer());
  const [bemerkung, setBemerkung] = useState("");
  const [ergebnis, setErgebnis] = useState<"bestanden" | "durchgefallen">("bestanden");
  const [angefasst, setAngefasst] = useState(false);
  const [abschluss, setAbschluss] = useState(false);
  const [lagerort, setLagerort] = useState(KEIN_ORT);

  const g = geraet.data;
  const amGeraet: Merkmale = g ? merkmaleVon(g) : { klasse: 1 };
  const { klasse } = amGeraet;
  const mitFi = !!amGeraet.fiStrom;

  useEffect(() => {
    if (!g) return;
    setLagerort(g.container_id ?? KEIN_ORT);
    setLaenge(amGeraet.laenge ? komma(amGeraet.laenge) : "");
    setQuerschnitt(amGeraet.querschnitt ? komma(amGeraet.querschnitt) : "");
  }, [g?.id]);

  const werte = {
    sl: zahl(sl),
    iso: zahl(iso),
    ableit: zahl(ableit),
    fi: zahl(fi),
  };
  const leitungGueltig = [laenge, querschnitt].every((s) => !s.trim() || (zahl(s) ?? 0) > 0);
  const merkmale: Merkmale = {
    ...amGeraet,
    laenge: leitungGueltig ? zahl(laenge) : null,
    querschnitt: leitungGueltig ? zahl(querschnitt) : null,
  };
  // Beim Öffnen festgehalten: Mitten in der Prüfung ändern sich die Grenzwerte nicht mehr.
  const [grenzwerte] = useState(vorgaben.grenzwerte);
  const grenzen = fuerGeraet(grenzwerte, merkmale);
  const urteile = beurteilen(grenzen, werte);

  const hinweise = useMemo(() => {
    const h: string[] = [];
    if (klasse === 1 && werte.sl !== null) {
      if (urteile.sl === "mangel")
        h.push(
          `Schutzleiterwiderstand über ${alsOhm(grenzen.sl)} Ω.` +
            (!merkmale.laenge && werte.sl <= grenzen.slMax
              ? " Ist die Leitung länger als 5 m, trage oben die Länge ein: Dann ist mehr erlaubt."
              : ""),
        );
    }
    if (urteile.iso === "mangel") h.push(`Isolationswiderstand unter ${komma(grenzen.iso)} MΩ.`);
    if (urteile.ableit === "mangel") h.push(`${stromName(klasse)} über ${komma(grenzen.ableit)} mA.`);
    if (mitFi && urteile.fi === "mangel") h.push(`Der FI braucht länger als ${komma(grenzen.fi)} ms.`);
    return h;
  }, [werte.sl, werte.iso, werte.ableit, werte.fi, laenge, querschnitt, klasse, mitFi, grenzwerte]);

  const hartDurchgefallen =
    (klasse === 1 && urteile.sl === "mangel") ||
    urteile.iso === "mangel" ||
    (klasse !== 3 && urteile.ableit === "mangel") ||
    (mitFi && urteile.fi === "mangel");

  useEffect(() => {
    if (!angefasst) setErgebnis(hartDurchgefallen ? "durchgefallen" : "bestanden");
  }, [hartDurchgefallen, angefasst]);

  const vollstaendig =
    sicht &&
    funk &&
    werte.iso !== null &&
    (klasse === 3 || werte.ableit !== null) &&
    (klasse !== 1 || werte.sl !== null) &&
    (!mitFi || werte.fi !== null);
  const darfAbschliessen =
    leitungGueltig && (ergebnis === "durchgefallen" || (vollstaendig && !hartDurchgefallen));
  const kalibrierungAbgelaufen = !!kalibriertBis && !!datum && kalibriertBis < datum;

  const speichern = useMutation({
    mutationFn: async () => {
      if (!g) return;
      const bestanden = ergebnis === "bestanden";
      await daten.insert("pruefungen", {
        betriebsmittel_id: g.id,
        etiketten_id: g.etiketten_id,
        geraete_name: g.geraeteart,
        schutzklasse: klasse,
        schutzleiterwiderstand: klasse === 1 ? werte.sl : null,
        isolationswiderstand: werte.iso,
        pruefspannung: zahl(spannung),
        ersatzableitstrom: klasse === 3 ? null : werte.ableit,
        messverfahren: klasse === 3 || werte.ableit === null ? null : verfahren,
        fi_zeit: mitFi ? werte.fi : null,
        pruefart,
        pruefgeraet: pruefgeraet.trim() || null,
        pruefgeraet_nr: pruefgeraetNr.trim() || null,
        kalibriert_bis: kalibriertBis || null,
        pruefdatum: datum,
        ergebnis,
        pruefer: pruefer.trim() || null,
        sichtpruefung: sicht,
        funktionspruefung: funk,
        bemerkungen: bemerkung.trim() || null,
        grenzwerte: grenzwerteFesthalten(grenzwerte, merkmale),
      });
      await daten.update("betriebsmittel", `id=eq.${g.id}`, {
        letzte_pruefung: datum,
        naechste_pruefung: bestanden ? naechstePruefung(datum, g.pruefintervall) : datum,
        letztes_ergebnis: ergebnis,
        container_id: lagerort === KEIN_ORT ? null : lagerort,
        ...(klasse === 1 && { leitungslaenge: merkmale.laenge, querschnitt: merkmale.querschnitt }),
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
              <Badge variant="secondary">Schutzklasse {ROEMISCH[klasse]}</Badge>
              <Badge variant="outline">{g.containers?.name ?? "Kein Ort"}</Badge>
              <span className={styles.letzte}>
                Letzte Prüfung: {formatDatum(g.letzte_pruefung)}
              </span>
            </div>
          </div>

          <section className={styles.block} {...feld("start")}>
            <h2 className={styles.h2}>Angaben zur Prüfung</h2>
            <ToggleGroup
              type="single"
              size="lg"
              aria-label="Art der Prüfung"
              value={pruefart}
              onValueChange={(v) => v && setPruefart(v as Pruefart)}
            >
              <ToggleGroupItem value="wiederholung">Wiederkehrend</ToggleGroupItem>
              <ToggleGroupItem value="reparatur">Nach Reparatur</ToggleGroupItem>
            </ToggleGroup>
            <div className={styles.zeile3}>
              {klasse === 1 && (
                <>
                  <label className={styles.messfeld}>
                    <span>Leitungslänge (m)</span>
                    <Input inputMode="decimal" value={laenge} onChange={(e) => setLaenge(e.target.value)} placeholder="leer = bis 5 m" />
                  </label>
                  <label className={styles.messfeld}>
                    <span>Querschnitt (mm²)</span>
                    <Input inputMode="decimal" value={querschnitt} onChange={(e) => setQuerschnitt(e.target.value)} placeholder="z. B. 1,5" />
                  </label>
                </>
              )}
              <label className={styles.messfeld}>
                <span>Prüfgerät</span>
                <Input value={pruefgeraet} onChange={(e) => setPruefgeraet(e.target.value)} placeholder="Hersteller, Typ" />
              </label>
              <label className={styles.messfeld}>
                <span>Seriennummer des Prüfgeräts</span>
                <Input value={pruefgeraetNr} onChange={(e) => setPruefgeraetNr(e.target.value)} />
              </label>
              <label className={styles.messfeld}>
                <span>Kalibriert bis</span>
                <Input type="date" value={kalibriertBis} onChange={(e) => setKalibriertBis(e.target.value)} />
              </label>
            </div>
            {(!leitungGueltig || kalibrierungAbgelaufen) && (
              <div className={styles.warnung} role="alert">
                <AlertTriangle size={20} />
                <ul>
                  {!leitungGueltig && <li>Länge und Querschnitt müssen Zahlen größer als 0 sein.</li>}
                  {kalibrierungAbgelaufen && <li>Die Kalibrierung des Prüfgeräts ist am Prüfdatum abgelaufen.</li>}
                </ul>
              </div>
            )}
          </section>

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
                  <span className={styles.grenze}>
                    Grenzwert ≤ {alsOhm(grenzen.sl)} Ω
                    {merkmale.laenge ? ` bei ${komma(merkmale.laenge)} m` : " bis 5 m"}
                  </span>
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
                  <span className={styles.grenze}>Grenzwert ≥ {komma(grenzen.iso)} MΩ</span>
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

              {klasse !== 3 && (
              <div className={styles.messfeld} {...feld("ableit")}>
                <label htmlFor="ableit">{stromName(klasse)}</label>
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
                  Grenzwert ≤ {komma(grenzen.ableit)} mA
                </span>
                <Select
                  aria-label="Messverfahren"
                  value={verfahren}
                  onValueChange={(v) => setVerfahren(v as Messverfahren)}
                >
                  {(Object.keys(VERFAHREN) as Messverfahren[])
                    .filter((v) => klasse === 1 || v !== "differenz")
                    .map((v) => (
                      <option key={v} value={v}>
                        {VERFAHREN[v]}
                      </option>
                    ))}
                </Select>
              </div>
              )}

              {mitFi && (
                <div className={styles.messfeld} {...feld("fi")}>
                  <label htmlFor="fi">FI-Auslösezeit</label>
                  <div className={styles.eingabe}>
                    <Input
                      id="fi"
                      inputMode="decimal"
                      className={styles.zahl}
                      value={fi}
                      onChange={(e) => setFi(e.target.value)}
                      placeholder="25"
                    />
                    <span className={styles.einheit}>ms</span>
                  </div>
                  <span className={styles.grenze}>
                    Grenzwert ≤ {komma(grenzen.fi)} ms bei {komma(amGeraet.fiStrom!)} mA
                  </span>
                </div>
              )}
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
          <PruefAnleitung schutzklasse={klasse} mitFi={mitFi} norm={PRUEFARTEN[pruefart].norm} grenzen={grenzen} aktiv={aktiv} onWaehle={setAktiv} />
        </aside>
      </div>

      <Dialog open={abschluss} onOpenChange={setAbschluss}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Wo liegt das Gerät jetzt?</DialogTitle>
            <DialogDescription>
              Wähle den Ort, an dem das Gerät nach der Prüfung gelagert wird.
            </DialogDescription>
          </DialogHeader>
          <div className={styles.dialogFeld}>
            <Select aria-label="Ort" value={lagerort} onValueChange={setLagerort}>
              <option value={KEIN_ORT}>Kein Ort</option>
              {orte.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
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
