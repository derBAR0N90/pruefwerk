import { FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, ClipboardCheck, Gauge, Palette, RotateCcw } from "lucide-react";
import { BildWahl } from "../components/BildWahl";
import bildStil from "../components/BildWahl.module.css";
import { BlockTitel } from "../components/BlockTitel";
import layout from "./Orte.module.css";
import styles from "./EinstellungenSeite.module.css";
import { Button } from "../components/Button";
import { FreiesBild } from "../components/FreiesBild";
import { Input } from "../components/Input";
import { MitEinstellungen } from "../components/MitEinstellungen";
import { PasswortBlock } from "../components/PasswortBlock";
import { SicherungBlock } from "../components/SicherungBlock";
import { Textarea } from "../components/Textarea";
import { ThemaWahl } from "../components/ThemaWahl";
import { daten } from "../helpers/daten";
import { alsOhm, Grenzwerte, grenzwerteFehler, STANDARD_GRENZWERTE } from "../helpers/grenzwerte";
import { Einstellungen, Firma, einstellungenSpeichern } from "../helpers/useEinstellungen";
import { toast } from "../helpers/toast";
import { komma, zahl } from "../helpers/zahl";

const FELDER: { gruppe: string; felder: { k: keyof Grenzwerte; name: string; zeichen: string; einheit: string }[] }[] = [
  {
    gruppe: "Schutzklasse I",
    felder: [
      { k: "sl", name: "Schutzleiter, Leitung bis 5 m", zeichen: "≤", einheit: "Ω" },
      { k: "slMax", name: "Schutzleiter, lange Leitung", zeichen: "≤", einheit: "Ω" },
      { k: "iso1", name: "Isolationswiderstand", zeichen: "≥", einheit: "MΩ" },
      { k: "isoHeiz", name: "Isolationswiderstand, Heizgeräte", zeichen: "≥", einheit: "MΩ" },
      { k: "ableit1", name: "Schutzleiterstrom", zeichen: "≤", einheit: "mA" },
    ],
  },
  {
    gruppe: "Schutzklasse II",
    felder: [
      { k: "iso2", name: "Isolationswiderstand", zeichen: "≥", einheit: "MΩ" },
      { k: "ableit2", name: "Berührungsstrom", zeichen: "≤", einheit: "mA" },
    ],
  },
  {
    gruppe: "Schutzklasse III",
    felder: [{ k: "iso3", name: "Isolationswiderstand", zeichen: "≥", einheit: "MΩ" }],
  },
  {
    gruppe: "Geräte mit FI",
    felder: [{ k: "fi", name: "Auslösezeit", zeichen: "≤", einheit: "ms" }],
  },
];

const alsText = (k: keyof Grenzwerte, n: number) => (k === "sl" || k === "slMax" ? alsOhm(n) : komma(n));
const alsTexte = (g: Grenzwerte) =>
  Object.fromEntries(
    (Object.keys(g) as (keyof Grenzwerte)[]).map((k) => [k, alsText(k, g[k])]),
  ) as Record<keyof Grenzwerte, string>;

const Formular = ({ start }: { start: Einstellungen }) => {
  const queryClient = useQueryClient();
  const [pruefer, setPruefer] = useState(start.pruefer);
  const [firma, setFirma] = useState(start.firma);
  const [pruefgeraetBild, setPruefgeraetBild] = useState(start.pruefgeraetBild);
  const [pruefgeraet, setPruefgeraet] = useState(start.pruefgeraet);
  const [pruefgeraetNr, setPruefgeraetNr] = useState(start.pruefgeraetNr);
  const [kalibriertBis, setKalibriertBis] = useState(start.kalibriertBis);
  const [spannung, setSpannung] = useState(komma(start.pruefspannung));
  const [grenzen, setGrenzen] = useState(() => alsTexte(start.grenzwerte));

  const firmenfeld = (feld: Exclude<keyof Firma, "firmenlogo">) => ({
    value: firma[feld],
    maxLength: 200,
    onChange: (e: { target: { value: string } }) => setFirma((alt) => ({ ...alt, [feld]: e.target.value })),
  });

  const werte = Object.fromEntries(
    Object.entries(grenzen).map(([k, v]) => [k, zahl(v)]),
  ) as Record<keyof Grenzwerte, number | null>;
  const volt = zahl(spannung);
  const fehler =
    volt === null || volt <= 0
      ? "Bitte bei der Prüfspannung eine Zahl größer als 0 eintragen."
      : grenzwerteFehler(werte);

  const speichern = useMutation({
    mutationFn: () =>
      einstellungenSpeichern({
        pruefer: pruefer.trim(),
        firma,
        pruefgeraetBild,
        pruefgeraet: pruefgeraet.trim(),
        pruefgeraetNr: pruefgeraetNr.trim(),
        kalibriertBis,
        pruefspannung: volt!,
        grenzwerte: werte as Grenzwerte,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["einstellungen"] });
      toast.success("Einstellungen gespeichert");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Die Einstellungen konnten nicht gespeichert werden."),
  });

  return (
    <form
      className={styles.form}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!fehler) speichern.mutate();
      }}
    >
      <section className={styles.block}>
        <div>
          <BlockTitel Symbol={Building2}>Prüfer und Firma</BlockTitel>
          <p className={styles.text}>
            Erscheint auf der Visitenkarte im Menü und als Firmenkopf auf dem Prüfprotokoll. Leere Felder werden
            weggelassen.
          </p>
        </div>
        <div className={styles.raster}>
          <label className={styles.feld}>
            <span>Name des Prüfers</span>
            <Input value={pruefer} onChange={(e) => setPruefer(e.target.value)} autoComplete="name" />
          </label>
          <label className={styles.feld}>
            <span>Firma</span>
            <Input {...firmenfeld("firma")} autoComplete="organization" />
          </label>
          <div className={styles.breit}>
            <BildWahl
              titel="Firmenlogo"
              art="Logo"
              bild={firma.firmenlogo}
              freistellen
              onBild={(firmenlogo) => setFirma((alt) => ({ ...alt, firmenlogo }))}
              vorschau={
                <span className={bildStil.vorschau}>
                  {firma.firmenlogo ? <FreiesBild src={firma.firmenlogo} alt="Firmenlogo" /> : <Building2 size={24} />}
                </span>
              }
            />
          </div>
          <label className={`${styles.feld} ${styles.breit}`}>
            <span>Adresse</span>
            <Textarea rows={2} {...firmenfeld("anschrift")} placeholder="Straße Nr., PLZ Ort" />
          </label>
          <label className={styles.feld}>
            <span>Telefonnummer</span>
            <Input type="tel" {...firmenfeld("telefon")} autoComplete="tel" />
          </label>
          <label className={styles.feld}>
            <span>E-Mail</span>
            <Input type="email" {...firmenfeld("email")} autoComplete="email" />
          </label>
          <label className={styles.feld}>
            <span>Internetseite</span>
            <Input inputMode="url" {...firmenfeld("web")} placeholder="www.beispiel.de" />
          </label>
        </div>
      </section>

      <section className={styles.block}>
        <div>
          <BlockTitel Symbol={ClipboardCheck}>Vorgaben für Prüfungen</BlockTitel>
          <p className={styles.text}>
            Bei neuen Prüfungen und Protokollen schon ausgefüllt. Dort kannst du sie im Einzelfall ändern.
            Das Bild erscheint auf der Visitenkarte im Menü.
          </p>
        </div>
        <div className={styles.raster}>
          <label className={styles.feld}>
            <span>Prüfspannung</span>
            <span className={styles.eingabe}>
              <Input
                inputMode="decimal"
                value={spannung}
                onChange={(e) => setSpannung(e.target.value)}
              />
              <span className={styles.einheit}>V</span>
            </span>
          </label>
          <label className={`${styles.feld} ${styles.breit}`}>
            <span>Prüfgerät (Hersteller, Typ)</span>
            <Input
              value={pruefgeraet}
              onChange={(e) => setPruefgeraet(e.target.value)}
              placeholder="z. B. Gossen Metrawatt Profitest"
            />
          </label>
          <label className={styles.feld}>
            <span>Seriennummer des Prüfgeräts</span>
            <Input value={pruefgeraetNr} onChange={(e) => setPruefgeraetNr(e.target.value)} />
          </label>
          <label className={styles.feld}>
            <span>Kalibriert bis</span>
            <Input type="date" value={kalibriertBis} onChange={(e) => setKalibriertBis(e.target.value)} />
          </label>
          <div className={styles.breit}>
            <BildWahl
              titel="Bild des Prüfgeräts"
              art="Bild"
              bild={pruefgeraetBild}
              freistellen
              onBild={setPruefgeraetBild}
              vorschau={
                <span className={bildStil.vorschau}>
                  {pruefgeraetBild ? <FreiesBild src={pruefgeraetBild} alt="Prüfgerät" /> : <Gauge size={24} />}
                </span>
              }
            />
          </div>
        </div>
      </section>

      <section className={styles.block}>
        <div>
          <BlockTitel Symbol={Gauge}>Grenzwerte</BlockTitel>
          <p className={styles.text}>
            Gelten für neue Prüfungen. Schon gespeicherte Prüfungen behalten ihre Grenzwerte.
          </p>
        </div>
        {FELDER.map(({ gruppe, felder }) => (
          <fieldset key={gruppe} className={styles.gruppe}>
            <legend>{gruppe}</legend>
            <div className={styles.raster}>
              {felder.map(({ k, name, zeichen, einheit }) => (
                <label key={k} className={styles.feld}>
                  <span>{name}</span>
                  <span className={styles.eingabe}>
                    <span className={styles.zeichen}>{zeichen}</span>
                    <Input
                      inputMode="decimal"
                      value={grenzen[k]}
                      onChange={(e) => setGrenzen({ ...grenzen, [k]: e.target.value })}
                    />
                    <span className={styles.einheit}>{einheit}</span>
                  </span>
                  {werte[k] !== STANDARD_GRENZWERTE[k] && (
                    <span className={styles.abweichung}>
                      Standard: {alsText(k, STANDARD_GRENZWERTE[k])} {einheit}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <Button
          type="button"
          variant="outline"
          className={styles.zurueck}
          onClick={() => setGrenzen(alsTexte(STANDARD_GRENZWERTE))}
        >
          <RotateCcw size={18} /> Auf Standard zurücksetzen
        </Button>
      </section>

      <div className={styles.fuss}>
        {fehler && (
          <p className={styles.fehler} role="alert">
            {fehler}
          </p>
        )}
        <Button type="submit" size="lg" disabled={!!fehler || speichern.isPending}>
          {speichern.isPending ? "Speichert …" : "Einstellungen speichern"}
        </Button>
      </div>
    </form>
  );
};

export default function EinstellungenSeite() {
  return (
    <div className={`${layout.seite} ${styles.seite}`}>
      <title>Einstellungen – PrüfWerk</title>
      <h1 className={layout.titel}>Einstellungen</h1>
      <section className={styles.block}>
        <div>
          <BlockTitel Symbol={Palette}>Darstellung</BlockTitel>
          <p className={styles.text}>
            Gilt sofort und nur auf diesem Gerät. „Auto“ richtet sich nach deinem Handy oder Rechner.
          </p>
        </div>
        <ThemaWahl />
      </section>
      <MitEinstellungen>{(e) => <Formular start={e} />}</MitEinstellungen>
      <SicherungBlock />
      {daten.passwortAendern && <PasswortBlock />}
    </div>
  );
}
