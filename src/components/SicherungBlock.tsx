import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, ShieldCheck, Upload } from "lucide-react";
import { BlockTitel } from "./BlockTitel";
import styles from "../pages/EinstellungenSeite.module.css";
import { Button } from "./Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./Dialog";
import { daten } from "../helpers/daten";
import {
  Sicherung,
  sicherungEinspielen,
  sicherungHerunterladen,
  sicherungLesen,
} from "../helpers/sicherung";
import { istApp } from "../helpers/huelle";
import { toast } from "../helpers/toast";

const inhalt = (s: Sicherung) =>
  `Kunden: ${s.tabellen.kunden.length}, Orte: ${s.tabellen.containers.length}, Geräte: ${s.tabellen.betriebsmittel.length}, Prüfungen: ${s.tabellen.pruefungen.length}, Fotos: ${s.fotos.length}`;

export const SicherungBlock = () => {
  const queryClient = useQueryClient();
  const dateiwahl = useRef<HTMLInputElement>(null);
  const [gewaehlt, setGewaehlt] = useState<Sicherung | null>(null);

  const herunterladen = useMutation({
    mutationFn: sicherungHerunterladen,
    onSuccess: (s) => s && toast.success("Sicherung erstellt", { description: inhalt(s) }),
    onError: (e) => toast.error(e.message),
  });

  const einspielen = useMutation({
    mutationFn: sicherungEinspielen,
    onSuccess: (_, s) => toast.success("Sicherung eingespielt", { description: inhalt(s) }),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      setGewaehlt(null);
      return queryClient.resetQueries({ predicate: (q) => q.queryKey[0] !== "zugelassen" });
    },
  });

  const lesen = async (datei: File | undefined) => {
    if (!datei) return;
    try {
      setGewaehlt(sicherungLesen(await datei.text()));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Die Datei konnte nicht gelesen werden.");
    }
  };

  return (
    <section className={styles.block}>
      <div>
        <BlockTitel Symbol={ShieldCheck}>Sicherung</BlockTitel>
        <p className={styles.text}>
          {daten.lokal && "Deine Daten liegen nur auf diesem Gerät. "}
          Alle Kunden, Orte, Geräte, Prüfungen und Fotos in einer Datei. Bewahre sie an einem
          sicheren Ort auf, sie enthält deine Kundendaten.
        </p>
      </div>
      <div className={styles.knoepfe}>
        <Button
          type="button"
          variant="outline"
          disabled={herunterladen.isPending}
          onClick={() => herunterladen.mutate()}
        >
          <Download size={18} />
          {herunterladen.isPending ? "Wird erstellt …" : istApp ? "Sicherung speichern" : "Sicherung herunterladen"}
        </Button>
        {daten.wiederherstellen && (
          <>
            <Button type="button" variant="outline" onClick={() => dateiwahl.current?.click()}>
              <Upload size={18} /> Sicherung einspielen
            </Button>
            <input
              ref={dateiwahl}
              type="file"
              // In der App graut Android sonst Dateien aus, die per Mail oder Messenger kamen
              accept={istApp ? undefined : ".json,application/json"}
              hidden
              aria-label="Sicherungsdatei"
              onChange={(e) => {
                lesen(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>

      <Dialog
        open={!!gewaehlt}
        onOpenChange={(offen) => !offen && !einspielen.isPending && setGewaehlt(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sicherung einspielen?</DialogTitle>
            <DialogDescription>
              {gewaehlt &&
                `Stand vom ${new Date(gewaehlt.erstellt).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}. ${inhalt(gewaehlt)}.`}{" "}
              Alles, was jetzt in der App steht, wird dadurch ersetzt. Das lässt sich nicht rückgängig
              machen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="lg"
              disabled={einspielen.isPending}
              onClick={() => setGewaehlt(null)}
            >
              Abbrechen
            </Button>
            <Button
              variant="destructive"
              size="lg"
              disabled={einspielen.isPending}
              onClick={() => gewaehlt && einspielen.mutate(gewaehlt)}
            >
              {einspielen.isPending ? "Wird eingespielt …" : "Alles ersetzen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
