import { useEffect, useRef } from "react";
import { ChevronDown, Gauge, Info, Target } from "lucide-react";
import { alsOhm, Grenzen } from "../helpers/grenzwerte";
import { ROEMISCH } from "../helpers/pruefangaben";
import { komma } from "../helpers/zahl";
import type { Klasse } from "../helpers/dbTypes";
import styles from "./PruefAnleitung.module.css";

export type SchrittId = "start" | "sicht" | "pe" | "iso" | "ableit" | "fi" | "funktion" | "abschluss";
type Kunst = "start" | "sicht" | "pe" | "iso" | "ableit" | "fi" | "funktion" | "abschluss";

type Schritt = {
  id: SchrittId;
  titel: string;
  kunst: Kunst;
  tun: string[];
  grenze?: string | ((g: Grenzen) => string);
  tipp?: string;
};

const START: Schritt = {
  id: "start",
  titel: "Vorbereiten",
  kunst: "start",
  tun: [
    "Gerät ausschalten und vom Netz trennen.",
    "Etikett am Gerät ablesen und mit der Nummer oben vergleichen.",
    "Prüfgerät einschalten, Messleitungen und Selbsttest kontrollieren.",
    "Kabeltrommeln und lange Leitungen vollständig abrollen.",
  ],
};

const SICHT: Schritt = {
  id: "sicht",
  titel: "Sichtprüfung",
  kunst: "sicht",
  tun: [
    "Gehäuse auf Risse, Brandspuren, lose Teile und fehlende Abdeckungen prüfen.",
    "Anschlussleitung auf ganzer Länge ansehen: Quetschungen, Knicke, Schnitte, freiliegende Adern.",
    "Stecker und Kupplung: Schutzkontakt, Zugentlastung, Knickschutz, Gehäuse unbeschädigt.",
    "Typenschild lesbar, Lüftungsöffnungen frei.",
    "Sichtbarer Mangel: nicht anschließen, Ergebnis „durchgefallen“, Gerät sperren.",
  ],
  grenze: "Keine sichtbaren Mängel.",
  tipp: "Erst ansehen, dann messen – ein beschädigtes Gerät gar nicht erst unter Spannung setzen.",
};

const PE: Schritt = {
  id: "pe",
  titel: "Schutzleiterwiderstand",
  kunst: "pe",
  tun: [
    "Gerät an die Prüfsteckdose des Prüfgeräts anstecken.",
    "Prüfspitze an ein berührbares, leitfähiges Gehäuseteil halten (blanke Schraube oder Metallfläche).",
    "Messung starten und die Anschlussleitung dabei über die ganze Länge bewegen, besonders an Stecker und Geräteeinführung.",
    "Gibt es mehrere leitfähige Teile, jedes einzeln prüfen.",
    "Größten Wert ablesen und eintragen.",
  ],
  grenze: (g) =>
    `≤ ${alsOhm(g.sl)} Ω für dieses Gerät. Je länger die Leitung, desto höher, höchstens ${alsOhm(g.slMax)} Ω.`,
  tipp: "Springt der Wert beim Bewegen der Leitung, ist der Schutzleiter gebrochen – das Gerät fällt durch.",
};

const ISO1: Schritt = {
  id: "iso",
  titel: "Isolationswiderstand",
  kunst: "iso",
  tun: [
    "Gerät einschalten, alle Schalter und Stufen auf EIN, damit alle Stromkreise erfasst werden.",
    "Das Prüfgerät misst mit 500 V Gleichspannung zwischen Außen- und Neutralleiter (verbunden) und dem Schutzleiter.",
    "Messung starten und warten, bis der Wert steht.",
    "Wert eintragen. Zeigt das Prüfgerät „über Messbereich“, die Taste „> 200 MΩ“ drücken.",
  ],
  grenze: (g) => `≥ ${komma(g.iso)} MΩ für dieses Gerät. Heizgeräte haben einen niedrigeren Grenzwert.`,
  tipp: "Ein niedriger Wert bei feuchtem Gerät kann am Wetter liegen – trocknen lassen und neu messen.",
};

const ISO2: Schritt = {
  id: "iso",
  titel: "Isolationswiderstand",
  kunst: "iso",
  tun: [
    "Gerät einschalten, alle Schalter und Stufen auf EIN.",
    "Prüfspitze an alle berührbaren leitfähigen Teile halten (Schrauben, Metallteile, Spannhals). Bei Kunststoffgehäuse mit Metallfolie umwickeln.",
    "Das Prüfgerät misst mit 500 V Gleichspannung zwischen Außen- und Neutralleiter (verbunden) und diesen Teilen.",
    "Kleinsten Wert eintragen. Zeigt das Prüfgerät „über Messbereich“, die Taste „> 200 MΩ“ drücken.",
  ],
  grenze: (g) => `≥ ${komma(g.iso)} MΩ.`,
  tipp: "Geräte der Klasse II haben kein Schutzleiterkabel – deshalb entfällt die Schutzleitermessung.",
};

const ABLEIT1: Schritt = {
  id: "ableit",
  titel: "Schutzleiterstrom",
  kunst: "ableit",
  tun: [
    "Nur messen, wenn die Isolationsmessung bestanden ist.",
    "Verfahren wählen: Der Ersatzableitstrom wird ohne Netzspannung gemessen. Schaltet das Gerät erst mit Netzspannung ein, direkt oder als Differenzstrom messen.",
    "Gerät einschalten und die Messung starten.",
    "Prüfspitze wie bei der Schutzleitermessung an das Gehäuse halten.",
    "Wert ablesen und eintragen.",
  ],
  grenze: (g) => `≤ ${komma(g.ableit)} mA für dieses Gerät.`,
};

const ABLEIT2: Schritt = {
  id: "ableit",
  titel: "Berührungsstrom",
  kunst: "ableit",
  tun: [
    "Nur messen, wenn die Isolationsmessung bestanden ist.",
    "Gerät einschalten und die Messung am Prüfgerät starten, als Ersatzableitstrom oder direkt.",
    "Prüfspitze an alle berührbaren leitfähigen Teile halten, jedes einzeln.",
    "Größten Wert eintragen.",
  ],
  grenze: (g) => `≤ ${komma(g.ableit)} mA.`,
};

const ISO3: Schritt = {
  id: "iso",
  titel: "Isolationswiderstand",
  kunst: "iso",
  tun: [
    "Gerät von seiner Spannungsquelle trennen und einschalten.",
    "Zwischen den verbundenen Anschlüssen und den berührbaren leitfähigen Teilen messen.",
    "Prüfspannung nach der Anleitung des Prüfgeräts und des Herstellers wählen und eintragen.",
    "Kleinsten Wert eintragen.",
  ],
  grenze: (g) => `≥ ${komma(g.iso)} MΩ.`,
  tipp: "Schutzleiter und Ableitstrom entfallen. Das Netzteil ist ein eigenes Gerät und wird getrennt geprüft.",
};

const FI: Schritt = {
  id: "fi",
  titel: "FI-Auslösung",
  kunst: "fi",
  tun: [
    "Gerät ans Netz anschließen und den FI einschalten.",
    "Mit dem Prüfgerät den Auslösestrom anlegen, der auf dem FI steht, meist 30 mA.",
    "Auslösezeit ablesen und eintragen. Bei mehreren FI den größten Wert.",
    "Zusätzlich die Prüftaste drücken: Der FI muss abschalten.",
  ],
  grenze: (g) => `≤ ${komma(g.fi)} ms.`,
};

const FUNKTION: Schritt = {
  id: "funktion",
  titel: "Funktionsprüfung",
  kunst: "funktion",
  tun: [
    "Gerät am Netz betreiben und alle Funktionen testen: Schalter, Drehzahlstufen, Notaus, Bremse, Schutzeinrichtungen.",
    "Auf Auffälligkeiten achten: Geruch, Funkenflug, ungewöhnliche Geräusche, Überhitzung.",
    "Verteiler und Kabeltrommeln: jede Steckdose testen, FI und Sicherung auslösen lassen, falls vorhanden.",
  ],
  grenze: "Gerät arbeitet bestimmungsgemäß, Schutzeinrichtungen funktionieren.",
};

const ABSCHLUSS: Schritt = {
  id: "abschluss",
  titel: "Abschluss",
  kunst: "abschluss",
  tun: [
    "Ergebnis wählen: bestanden oder durchgefallen.",
    "Prüfplakette mit dem nächsten Termin am Gerät anbringen. Bei „durchgefallen“ das Gerät sperren und kennzeichnen.",
    "„Prüfung abschließen“ drücken und angeben, an welchem Ort das Gerät danach liegt.",
  ],
  tipp: "Richtwert: alle 6 Monate prüfen, auf Baustellen alle 3 Monate.",
};

export function schritteFuer(klasse: Klasse, mitFi: boolean): Schritt[] {
  const messungen = { 1: [PE, ISO1, ABLEIT1], 2: [ISO2, ABLEIT2], 3: [ISO3] }[klasse];
  const nummeriert = [SICHT, ...messungen, ...(mitFi ? [FI] : []), FUNKTION].map((s, i) => ({
    ...s,
    titel: `${i + 1} · ${s.titel}`,
  }));
  return [START, ...nummeriert, ABSCHLUSS];
}

const linie = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const hell = { ...linie, stroke: "var(--accent)" };
const text = {
  fill: "currentColor",
  fontFamily: "var(--font-family-monospace)",
  fontSize: 11,
  fontWeight: 500,
};

const Stecker = ({ x }: { x: number }) => (
  <g {...linie}>
    <rect x={x} y={44} width={30} height={34} rx={6} />
    <circle cx={x + 11} cy={61} r={3} />
    <circle cx={x + 21} cy={61} r={3} />
    <path d={`M${x + 15} 44 v-8`} />
  </g>
);

const Geraet = ({ x }: { x: number }) => (
  <g {...linie}>
    <rect x={x} y={44} width={44} height={36} rx={6} />
    <path d={`M${x + 10} 56 h24 M${x + 10} 66 h16`} />
  </g>
);

const Messgeraet = ({ beschriftung }: { beschriftung: string }) => (
  <g>
    <rect x={58} y={6} width={46} height={26} rx={5} {...linie} />
    <text x={81} y={24} textAnchor="middle" {...text}>
      {beschriftung}
    </text>
  </g>
);

export const Skizze = ({ art, grenzen }: { art: Kunst; grenzen: Grenzen }) => {
  return (
    <svg viewBox="0 0 160 100" className={styles.skizze} role="img" aria-hidden="true">
      {art === "start" && (
        <>
          <rect x={28} y={20} width={104} height={60} rx={8} {...linie} />
          <rect x={42} y={32} width={44} height={20} rx={3} {...linie} />
          <circle cx={108} cy={42} r={8} {...linie} />
          <path d="M42 66 h76" {...linie} />
          <path d="M104 42 l3 3 l6 -7" {...hell} />
        </>
      )}
      {art === "sicht" && (
        <>
          <rect x={104} y={34} width={30} height={32} rx={6} {...linie} />
          <path d="M134 43 h12 M134 57 h12" {...linie} />
          <path d="M104 50 C82 50 82 76 58 76 H16" {...linie} />
          <circle cx={62} cy={44} r={20} {...hell} />
          <path d="M77 59 l15 16" {...hell} />
        </>
      )}
      {art === "pe" && (
        <>
          <Messgeraet beschriftung="Ω" />
          <Stecker x={10} />
          <Geraet x={106} />
          <path d="M40 61 H106" {...linie} />
          <path d="M62 32 C62 50 30 40 25 44" {...hell} />
          <path d="M100 32 C124 34 128 40 128 46" {...hell} />
          <circle cx={128} cy={46} r={3} fill="var(--accent)" />
          <text x={128} y={94} textAnchor="middle" {...text}>
            ≤ {komma(grenzen.sl)} Ω
          </text>
        </>
      )}
      {art === "iso" && (
        <>
          <Messgeraet beschriftung="MΩ" />
          <Stecker x={10} />
          <Geraet x={106} />
          <path d="M40 61 H106" {...linie} />
          <path d="M16 44 v-8 h14 v8" {...hell} />
          <path d="M62 32 L30 36" {...hell} />
          <path d="M100 32 C124 34 128 40 128 46" {...hell} />
          <text x={128} y={94} textAnchor="middle" {...text}>
            ≥ {komma(grenzen.iso)} MΩ
          </text>
        </>
      )}
      {art === "ableit" && (
        <>
          <Messgeraet beschriftung="mA" />
          <Stecker x={10} />
          <Geraet x={106} />
          <path d="M40 61 H106" {...linie} />
          <path d="M62 32 C62 50 30 40 25 44" {...hell} />
          <path d="M100 32 C124 34 128 40 128 46" {...hell} />
          <path d="M72 70 l8 -10 h-6 l8 -10" {...hell} />
          <text x={128} y={94} textAnchor="middle" {...text}>
            ≤ {komma(grenzen.ableit)} mA
          </text>
        </>
      )}
      {art === "fi" && (
        <>
          <rect x={56} y={10} width={48} height={64} rx={6} {...linie} />
          <path d="M80 22 v12 M80 34 l10 12 M80 46 v16" {...linie} />
          <path d="M20 42 h24 M36 34 l8 8 l-8 8" {...hell} />
          <text x={80} y={94} textAnchor="middle" {...text}>
            ≤ {komma(grenzen.fi)} ms
          </text>
        </>
      )}
      {art === "funktion" && (
        <>
          <rect x={34} y={28} width={92} height={50} rx={8} {...linie} />
          <circle cx={80} cy={53} r={14} {...linie} />
          <path d="M76 46 l12 7 l-12 7 z" {...hell} />
          <path d="M20 40 l8 4 M20 56 h8 M20 72 l8 -4" {...hell} />
          <path d="M140 40 l-8 4 M140 56 h-8 M140 72 l-8 -4" {...hell} />
        </>
      )}
      {art === "abschluss" && (
        <>
          <path d="M30 24 h72 l28 26 l-28 26 h-72 z" {...linie} />
          <circle cx={44} cy={50} r={5} {...linie} />
          <path d="M62 50 l9 9 l17 -19" {...hell} />
        </>
      )}
    </svg>
  );
};

type Props = {
  schutzklasse: Klasse;
  mitFi: boolean;
  norm: string;
  grenzen: Grenzen;
  aktiv: SchrittId;
  onWaehle: (id: SchrittId) => void;
};

export const PruefAnleitung = ({ schutzklasse, mitFi, norm, grenzen, aktiv, onWaehle }: Props) => {
  const schritte = schritteFuer(schutzklasse, mitFi);
  const aktivRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    aktivRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [aktiv]);

  return (
    <div className={styles.rahmen}>
      <div className={styles.kopf}>
        <h2 className={styles.titel}>So wird geprüft</h2>
        <p className={styles.unter}>
          Schutzklasse {ROEMISCH[schutzklasse]} · nach DGUV Vorschrift 3 und {norm}
        </p>
      </div>

      <ol className={styles.liste}>
        {schritte.map((s) => {
          const offen = s.id === aktiv;
          return (
            <li
              key={s.id}
              ref={(el) => {
                if (offen) aktivRef.current = el;
              }}
              className={`${styles.schritt} ${offen ? styles.offen : ""}`}
            >
              <button
                type="button"
                className={styles.schrittKopf}
                aria-expanded={offen}
                onClick={() => onWaehle(s.id)}
              >
                <span>{s.titel}</span>
                <ChevronDown size={20} className={styles.pfeil} />
              </button>
              {offen && (
                <div className={styles.schrittInhalt}>
                  <div className={styles.bild}>
                    <Skizze art={s.kunst} grenzen={grenzen} />
                  </div>
                  <ul className={styles.tun}>
                    {s.tun.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                  {s.grenze && (
                    <div className={styles.grenze}>
                      <Target size={18} />
                      <div>
                        <strong>Grenzwert</strong>
                        <span>{typeof s.grenze === "function" ? s.grenze(grenzen) : s.grenze}</span>
                      </div>
                    </div>
                  )}
                  {s.tipp && (
                    <div className={styles.tipp}>
                      <Info size={18} />
                      <span>{s.tipp}</span>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className={styles.fuss}>
        <Gauge size={16} />
        Allgemeine Hilfe. Maßgeblich sind die Norm und die Bedienungsanleitung deines
        Prüfgeräts.
      </p>
    </div>
  );
};
