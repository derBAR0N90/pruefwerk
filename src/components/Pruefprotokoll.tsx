import styles from "./Pruefprotokoll.module.css";
import { formatDatum } from "../helpers/pruefStatus";
import { alsOhm, beurteilen, fuerGeraet, Grenzwerte, merkmaleVon, standDerPruefung } from "../helpers/grenzwerte";
import { pruefgeraetText, PRUEFARTEN, ROEMISCH, stromName, VERFAHREN } from "../helpers/pruefangaben";
import { komma } from "../helpers/zahl";
import { naechstePruefung } from "../helpers/naechstePruefung";
import type { Betriebsmittel, Pruefung } from "../helpers/dbTypes";

export type ProtokollKopf = {
  kundenNr: string;
  auftragNr: string;
  betreiber: string;
  pruefer: string;
  pruefgeraet: string;
};

export type ProtokollEintrag = {
  geraet: Betriebsmittel;
  pruefung: Pruefung | null;
};

type Props = {
  standort: string;
  eintraege: ProtokollEintrag[];
  kopf: ProtokollKopf;
  /** Für Geräte ohne Prüfung; sonst gelten die Werte, die bei der Prüfung galten. */
  grenzwerte: Grenzwerte;
  seite: number;
  seiten: number;
  /** Unterschrift nur auf der letzten Seite eines Protokolls (je Ort) */
  letzteSeite: boolean;
};

type Urteil = "ok" | "mangel" | "offen" | "entfaellt" | "nichtErfasst" | "nichtBestaetigt";

const Marke = ({ urteil }: { urteil: Urteil }) => {
  if (urteil === "ok") return <span className={styles.ok}>✓ Richtig</span>;
  if (urteil === "mangel") return <span className={styles.mangel}>✕ Mangel</span>;
  if (urteil === "entfaellt") return <span className={styles.entfaellt}>entfällt</span>;
  if (urteil === "nichtErfasst") return <span className={styles.entfaellt}>nicht erfasst</span>;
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
  <div className={`${styles.zelle} ${urteil === "entfaellt" ? styles.zelleLeer : ""}`}>
    <div className={styles.zelleTitel}>{titel}</div>
    <div className={styles.bedingung}>{bedingung ?? "\u00a0"}</div>
    <div className={styles.messzeile}>
      <span className={styles.grenze}>{grenze ?? ""}</span>
      <span className={styles.wert}>{wert ?? ""}</span>
    </div>
    <Marke urteil={urteil} />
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
  const mitFi = !!merkmale.fiStrom || p?.fi_zeit != null;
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
            {[
              `Schutzklasse ${ROEMISCH[klasse]}`,
              merkmale.heizleistung && `Heizleistung ${komma(merkmale.heizleistung)} kW`,
              p?.pruefart && PRUEFARTEN[p.pruefart].name,
              p && pruefgeraetText(p),
            ]
              .filter(Boolean)
              .join(" · ")}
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
      <div className={`${styles.messraster} ${mitFi ? styles.mitFi : ""}`}>
        <div className={styles.zelle}>
          <div className={styles.zelleTitel}>Sichtprüfung</div>
          <Marke urteil={sicht} />
          <div className={styles.zelleTitel}>Funktion</div>
          <Marke urteil={funktion} />
        </div>
        <Messzelle
          titel="Schutzleiter"
          bedingung={klasse === 1 && leitung ? `Leitung ${leitung}` : undefined}
          grenze={klasse === 1 ? `≤ ${alsOhm(grenzen.sl)} Ω` : undefined}
          wert={sl === null || klasse !== 1 ? undefined : `${komma(sl)} Ω`}
          urteil={klasse !== 1 ? "entfaellt" : urteile.sl}
        />
        <Messzelle
          titel="Isolation"
          bedingung={p?.pruefspannung ? `Um = ${komma(p.pruefspannung)} V` : undefined}
          grenze={`≥ ${komma(grenzen.iso)} MΩ`}
          wert={iso === null ? undefined : iso >= 200 ? "R > 200 MΩ" : `${komma(iso)} MΩ`}
          urteil={urteile.iso}
        />
        <Messzelle
          titel={klasse === 3 ? "Ableitstrom" : stromName(klasse)}
          bedingung={klasse !== 3 && ableit !== null ? VERFAHREN[p?.messverfahren ?? "ersatz"] : undefined}
          grenze={klasse === 3 ? undefined : `≤ ${komma(grenzen.ableit)} mA`}
          wert={ableit === null || klasse === 3 ? undefined : `${komma(ableit)} mA`}
          urteil={klasse === 3 ? "entfaellt" : urteile.ableit}
        />
        {mitFi && (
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

export function Pruefprotokoll({ standort, eintraege, kopf, grenzwerte, seite, seiten, letzteSeite }: Props) {
  // Wer geprüft hat, steht bei der Prüfung; die Angabe im Formular füllt nur Lücken.
  const pruefer = [...new Set(eintraege.map((e) => e.pruefung?.pruefer?.trim()).filter(Boolean))].join(", ");
  const normen = [...new Set(eintraege.map((e) => PRUEFARTEN[e.pruefung?.pruefart ?? "wiederholung"].norm))].join(" und ");
  const ohnePruefgeraet = eintraege.some((e) => !e.pruefung?.pruefgeraet);
  return (
    <article className={`${styles.blatt} ${letzteSeite ? styles.letzte : ""}`}>
      <div className={styles.kennung}>
        <div>
          <span>Kunden-Nr.</span>
          <strong>{kopf.kundenNr || " "}</strong>
        </div>
        <div>
          <span>Auftrags-Nr.</span>
          <strong>{kopf.auftragNr || " "}</strong>
        </div>
        <div>
          <span>Geräte / Ort</span>
          <strong>{standort}</strong>
        </div>
      </div>

      <h1 className={styles.titel}>Prüfbericht der elektrischen Geräte / Maschinen</h1>
      <p className={styles.untertitel}>
        Prüfung ortsveränderlicher elektrischer Betriebsmittel nach DGUV Vorschrift 3 und {normen}
        {kopf.pruefgeraet && ohnePruefgeraet ? ` · Prüfgerät: ${kopf.pruefgeraet}` : ""}
      </p>

      <div className={styles.standort}>
        <span>
          <strong>Standort</strong> {standort}
        </span>
        {kopf.betreiber && <span className={styles.betreiber}>{kopf.betreiber}</span>}
        <span>{eintraege.length} Geräte auf dieser Seite</span>
      </div>

      <div className={styles.liste}>
        {eintraege.map((e) => (
          <Block key={e.geraet.id} {...e} grenzwerte={grenzwerte} />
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
          Messungen nach {normen} · Seite {seite}/{seiten}
        </div>
      </footer>
    </article>
  );
}
