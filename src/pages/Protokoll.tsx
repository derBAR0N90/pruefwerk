import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, Search } from "lucide-react";
import styles from "./Protokoll.module.css";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Checkbox } from "../components/Checkbox";
import { Skeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import { Pruefprotokoll, ProtokollKopf } from "../components/Pruefprotokoll";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { OrtFilter } from "../components/OrtFilter";
import { daten } from "../helpers/daten";
import { useBetriebsmittelListe } from "../helpers/useBetriebsmittelListe";
import { useKunden } from "../helpers/useKunden";
import { inPaketen } from "../helpers/inPaketen";
import { pfad } from "../helpers/pfad";
import { pruefgeraetText } from "../helpers/pruefangaben";
import { seitenAufteilen } from "../helpers/protokollSeiten";
import { kopfVomKunden } from "../helpers/kopfVomKunden";
import { MitEinstellungen } from "../components/MitEinstellungen";
import type { Einstellungen } from "../helpers/useEinstellungen";
import { useAuswahl } from "./KundeRahmen";
import { pruefStatus } from "../helpers/pruefStatus";
import type { Kunde, Pruefung } from "../helpers/dbTypes";

const KOPF_KEY = "pruefwerk.protokollkopf";

// Prüfer und Prüfgerät kommen aus den Einstellungen (sonst merkt sie sich der Browser), der Rest vom Kunden.
function ladeKopf(kunde: Kunde | null, vorgaben: Einstellungen): ProtokollKopf {
  let gemerkt: Partial<ProtokollKopf> = {};
  try {
    gemerkt = JSON.parse(localStorage.getItem(KOPF_KEY) ?? "{}");
  } catch {
    /* ohne Speicher einfach leer starten */
  }
  return {
    ...(kunde ? kopfVomKunden(kunde) : { kundenNr: "", betreiber: "" }),
    auftragNr: "",
    pruefer: vorgaben.pruefer || gemerkt.pruefer || "",
    pruefgeraet:
      pruefgeraetText({
        pruefgeraet: vorgaben.pruefgeraet,
        pruefgeraet_nr: vorgaben.pruefgeraetNr,
        kalibriert_bis: vorgaben.kalibriertBis,
      }) ||
      gemerkt.pruefgeraet ||
      "",
  };
}

export default function Protokoll() {
  return <MitEinstellungen>{(e) => <ProtokollSeite vorgaben={e} />}</MitEinstellungen>;
}

function ProtokollSeite({ vorgaben }: { vorgaben: Einstellungen }) {
  const [params] = useSearchParams();
  const { kunde, kunden } = useAuswahl();
  const alleKunden = useKunden().data;
  const liste = useBetriebsmittelListe(kunde?.id ?? null);
  const kundenName = useMemo(() => new Map(kunden.map((k) => [k.id, k.name])), [kunden]);

  const vorgabe = (params.get("ids") ?? "").split(",").filter(Boolean);
  const [gewaehlt, setGewaehlt] = useState<string[]>(vorgabe);
  const [vorschau, setVorschau] = useState(vorgabe.length > 0);
  const [suche, setSuche] = useState("");
  const ortParam = params.get("ort");
  const [ortFilter, setOrtFilter] = useState(ortParam ?? "alle");
  const [ansicht, setAnsicht] = useState<"alle" | "faellig">("alle");
  const [kopf, setKopf] = useState<ProtokollKopf>(() => ladeKopf(kunde, vorgaben));

  // Aus der Orte-Seite: alle Geräte dieses Orts gleich vorwählen
  const [ortVorgewaehlt, setOrtVorgewaehlt] = useState(false);
  useEffect(() => {
    if (!ortParam || ortVorgewaehlt || !liste.data) return;
    setGewaehlt(liste.data.filter((g) => g.container_id === ortParam).map((g) => g.id));
    setOrtVorgewaehlt(true);
  }, [ortParam, ortVorgewaehlt, liste.data]);

  useEffect(() => {
    try {
      localStorage.setItem(KOPF_KEY, JSON.stringify({ pruefer: kopf.pruefer, pruefgeraet: kopf.pruefgeraet }));
    } catch {
      /* egal */
    }
  }, [kopf.pruefer, kopf.pruefgeraet]);

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return (liste.data ?? []).filter((g) => {
      if (!kundenName.has(g.kunde_id)) return false;
      if (ortFilter !== "alle" && g.container_id !== ortFilter) return false;
      if (ansicht === "faellig") {
        const t = pruefStatus(g.naechste_pruefung).tone;
        if (t !== "ueberfaellig" && t !== "bald") return false;
      }
      if (!q) return true;
      return [g.etiketten_id, g.geraeteart, g.hersteller, !kunde && kundenName.get(g.kunde_id)]
        .filter(Boolean)
        .some((t) => String(t).toLowerCase().includes(q));
    });
  }, [liste.data, kundenName, kunde, suche, ortFilter, ansicht]);

  const auswahl = useMemo(
    () => (liste.data ?? []).filter((g) => gewaehlt.includes(g.id)),
    [liste.data, gewaehlt],
  );

  const umschalten = (id: string) =>
    setGewaehlt((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : [...alt, id]));

  const alleSichtbarGewaehlt =
    gefiltert.length > 0 && gefiltert.every((g) => gewaehlt.includes(g.id));

  const sichtbarAlle = () =>
    setGewaehlt((alt) => {
      const ids = gefiltert.map((g) => g.id);
      return alleSichtbarGewaehlt
        ? alt.filter((x) => !ids.includes(x))
        : Array.from(new Set([...alt, ...ids]));
    });

  // Je Gerät die neueste Prüfung holen
  const pruefungen = useQuery({
    queryKey: ["protokoll-pruefungen", [...gewaehlt].sort().join(",")],
    enabled: vorschau && gewaehlt.length > 0,
    // Immer frisch laden: Ein Protokoll darf nie eine überholte Prüfung zeigen.
    gcTime: 0,
    queryFn: async () => {
      const alle = await inPaketen(gewaehlt, 50, (ids) =>
        daten.selectAlle<Pruefung>(
          "pruefungen",
          `select=*&betriebsmittel_id=in.(${ids.join(",")})&order=pruefdatum.desc,created_at.desc,id.asc`,
        ),
      );
      const proGeraet = new Map<string, Pruefung>();
      alle.forEach((p) => {
        if (!proGeraet.has(p.betriebsmittel_id)) proGeraet.set(p.betriebsmittel_id, p);
      });
      return proGeraet;
    },
  });

  const seiten = useMemo(
    () =>
      pruefungen.data
        ? seitenAufteilen(
            auswahl.map((g) => ({ geraet: g, pruefung: pruefungen.data.get(g.id) ?? null })),
            (alleKunden ?? []).map((k) => k.id),
          )
        : [],
    [auswahl, pruefungen.data, alleKunden],
  );

  // Ohne gewählten Kunden: Nummer und Anschrift kommen je Blatt vom Kunden des Geräts.
  const kopfFuer = (kundeId: string): ProtokollKopf => {
    const k = kunde ? null : alleKunden?.find((x) => x.id === kundeId);
    return k ? { ...kopf, ...kopfVomKunden(k) } : kopf;
  };

  if (vorschau) {
    return (
      <div className={styles.vorschau}>
        <title>{`Prüfprotokolle ${kunde?.name ?? ""} – PrüfWerk`}</title>
        <div className={styles.leiste}>
          <Button variant="outline" size="lg" onClick={() => setVorschau(false)}>
            <ArrowLeft size={18} /> Zurück zur Auswahl
          </Button>
          <span className={styles.leisteText}>
            {auswahl.length} {auswahl.length === 1 ? "Gerät" : "Geräte"} auf {seiten.length}{" "}
            {seiten.length === 1 ? "Seite" : "Seiten"} · A4 hoch, 10 mm Rand
          </span>
          <Button size="lg" onClick={() => window.print()} disabled={pruefungen.isLoading}>
            <Printer size={20} /> Drucken / als PDF speichern
          </Button>
        </div>
        {(liste.isLoading || pruefungen.isLoading) && (
          <Skeleton style={{ height: "30rem", maxWidth: "210mm", margin: "0 auto" }} />
        )}
        {pruefungen.isError && (
          <p className={styles.fehler}>
            Prüfungen konnten nicht geladen werden: {pruefungen.error.message}
          </p>
        )}
        {seiten.map((s) => (
          <Pruefprotokoll
            key={`${s.kundeId}-${s.seite}`}
            standort={s.standort}
            eintraege={s.eintraege}
            kopf={kopfFuer(s.kundeId)}
            grenzwerte={vorgaben.grenzwerte}
            seite={s.seite}
            seiten={s.seiten}
            letzteSeite={s.letzte}
            pruefer={s.pruefer}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.seite}>
      <title>{`Prüfprotokolle ${kunde?.name ?? ""} – PrüfWerk`}</title>
      <div className={styles.kopfzeile}>
        <div>
          <h1 className={styles.titel}>Prüfprotokolle</h1>
          <p className={styles.untertitel}>
            {kunde?.name ?? "Alle Kunden"} · Geräte auswählen – es zählt die letzte Prüfung. Bis zu 8 Geräte pro
            A4-Seite, nach {kunde ? "Orten" : "Kunden und Orten"} getrennt.
          </p>
        </div>
      </div>

      <section className={styles.kopfKarte}>
        <h2 className={styles.h2}>Angaben auf dem Protokoll</h2>
        {!kunde && (
          <p className={styles.kopfText}>
            Kundennummer und Anschrift kommen automatisch vom jeweiligen Kunden. Für eine Auftragsnummer
            wähle im Menü zuerst den Kunden.
          </p>
        )}
        <div className={styles.kopfRaster}>
          {kunde && (
            <>
              <label className={styles.feld}>
                <span>Kunden-Nr.</span>
                <Input
                  value={kopf.kundenNr}
                  onChange={(e) => setKopf({ ...kopf, kundenNr: e.target.value })}
                />
              </label>
              <label className={styles.feld}>
                <span>Auftrags-Nr.</span>
                <Input
                  value={kopf.auftragNr}
                  onChange={(e) => setKopf({ ...kopf, auftragNr: e.target.value })}
                  placeholder="z. B. 08/2026"
                />
              </label>
              <label className={styles.feld}>
                <span>Betreiber / Auftraggeber (Name, Anschrift)</span>
                <Input
                  value={kopf.betreiber}
                  onChange={(e) => setKopf({ ...kopf, betreiber: e.target.value })}
                  placeholder="z. B. Mustermann Bau GmbH, Musterstraße 1, 12345 Musterstadt"
                />
              </label>
            </>
          )}
          <label className={styles.feld}>
            <span>Prüfer (falls bei der Prüfung nicht eingetragen)</span>
            <Input
              value={kopf.pruefer}
              onChange={(e) => setKopf({ ...kopf, pruefer: e.target.value })}
              placeholder="Name der Elektrofachkraft"
            />
          </label>
          <label className={styles.feld}>
            <span>Prüfgerät (falls bei der Prüfung nicht eingetragen)</span>
            <Input
              value={kopf.pruefgeraet}
              onChange={(e) => setKopf({ ...kopf, pruefgeraet: e.target.value })}
              placeholder="z. B. Gossen Metrawatt Profitest, SN 123456"
            />
          </label>
        </div>
      </section>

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
        <ToggleGroup
          type="single"
          size="lg"
          value={ansicht}
          onValueChange={(v) => v && setAnsicht(v as "alle" | "faellig")}
        >
          <ToggleGroupItem value="alle">Alle</ToggleGroupItem>
          <ToggleGroupItem value="faellig">Fällig</ToggleGroupItem>
        </ToggleGroup>
        <Button variant="outline" size="lg" onClick={sichtbarAlle} disabled={gefiltert.length === 0}>
          {alleSichtbarGewaehlt ? "Sichtbare abwählen" : `Alle ${gefiltert.length} wählen`}
        </Button>
      </div>

      <div className={styles.liste}>
        {liste.isLoading &&
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} style={{ height: "4rem", margin: "0.5rem" }} />
          ))}
        {liste.data && gefiltert.length === 0 && (
          <p className={styles.leer}>Keine Geräte gefunden.</p>
        )}
        {gefiltert.map((g) => (
          <label
            key={g.id}
            className={`${styles.zeile} ${gewaehlt.includes(g.id) ? styles.gewaehlt : ""}`}
          >
            <Checkbox checked={gewaehlt.includes(g.id)} onChange={() => umschalten(g.id)} />
            <div className={styles.haupt}>
              <span className={styles.nummer}>{g.etiketten_id}</span>
              <span className={styles.name}>
                {[g.hersteller, g.geraeteart].filter(Boolean).join(" ") || "Ohne Bezeichnung"}
              </span>
              {!kunde && <span className={styles.kundeSchmal}>{kundenName.get(g.kunde_id)}</span>}
            </div>
            <span className={styles.container}>
              {g.containers?.name ?? "–"}
              {!kunde && <span className={styles.kunde}>{kundenName.get(g.kunde_id)}</span>}
            </span>
            <StatusBadge naechste={g.naechste_pruefung} />
          </label>
        ))}
      </div>

      <div className={styles.fussleiste}>
        <Link to={pfad("geraete", kunde?.id)} className={styles.zurueck}>
          <ArrowLeft size={18} /> Geräte
        </Link>
        <span>
          <strong>{gewaehlt.length}</strong> ausgewählt
        </span>
        <Button
          size="lg"
          disabled={gewaehlt.length === 0}
          onClick={() => setVorschau(true)}
        >
          <Printer size={20} /> Protokolle ansehen
        </Button>
      </div>
    </div>
  );
}
