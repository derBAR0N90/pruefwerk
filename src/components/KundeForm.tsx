import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import styles from "../pages/Orte.module.css";
import logoStil from "./KundeForm.module.css";
import { KundenKachel } from "./KundenKachel";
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
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";
import { logoKomprimieren } from "../helpers/logoKomprimieren";
import type { Kunde } from "../helpers/dbTypes";

const FELDER = [
  { name: "name", label: "Name *" },
  { name: "kunden_nr", label: "Kunden-Nr." },
  { name: "anschrift", label: "Anschrift", mehrzeilig: true },
  { name: "ansprechpartner", label: "Ansprechpartner" },
  { name: "telefon", label: "Telefon", type: "tel" },
  { name: "email", label: "E-Mail", type: "email" },
  { name: "bemerkungen", label: "Bemerkungen", mehrzeilig: true },
] as const satisfies readonly {
  name: keyof Kunde;
  label: string;
  type?: string;
  mehrzeilig?: boolean;
}[];

type Werte = Record<(typeof FELDER)[number]["name"], string>;

const werteVon = (kunde: Kunde | null) =>
  Object.fromEntries(FELDER.map((f) => [f.name, kunde?.[f.name] ?? ""])) as Werte;

type Props = {
  /** "neu" legt an, ein Kunde wird bearbeitet, null = geschlossen */
  kunde: Kunde | "neu" | null;
  onSchliessen: () => void;
  onAngelegt?: (id: string) => void;
};

export const KundeForm = ({ kunde, onSchliessen, onAngelegt }: Props) => {
  const queryClient = useQueryClient();
  const [werte, setWerte] = useState<Werte>(() => werteVon(null));
  const [logo, setLogo] = useState<string | null>(null);
  const dateiRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (kunde) {
      setWerte(werteVon(kunde === "neu" ? null : kunde));
      setLogo(kunde === "neu" ? null : kunde.logo);
    }
  }, [kunde]);

  const logoWaehlen = async (datei: File | undefined) => {
    if (!datei) return;
    try {
      setLogo(await logoKomprimieren(datei));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Das Bild konnte nicht gelesen werden.");
    }
  };

  const speichern = useMutation({
    mutationFn: async () => {
      const zeile = Object.fromEntries(
        Object.entries(werte).map(([k, v]) => [k, v.trim() || null]),
      );
      zeile.logo = logo;
      const [gespeichert] =
        kunde === "neu"
          ? await daten.insert<Kunde>("kunden", zeile)
          : await daten.update<Kunde>("kunden", `id=eq.${kunde!.id}`, zeile);
      if (!gespeichert) throw new Error("Der Kunde konnte nicht gespeichert werden.");
      return gespeichert.id;
    },
    onSuccess: async (id) => {
      const neu = kunde === "neu";
      await queryClient.invalidateQueries({ queryKey: ["kunden"] });
      toast.success(neu ? "Kunde angelegt" : "Kunde gespeichert");
      onSchliessen();
      if (neu) onAngelegt?.(id);
    },
    onError: (err) =>
      toast.error(
        /duplicate|unique/i.test(err.message) ? "Einen Kunden mit diesem Namen gibt es schon." : err.message,
      ),
  });

  return (
    <Dialog open={kunde !== null} onOpenChange={(o) => !o && onSchliessen()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kunde === "neu" ? "Neuer Kunde" : "Kunde bearbeiten"}</DialogTitle>
          <DialogDescription>
            Name, Anschrift und Kunden-Nr. erscheinen auf den Prüfprotokollen.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            speichern.mutate();
          }}
        >
          <div className={styles.form}>
            <div className={logoStil.logo}>
              <KundenKachel name={werte.name || "?"} logo={logo} groesse="gross" />
              <div className={logoStil.knoepfe}>
                <span className={logoStil.titel}>Firmenlogo</span>
                <div className={logoStil.reihe}>
                  <Button type="button" variant="outline" size="sm" onClick={() => dateiRef.current?.click()}>
                    <ImagePlus size={16} /> {logo ? "Logo ändern" : "Logo wählen"}
                  </Button>
                  {logo && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setLogo(null)}>
                      <X size={16} /> Entfernen
                    </Button>
                  )}
                </div>
                <input
                  ref={dateiRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    logoWaehlen(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
            {FELDER.map((f) => {
              const gemeinsam = {
                value: werte[f.name],
                onChange: (e: { target: { value: string } }) =>
                  setWerte((alt) => ({ ...alt, [f.name]: e.target.value })),
              };
              return (
                <label key={f.name} className={styles.feld}>
                  <span>{f.label}</span>
                  {"mehrzeilig" in f ? (
                    <Textarea rows={2} {...gemeinsam} />
                  ) : (
                    <Input type={"type" in f ? f.type : "text"} {...gemeinsam} />
                  )}
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={onSchliessen}>
              Abbrechen
            </Button>
            <Button type="submit" size="lg" disabled={!werte.name.trim() || speichern.isPending}>
              {speichern.isPending ? "Speichert …" : "Speichern"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
