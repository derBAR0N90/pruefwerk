import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { BlockTitel } from "./BlockTitel";
import styles from "../pages/EinstellungenSeite.module.css";
import { Button } from "./Button";
import { Input } from "./Input";
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";

export const PasswortBlock = () => {
  const [alt, setAlt] = useState("");
  const [neu, setNeu] = useState("");

  const aendern = useMutation({
    mutationFn: () => daten.passwortAendern!(alt, neu),
    onSuccess: () => {
      setAlt("");
      setNeu("");
      toast.success("Passwort geändert", { description: "Andere Geräte wurden abgemeldet." });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      className={styles.block}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        aendern.mutate();
      }}
    >
      <BlockTitel Symbol={KeyRound}>Passwort ändern</BlockTitel>
      <div className={styles.raster}>
        <label className={styles.feld}>
          <span>Bisheriges Passwort</span>
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
          />
        </label>
        <label className={styles.feld}>
          <span>Neues Passwort (mindestens 10 Zeichen)</span>
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={neu}
            onChange={(e) => setNeu(e.target.value)}
          />
        </label>
      </div>
      <Button type="submit" variant="outline" className={styles.zurueck} disabled={aendern.isPending}>
        {aendern.isPending ? "Einen Moment …" : "Passwort ändern"}
      </Button>
    </form>
  );
};
