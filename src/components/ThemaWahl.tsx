import { Moon, Smartphone, Sun } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
import { Thema, themaSetzen, useThema } from "../helpers/thema";

/** Hell, Dunkel oder so, wie es am Handy/Rechner eingestellt ist. */
export const ThemaWahl = () => {
  const thema = useThema();
  return (
      <ToggleGroup
        type="single"
        aria-label="Darstellung"
        size="lg"
        value={thema}
        onValueChange={(v) => v && themaSetzen(v as Thema)}
      >
        <ToggleGroupItem value="hell">
          <Sun size={18} /> Hell
        </ToggleGroupItem>
        <ToggleGroupItem value="dunkel">
          <Moon size={18} /> Dunkel
        </ToggleGroupItem>
        <ToggleGroupItem value="auto" title="Wie am Gerät eingestellt">
          <Smartphone size={18} /> Auto
        </ToggleGroupItem>
      </ToggleGroup>
  );
};
