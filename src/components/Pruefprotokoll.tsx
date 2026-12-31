import { Fragment } from "react";
import styles from "./Pruefprotokoll.module.css";
import { formatDatum } from "../helpers/pruefStatus";
import { alsOhm, beurteilen, fuerGeraet, Grenzwerte, merkmaleVon, standDerPruefung } from "../helpers/grenzwerte";
import { PRUEFARTEN, stromName, VERFAHREN } from "../helpers/pruefangaben";
import { komma } from "../helpers/zahl";
import { naechstePruefung } from "../helpers/naechstePruefung";
import { mitFi, zusatzzeile, type SeitenEintrag } from "../helpers/protokollSeiten";
import { Firmenkopf, hatFirmenkopf } from "./Firmenkopf";
import type { Firma } from "../helpers/useEinstellungen";
import type { Betriebsmittel, Kunde, Pruefung } from "../helpers/dbTypes";

export type ProtokollKopf = {
  auftragNr: string;
  pruefer: string;
  pruefgeraet: string;
};

export type ProtokollEintrag = {
  geraet: Betriebsmittel;
  pruefung: Pruefung | null;
};

type Props = {
  /** Briefkopf des Prüfers; ohne Angaben entfällt er. */
  firma: Firma;
  /** Kundendaten für den Kopf auf Seite 1 */
  kunde: Kunde | undefined;
  eintraege: SeitenEintrag[];
  /** Alle Geräte des Protokolls: Titel und Norm auf Seite 1 gelten für alle */
  alle: ProtokollEintrag[];
  kopf: ProtokollKopf;
  /** Für Geräte ohne Prüfung; sonst gelten die Werte, die bei der Prüfung galten. */
  grenzwerte: Grenzwerte;
  seite: number;
  seiten: number;
  /** Unterschrift nur auf der letzten Seite des Protokolls */
  letzteSeite: boolean;
  /** Wer geprüft hat, laut den Prüfungen; leer = Angabe aus dem Formular */
  pruefer: string;
};

type Urteil = "ok" | "mangel" | "offen" | "nichtErfasst" | "nichtBestaetigt";

const Marke = ({ urteil }: { urteil: Urteil }) => {
  if (urteil === "ok") return <span className={styles.ok}>✓ Richtig</span>;
  if (urteil === "mangel") return <span className={styles.mangel}>✕ Mangel</span>;
  if (urteil === "nichtErfasst") return <span className={styles.nichtErfasst}>nicht erfasst</span>;
  if (urteil === "nichtBestaetigt") return <span className={styles.mangel}>nicht bestätigt</span>;
  return <span className={styles.offen}>☐ Richtig ☐ Mangel</span>;
};

const Messzelle = ({
  titel,
  bedingung,
  grenze,
  wert,
  urteil,
}: {
  titel: string;
  bedingung?: string;
  grenze?: string;
  wert?: string;
  urteil: Urteil;
}) => (
  <div className={styles.zelle}>
    <div className={styles.zelleTitel}>{titel}</div>
    <div className={styles.messzeile}>
      <span className={styles.grenze}>{grenze ?? ""}</span>
      <span className={styles.wert}>{wert ?? ""}</span>
    </div>
    <div className={styles.messzeile}>
      <Marke urteil={urteil} />
      {wert && bedingung && <span className={styles.bedingung}>{bedingung}</span>}
    </div>
  </div>
);

function Block({ geraet: g, pruefung: p, grenzwerte }: ProtokollEintrag & { grenzwerte: Grenzwerte }) {
  const { merkmale, grenzen } = p
    ? standDerPruefung(p, g)
    : { merkmale: merkmaleVon(g), grenzen: fuerGeraet(grenzwerte, merkmaleVon(g)) };
  const { klasse } = merkmale;

  const sicht: Urteil = p?.sichtpruefung == null ? "offen" : p.sichtpruefung ? "ok" : "mangel";
  // Bei älteren Prüfungen wurde die Funktionsprüfung oft nicht festgehalten.
  const funktion: Urteil = !p ? "offen" : p.funktionspruefung == null ? "nichtErfasst" : p.funktionspruefung ? "ok" : "nichtBestaetigt";
  const sl = p?.schutzleiterwiderstand ?? null;
  const iso = p?.isolationswiderstand ?? null;
  const ableit = p?.ersatzableitstrom ?? null;

  const urteile = beurteilen(grenzen, { sl, iso, ableit, fi: p?.fi_zeit });
  const leitung = [
    merkmale.laenge && `${komma(merkmale.laenge)} m`,
    merkmale.querschnitt && `${komma(merkmale.querschnitt)} mm²`,
  ].filter(Boolean).join(" · ");

  const bestanden = p?.ergebnis === "bestanden";
  const gueltigBis = p && bestanden ? naechstePruefung(p.pruefdatum, g.pruefintervall) : null;

  const geraetename = [g.hersteller, g.geraeteart, g.typenbezeichnung].filter(Boolean).join(" · ");

  return (
    <section className={styles.block}>
      <div className={styles.kopfband}>
        <div className={styles.geraetKopf}>
          <span className={styles.id}>{g.etiketten_id}</span>
          <span className={styles.name}>{geraetename || "Ohne Bezeichnung"}</span>
          <span className={styles.klein}>
            {zusatzzeile({ geraet: g, pruefung: p })}
          </span>
        </div>
        <dl className={styles.daten}>
          <dt>Testdatum</dt>
          <dd>{p ? formatDatum(p.pruefdatum) : "–"}</dd>
          <dt>Gültig bis</dt>
          <dd>{gueltigBis ? formatDatum(gueltigBis) : p ? "Nachprüfung" : "–"}</dd>
        </dl>
        <div className={styles.status}>
          <span className={styles.statusLabel}>Status</span>
          <span className={bestanden ? styles.statusGut : p ? styles.statusSchlecht : styles.statusOffen}>
            {bestanden ? "Richtig" : p ? "Nicht bestanden" : "offen"}
          </span>
        </div>
      </div>
      <div className={styles.messraster}>
        <div className={styles.zelle}>
          <div className={styles.pruefzeile}>
            <span className={styles.zelleTitel}>Sichtprüfung</span>
            <Marke urteil={sicht} />
          </div>
          <div className={styles.pruefzeile}>
            <span className={styles.zelleTitel}>Funktion</span>
            <Marke urteil={funktion} />
          </div>
        </div>
        {klasse === 1 && (
          <Messzelle
            titel="Schutzleiter"
            bedingung={leitung || undefined}
            grenze={`≤ ${alsOhm(grenzen.sl)} Ω`}
            wert={sl === null ? undefined : `${komma(sl)} Ω`}
            urteil={urteile.sl}
          />
        )}
        <Messzelle
          titel="Isolation"
          bedingung={p?.pruefspannung ? `Um = ${komma(p.pruefspannung)} V` : undefined}
          grenze={`≥ ${komma(grenzen.iso)} MΩ`}
          wert={iso === null ? undefined : iso >= 200 ? "R > 200 MΩ" : `${komma(iso)} MΩ`}
          urteil={urteile.iso}
        />
        {klasse !== 3 && (
          <Messzelle
            titel={stromName(klasse)}
            bedingung={ableit !== null ? VERFAHREN[p?.messverfahren ?? "ersatz"] : undefined}
            grenze={`≤ ${komma(grenzen.ableit)} mA`}
            wert={ableit === null ? undefined : `${komma(ableit)} mA`}
            urteil={urteile.ableit}
          />
        )}
        {mitFi({ geraet: g, pruefung: p }) && (
          <Messzelle
            titel="FI-Auslösung"
            bedingung={merkmale.fiStrom ? `bei ${komma(merkmale.fiStrom)} mA` : undefined}
            grenze={`≤ ${komma(grenzen.fi)} ms`}
            wert={p?.fi_zeit == null ? undefined : `${komma(p.fi_zeit)} ms`}
            urteil={p && p.fi_zeit == null ? "nichtErfasst" : urteile.fi}
          />
        )}
      </div>
      {p?.bemerkungen && (
        <div className={styles.kommentar}>
          <span>Kommentar: {p.bemerkungen}</span>
        </div>
      )}
    </section>
  );
}

const normenVon = (eintraege: ProtokollEintrag[]) =>
  [...new Set(eintraege.map((e) => PRUEFARTEN[e.pruefung?.pruefart ?? "wiederholung"].norm))].join(" und ");

function Kundendaten({ kunde, auftragNr }: { kunde: Kunde; auftragNr: string }) {
  const zeilen = [
    kunde.anschrift?.split("\n").map((z) => z.trim()).filter(Boolean).join(", "),
    [
      kunde.ansprechpartner && `Ansprechpartner: ${kunde.ansprechpartner}`,
      kunde.telefon && `Tel. ${kunde.telefon}`,
      kunde.email,
    ].filter(Boolean).join(" · "),
  ].filter(Boolean);
  return (
    <div className={`${styles.kunde} ${kunde.logo ? styles.mitLogo : ""}`}>
      <span>Kunde:</span>
      {kunde.logo && <img src={kunde.logo} alt="" className={styles.logo} />}
      <div>
        <strong>{kunde.name}</strong>
        {zeilen.map((z) => (
          <div key={z}>{z}</div>
        ))}
      </div>
      <div className={styles.nummern}>
        {kunde.kunden_nr && <div>Kunden-Nr. {kunde.kunden_nr}</div>}
        {auftragNr && <div>Auftrags-Nr. {auftragNr}</div>}
      </div>
    </div>
  );
}

export function Pruefprotokoll({ firma, kunde, eintraege, alle, kopf, grenzwerte, seite, seiten, letzteSeite, pruefer }: Props) {
  const ohnePruefgeraet = alle.some((e) => !e.pruefung?.pruefgeraet);
  return (
    <article className={`${styles.blatt} ${letzteSeite ? styles.letzte : ""}`}>
      <div className={`${styles.kopf} ${seite > 1 ? styles.unsichtbar : ""}`} aria-hidden={seite > 1}>
        {seite === 1 && hatFirmenkopf(firma) && <Firmenkopf firma={firma} />}
        <h1 className={styles.titel}>Prüfbericht der elektrischen Geräte / Maschinen</h1>
        <p className={styles.untertitel}>
          Prüfung ortsveränderlicher elektrischer Betriebsmittel nach DGUV Vorschrift 3 und {normenVon(alle)}
          {kopf.pruefgeraet && ohnePruefgeraet && (
            <>
              <br />
              Prüfgerät: {kopf.pruefgeraet}
            </>
          )}
        </p>
        {kunde && <Kundendaten kunde={kunde} auftragNr={kopf.auftragNr} />}
      </div>

      <div className={styles.liste}>
        {!eintraege[0].neuerStandort && (
          <div className={`${styles.standort} ${styles.unsichtbar}`} aria-hidden>
            Standort
          </div>
        )}
        {eintraege.map(({ neuerStandort, ...e }) => (
          <Fragment key={e.geraet.id}>
            {neuerStandort && (
              <div className={styles.standort}>
                <strong>Standort:</strong> {neuerStandort}
              </div>
            )}
            <Block {...e} grenzwerte={grenzwerte} />
          </Fragment>
        ))}
      </div>

      <footer className={styles.fuss}>
        {letzteSeite && (
          <div className={styles.unterschriften}>
            <div>
              <span>Prüfer:</span>
              <strong>{pruefer || kopf.pruefer || " "}</strong>
            </div>
            <div>
              <span>Unterschrift Prüfer:</span>
            </div>
          </div>
        )}
        <div className={styles.seitenzahl}>
          Messungen nach {normenVon(eintraege)} · Seite {seite}/{seiten}
        </div>
      </footer>
    </article>
  );
}
