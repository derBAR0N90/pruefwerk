import styles from "./Pruefprotokoll.module.css";
import { formatDatum } from "../helpers/pruefStatus";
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
  seite: number;
  seiten: number;
  /** Unterschrift nur auf der letzten Seite eines Protokolls (je Container) */
  letzteSeite: boolean;
};

type Urteil = "ok" | "mangel" | "offen" | "entfaellt";

const komma = (v: number) => String(v).replace(".", ",");

const Marke = ({ urteil }: { urteil: Urteil }) => {
  if (urteil === "ok") return <span className={styles.ok}>✓ Richtig</span>;
  if (urteil === "mangel") return <span className={styles.mangel}>✕ Mangel</span>;
  if (urteil === "entfaellt") return <span className={styles.entfaellt}>entfällt</span>;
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
    {bedingung && <div className={styles.bedingung}>{bedingung}</div>}
    <div className={styles.messzeile}>
      <span className={styles.grenze}>{grenze ?? ""}</span>
      <span className={styles.wert}>{wert ?? ""}</span>
    </div>
    <Marke urteil={urteil} />
  </div>
);

function Block({ geraet: g, pruefung: p }: ProtokollEintrag) {
  const klasse: 1 | 2 = (p?.schutzklasse ?? g.schutzklasse) === 2 ? 2 : 1;
  const grenzeIso = klasse === 1 ? 1 : 2;
  const grenzeAbleit = klasse === 1 ? 3.5 : 0.5;
  const suffix = klasse === 2 ? "-S" : "";

  const sicht: Urteil = p?.sichtpruefung == null ? "offen" : p.sichtpruefung ? "ok" : "mangel";
  const sl = p?.schutzleiterwiderstand ?? null;
  const iso = p?.isolationswiderstand ?? null;
  const ableit = p?.ersatzableitstrom ?? null;

  const slUrteil: Urteil =
    klasse === 2 ? "entfaellt" : sl === null ? "offen" : sl <= 1 ? "ok" : "mangel";
  const isoUrteil: Urteil = iso === null ? "offen" : iso >= grenzeIso ? "ok" : "mangel";
  const ableitUrteil: Urteil = ableit === null ? "offen" : ableit <= grenzeAbleit ? "ok" : "mangel";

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
            Schutzklasse {klasse === 1 ? "I" : "II"}
            {g.seriennummer ? ` · SN ${g.seriennummer}` : ""}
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
        <Messzelle titel="Sichtprüfung" urteil={sicht} />
        <Messzelle
          titel="Schutzleiter"
          bedingung={klasse === 1 ? "200 mA · 5 s" : undefined}
          grenze={klasse === 1 ? "≤ 0,30 Ω" : undefined}
          wert={sl === null || klasse === 2 ? undefined : `${komma(sl)} Ω`}
          urteil={slUrteil}
        />
        <Messzelle
          titel={`Isolation${suffix}`}
          bedingung={`500 V · 2 s${p?.pruefspannung ? ` · Um = ${komma(p.pruefspannung)} V` : ""}`}
          grenze={`≥ ${grenzeIso} MΩ`}
          wert={iso === null ? undefined : iso >= 200 ? "R > 200 MΩ" : `${komma(iso)} MΩ`}
          urteil={isoUrteil}
        />
        <Messzelle
          titel={klasse === 1 ? "Ersatzableitstrom" : "Ersatzableitstrom-S"}
          bedingung="30 V · 2 s · 230 V"
          grenze={`≤ ${komma(grenzeAbleit)} mA`}
          wert={ableit === null ? undefined : `${komma(ableit)} mA`}
          urteil={ableitUrteil}
        />
      </div>
      {p?.bemerkungen && (
        <div className={styles.kommentar}>
          <span>Kommentar: {p.bemerkungen}</span>
        </div>
      )}
    </section>
  );
}

export function Pruefprotokoll({ standort, eintraege, kopf, seite, seiten, letzteSeite }: Props) {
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
          <span>Geräte / Container</span>
          <strong>{standort}</strong>
        </div>
      </div>

      <h1 className={styles.titel}>Prüfbericht der elektrischen Geräte / Maschinen</h1>
      <p className={styles.untertitel}>
        Prüfung ortsveränderlicher elektrischer Betriebsmittel nach DGUV Vorschrift 3 und DIN VDE
        0701-0702
        {kopf.pruefgeraet ? ` · Prüfgerät: ${kopf.pruefgeraet}` : ""}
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
          <Block key={e.geraet.id} {...e} />
        ))}
      </div>

      <footer className={styles.fuss}>
        {letzteSeite && (
          <div className={styles.unterschriften}>
            <div>
              <span>Prüfer:</span>
              <strong>{kopf.pruefer || eintraege.find((e) => e.pruefung?.pruefer)?.pruefung?.pruefer || " "}</strong>
            </div>
            <div>
              <span>Unterschrift Prüfer:</span>
            </div>
          </div>
        )}
        <div className={styles.seitenzahl}>
          Messungen nach DIN VDE 0701-0702 · Seite {seite}/{seiten}
        </div>
      </footer>
    </article>
  );
}
