import { Moon, Smartphone, Sun } from "lucide-react";
import styles from "./ThemaWahl.module.css";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
import { Thema, themaSetzen, useThema } from "../helpers/thema";

/** Hell, Dunkel oder so, wie es am Handy/Rechner eingestellt ist. */
export const ThemaWahl = () => {
  const thema = useThema();
  return (
    <div className={styles.wahl}>
      <span className={styles.titel}>Darstellung</span>
      <ToggleGroup
        type="single"
        aria-label="Darstellung"
        className={styles.gruppe}
        value={thema}
        onValueChange={(v) => v && themaSetzen(v as Thema)}
      >
        <ToggleGroupItem value="hell" className={styles.knopf}>
          <Sun size={18} /> Hell
        </ToggleGroupItem>
        <ToggleGroupItem value="dunkel" className={styles.knopf}>
          <Moon size={18} /> Dunkel
        </ToggleGroupItem>
        <ToggleGroupItem value="auto" className={styles.knopf} title="Wie am Gerät eingestellt">
          <Smartphone size={18} /> Auto
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
};
