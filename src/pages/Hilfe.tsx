import { ReactNode, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import styles from "./Hilfe.module.css";
import { Skizze } from "../components/PruefAnleitung";
import { SchutzklasseSymbol } from "../components/SchutzklasseSymbol";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { alsOhm, fuerGeraet, schutzleiterGrenze, STANDARD_GRENZWERTE } from "../helpers/grenzwerte";
import { komma } from "../helpers/zahl";
import type { Klasse } from "../helpers/dbTypes";

// Fachliche Angaben: Stand Dezember 2026, Quellen am Ende der Seite.

const KLASSEN: { klasse: Klasse; titel: string; text: string; beispiel: string }[] = [
  {
    klasse: 1,
    titel: "Schutzklasse I",
    text: "Berührbare Metallteile sind mit dem Schutzleiter (grün-gelb) verbunden. Bei einem Fehler schaltet die Sicherung oder der FI ab.",
    beispiel: "Zum Beispiel Heizlüfter mit Metallgehäuse, Kabeltrommel, Baustromverteiler",
  },
  {
    klasse: 2,
    titel: "Schutzklasse II",
    text: "Doppelte oder verstärkte Isolierung schützt. Es gibt keinen Schutzleiter, darum entfällt dessen Messung.",
    beispiel: "Zum Beispiel Bohrmaschine, Winkelschleifer, viele Ladegeräte",
  },
  {
    klasse: 3,
    titel: "Schutzklasse III",
    text: "Das Gerät läuft nur mit ungefährlicher Kleinspannung aus einer sicheren Quelle.",
    beispiel: "Zum Beispiel Handleuchte mit 24 V",
  },
];

type Schritt = { titel: string; kunst: "sicht" | "pe" | "iso" | "ableit" | "funktion"; text: string };

const SCHRITTE: Record<Klasse, Schritt[]> = {
  1: [
    { titel: "Sichtprüfung", kunst: "sicht", text: "Gehäuse, Leitung und Stecker ansehen. Viele Schäden sind schon so zu erkennen. Bei sichtbaren Mängeln nicht weiter messen." },
    { titel: "Schutzleiterwiderstand", kunst: "pe", text: "Ist die grün-gelbe Ader vom Stecker bis zum Gehäuse durchgehend? Leitung beim Messen bewegen." },
    { titel: "Isolationswiderstand", kunst: "iso", text: "Trennt die Isolierung die stromführenden Teile sicher vom Gehäuse? Gerät dabei einschalten." },
    { titel: "Schutzleiterstrom", kunst: "ableit", text: "Wie viel Strom fließt im Betrieb über den Schutzleiter ab? Der Ersatzableitstrom ist ein Messverfahren dafür." },
    { titel: "Funktionsprüfung", kunst: "funktion", text: "Läuft das Gerät richtig, und arbeiten Schalter und Schutzeinrichtungen?" },
  ],
  2: [
    { titel: "Sichtprüfung", kunst: "sicht", text: "Gehäuse, Leitung und Stecker ansehen. Viele Schäden sind schon so zu erkennen. Bei sichtbaren Mängeln nicht weiter messen." },
    { titel: "Isolationswiderstand", kunst: "iso", text: "Trennt die Isolierung die stromführenden Teile sicher von berührbaren Metallteilen? Gerät dabei einschalten." },
    { titel: "Berührungsstrom", kunst: "ableit", text: "Wie viel Strom würde beim Anfassen durch den Menschen fließen? Jedes berührbare Metallteil einzeln messen." },
    { titel: "Funktionsprüfung", kunst: "funktion", text: "Läuft das Gerät richtig, und arbeiten Schalter und Schutzeinrichtungen?" },
  ],
  3: [
    { titel: "Sichtprüfung", kunst: "sicht", text: "Gehäuse, Leitung und Stecker ansehen. Bei sichtbaren Mängeln nicht weiter messen." },
    { titel: "Isolationswiderstand", kunst: "iso", text: "Trennt die Isolierung die Anschlüsse von berührbaren Metallteilen? Schutzleiter und Ableitstrom entfallen." },
    { titel: "Funktionsprüfung", kunst: "funktion", text: "Läuft das Gerät richtig? Das Netzteil ist ein eigenes Gerät und wird getrennt geprüft." },
  ],
};

const N = STANDARD_GRENZWERTE;

/** Schutzleiter bis 1,5 mm²: 0,3 Ω bis 5 m, je weitere 7,5 m 0,1 Ω mehr, höchstens 1 Ω */
const LEITUNGEN = Array.from({ length: 8 }, (_, i) => ({
  laenge: i === 7 ? "über 50 m" : `bis ${komma(5 + i * 7.5)} m`,
  ohm: schutzleiterGrenze(N, 5 + i * 7.5),
}));

const FRISTEN = [
  ["Büros", "und ähnliche Räume, etwa Klassenzimmer", "6 Monate", "2 Jahre"],
  ["Werkstätten, Fertigung", "und Ähnliches, etwa Küchen", "6 Monate", "1 Jahr"],
  ["Baustellen", "Bau- und Montagestellen", "3 Monate", "1 Jahr"],
  ["Sehr hohe Belastung", "etwa Metallschleifen, leitfähiger Staub", "deutlich kürzer", "–"],
];

const QUELLEN: [string, string][] = [
  ["BGHW: DGUV Vorschrift 3 mit Durchführungsanweisungen", "https://www.bghw-medienshop.de/fileadmin/user_upload/BGHW_Medienshop/Website/Medien-Dateien/Vorschriften/DGUV_Vorschrift_3.pdf"],
  ["BG BAU: DGUV Information 203-006, Bau- und Montagestellen", "https://www.bgbau.de/fileadmin/Medien-Objekte/Medien/DGUV-Informationen/203_006/203_006.pdf"],
  ["BGHM: Elektrische Betriebsmittel auf Bau- und Montagestellen", "https://www.bghm.de/arbeitsschuetzer/themen/elektrotechnik/elektrische-anlagen-und-betriebsmittel-auf-bau-und-montagestellen"],
  ["DGWZ: Wiederholungsprüfung nach DIN EN 50699", "https://www.dgwz.de/neue-din-en-50699"],
  ["elektrofachkraft.de: DIN EN 50699 (VDE 0702):2021-06", "https://www.elektrofachkraft.de/pruefung/din-en-50699-vde-0702-2021-06-neue-norm-gilt"],
];

const Block = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <section className={styles.block}>
    <h2 className={styles.h2}>{titel}</h2>
    {children}
  </section>
);

export default function Hilfe() {
  const [klasse, setKlasse] = useState<Klasse>(1);
  const grenzen = fuerGeraet(N, { klasse });

  return (
    <div className={styles.seite}>
      <title>Hilfe – PrüfWerk</title>
      <div>
        <h1>Hilfe</h1>
        <p className={styles.text}>
          Prüfung ortsveränderlicher Geräte: was die Norm verlangt und was die Messwerte bedeuten.
        </p>
      </div>

      <Block titel="Welche Regel sagt was?">
        <div className={styles.karten}>
          <div className={styles.karte}>
            <span className={styles.frage}>Dass und wie oft geprüft wird</span>
            <h3>DGUV Vorschrift 3</h3>
            <p>Unfallverhütungsvorschrift. Sie verpflichtet Betriebe, elektrische Geräte regelmäßig prüfen zu lassen.</p>
          </div>
          <div className={`${styles.karte} ${styles.wichtig}`}>
            <span className={styles.frage}>Wie wiederkehrend geprüft wird</span>
            <h3>DIN EN 50699 (VDE 0702)</h3>
            <p>„Wiederholungsprüfung für elektrische Geräte“. Das ist die Norm für deine regelmäßigen Prüfungen.</p>
          </div>
          <div className={styles.karte}>
            <span className={styles.frage}>Wie nach einer Reparatur geprüft wird</span>
            <h3>DIN EN 50678 (VDE 0701)</h3>
            <p>Gilt, wenn ein Gerät repariert wurde, bevor es zurück in den Betrieb geht.</p>
          </div>
        </div>
        <div className={styles.wechsel}>
          <span className={styles.alt}>
            <strong>DIN VDE 0701-0702</strong>
            alte gemeinsame Norm von 2008
          </span>
          <ArrowRight size={22} aria-hidden />
          <span>
            <strong>Zwei Normen seit 2021</strong>
            VDE 0701 nach Reparatur, VDE 0702 wiederkehrend. Für Wiederholungsprüfungen endete die
            Übergangszeit im September 2023.
          </span>
        </div>
      </Block>

      <Block titel="Die drei Schutzklassen">
        <p className={styles.text}>Das Zeichen steht auf dem Typenschild. Es entscheidet, was gemessen wird.</p>
        <div className={styles.karten}>
          {KLASSEN.map((k) => (
            <div key={k.titel} className={styles.karte}>
              <SchutzklasseSymbol klasse={k.klasse} className={styles.zeichen} />
              <h3>{k.titel}</h3>
              <p>{k.text}</p>
              <p className={styles.klein}>{k.beispiel}</p>
            </div>
          ))}
        </div>
      </Block>

      <Block titel="So läuft die Prüfung ab">
        <ToggleGroup
          type="single"
          size="lg"
          aria-label="Schutzklasse"
          className={styles.wahl}
          value={String(klasse)}
          onValueChange={(v) => v && setKlasse(Number(v) as Klasse)}
        >
          <ToggleGroupItem value="1">Klasse I</ToggleGroupItem>
          <ToggleGroupItem value="2">Klasse II</ToggleGroupItem>
          <ToggleGroupItem value="3">Klasse III</ToggleGroupItem>
        </ToggleGroup>
        <ol className={styles.schritte}>
          {SCHRITTE[klasse].map((s, i) => (
            <li key={s.titel}>
              <div className={styles.bild}>
                <Skizze art={s.kunst} grenzen={grenzen} />
              </div>
              <div>
                <h3>
                  {i + 1}. {s.titel}
                </h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className={styles.merke}>
          <strong>Die Reihenfolge ist wichtig.</strong> Erst ansehen, dann messen. Der Ersatzableitstrom
          zählt nur, wenn die Isolationsmessung bestanden ist. Schaltet ein Gerät erst mit Netzspannung ein
          (Relais, Elektronik), erreicht die Isolationsmessung nicht alle Teile. Dann den Strom direkt im
          Betrieb messen.
        </p>
      </Block>

      <Block titel="Grenzwerte">
        <table className={styles.tabelle}>
          <thead>
            <tr>
              <th scope="col">Messung</th>
              <th scope="col">Klasse I</th>
              <th scope="col">Klasse II</th>
              <th scope="col">Klasse III</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Schutzleiterwiderstand, Leitung bis 5 m</th>
              <td>≤ {alsOhm(N.sl)} Ω</td>
              <td>–</td>
              <td>–</td>
            </tr>
            <tr>
              <th scope="row">Isolationswiderstand</th>
              <td>≥ {komma(N.iso1)} MΩ</td>
              <td>≥ {komma(N.iso2)} MΩ</td>
              <td>≥ {komma(N.iso3)} MΩ</td>
            </tr>
            <tr>
              <th scope="row">Schutzleiterstrom</th>
              <td>≤ {komma(N.ableit1)} mA</td>
              <td>–</td>
              <td>–</td>
            </tr>
            <tr>
              <th scope="row">Berührungsstrom</th>
              <td>≤ 0,5 mA*</td>
              <td>≤ {komma(N.ableit2)} mA</td>
              <td>–</td>
            </tr>
          </tbody>
        </table>
        <p className={styles.klein}>* An berührbaren Metallteilen, die nicht mit dem Schutzleiter verbunden sind.</p>
        <p className={styles.merke}>
          <strong>Geräte mit Heizelementen (Klasse I):</strong> Isolationswiderstand mindestens {komma(N.isoHeiz)} MΩ. Über
          3,5 kW Heizleistung darf der Schutzleiterstrom 1 mA je kW betragen, höchstens 10 mA.
        </p>
        <p className={styles.merke}>
          <strong>Verteiler und Leitungen mit eingebautem FI:</strong> Der FI wird mit seinem Auslösestrom
          geprüft, meist 30 mA. PrüfWerk rechnet mit höchstens {komma(N.fi)} ms Auslösezeit.
        </p>
        <p className={styles.text}>
          Das sind die Standardwerte. Nennt der Hersteller andere Werte, gelten diese. Womit PrüfWerk
          rechnet, stellst du unter <Link to="/einstellungen">Einstellungen</Link> ein. Leitungslänge,
          Heizleistung und FI trägst du beim Gerät ein.
        </p>

        <h3 className={styles.h3}>Schutzleiter: Längere Leitung, höherer Grenzwert</h3>
        <p className={styles.text}>
          Bis 5 m gelten {alsOhm(N.sl)} Ω. Je weitere 7,5 m kommen 0,1 Ω dazu, höchstens {alsOhm(N.slMax)} Ω.
          Das gilt für Leitungen bis 1,5 mm². Bei dickeren Leitungen wird der Grenzwert
          berechnet: Widerstand der Kupferleitung plus 0,1 Ω, in PrüfWerk mindestens {alsOhm(N.sl)} Ω. Diese
          Rechenweise ist üblich, aber nicht am Normtext geprüft.
        </p>
        <dl className={styles.balken}>
          {LEITUNGEN.map((l) => (
            <div key={l.laenge}>
              <dt>{l.laenge}</dt>
              <dd>
                <span style={{ width: `${l.ohm * 100}%` }} aria-hidden />
                {komma(l.ohm)} Ω
              </dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block titel="Wie oft prüfen?">
        <div className={`${styles.karte} ${styles.wichtig}`}>
          <span className={styles.frage}>Richtwert für ortsveränderliche Geräte</span>
          <strong className={styles.gross}>alle 6 Monate</strong>
          <p>Gilt auch für Verlängerungsleitungen, Kabeltrommeln und Anschlussleitungen mit Stecker.</p>
        </div>
        <h3>Abweichungen je nach Einsatzort</h3>
        <table className={styles.tabelle}>
          <thead>
            <tr>
              <th scope="col">Einsatzort</th>
              <th scope="col">Richtwert</th>
              <th scope="col">Verlängerbar bis</th>
            </tr>
          </thead>
          <tbody>
            {FRISTEN.map(([ort, beispiel, richtwert, hoechstens]) => (
              <tr key={ort}>
                <th scope="row">
                  {ort}
                  <span className={styles.beispiel}>{beispiel}</span>
                </th>
                <td>{richtwert}</td>
                <td>{hoechstens}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.merke}>
          <strong>Die 2-Prozent-Regel:</strong> Verlängern ist nur erlaubt, wenn weniger als 2 % der geprüften
          Geräte in diesem Bereich durchfallen. Bei sehr hoher Belastung kann eine
          wöchentliche oder tägliche Prüfung nötig sein. Die Frist legt der Betrieb in seiner
          Gefährdungsbeurteilung fest.
        </p>
        <p className={styles.text}>
          Auf Baustellen sieht sich außerdem jeder das Gerät vor jeder Benutzung auf sichtbare Schäden an.
        </p>
      </Block>

      <Block titel="Wer prüft, und was gehört dazu?">
        <ul className={styles.liste}>
          <li>
            <strong>Prüfer:</strong> eine Elektrofachkraft. Mit geeigneten Prüfgeräten auch eine
            elektrotechnisch unterwiesene Person unter Leitung und Aufsicht einer Elektrofachkraft.
          </li>
          <li>
            <strong>Dokumentation:</strong> Jede Prüfung mit ihren Ergebnissen festhalten. Das übernimmt das
            Prüfprotokoll in PrüfWerk.
          </li>
          <li>
            <strong>Durchgefallen:</strong> Gerät kennzeichnen und sofort aus dem Verkehr ziehen. Nach einer
            Reparatur wird nach DIN EN 50678 (VDE 0701) geprüft.
          </li>
        </ul>
      </Block>

      <Block titel="Quellen">
        <ul className={styles.liste}>
          {QUELLEN.map(([name, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.klein}>
          Stand Dezember 2026. Diese Seite fasst zusammen und ersetzt die Norm nicht. Verbindlich sind der
          Normtext (erhältlich beim VDE Verlag), die Herstellerangaben und die Anleitung deines Prüfgeräts.
        </p>
      </Block>
    </div>
  );
}
