import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import styles from "../pages/Orte.module.css";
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
import { supabase } from "../helpers/supabase";
import { toast } from "../helpers/toast";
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
  onAngelegt: (id: string) => void;
};

export const KundeForm = ({ kunde, onSchliessen, onAngelegt }: Props) => {
  const queryClient = useQueryClient();
  const [werte, setWerte] = useState<Werte>(() => werteVon(null));

  useEffect(() => {
    if (kunde) setWerte(werteVon(kunde === "neu" ? null : kunde));
  }, [kunde]);

  const speichern = useMutation({
    mutationFn: async () => {
      const zeile = Object.fromEntries(
        Object.entries(werte).map(([k, v]) => [k, v.trim() || null]),
      );
      const [gespeichert] =
        kunde === "neu"
          ? await supabase.insert<Kunde>("kunden", zeile)
          : await supabase.update<Kunde>("kunden", `id=eq.${kunde!.id}`, zeile);
      if (!gespeichert) throw new Error("Der Kunde konnte nicht gespeichert werden.");
      return gespeichert.id;
    },
    onSuccess: async (id) => {
      const neu = kunde === "neu";
      await queryClient.invalidateQueries({ queryKey: ["kunden"] });
      toast.success(neu ? "Kunde angelegt" : "Kunde gespeichert");
      onSchliessen();
      if (neu) onAngelegt(id);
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
