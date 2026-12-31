import { useEffect, useId, useRef, useState } from "react";
import { Input } from "./Input";
import styles from "./VorschlagFeld.module.css";

type Props = {
  label: string;
  value: string;
  onChange: (wert: string) => void;
  vorschlaege: string[];
  placeholder?: string;
};

/** Textfeld, das beim Tippen schon verwendete Werte zur Auswahl anbietet. Freie Eingabe bleibt möglich. */
export const VorschlagFeld = ({ label, value, onChange, vorschlaege, placeholder }: Props) => {
  const id = useId();
  const [offen, setOffen] = useState(false);
  const [aktiv, setAktiv] = useState(-1);
  const zeigen = offen && vorschlaege.length > 0;
  const feld = useRef<HTMLDivElement>(null);
  // Am Handy verdeckt die Tastatur die untere Hälfte: Feld nach oben holen, damit die Liste zu sehen ist.
  useEffect(() => {
    if (zeigen && window.matchMedia("(max-width: 720px)").matches) feld.current?.scrollIntoView({ block: "start" });
  }, [zeigen]);
  const schliessen = () => {
    setOffen(false);
    setAktiv(-1);
  };
  const waehlen = (wert: string) => {
    onChange(wert);
    schliessen();
  };

  return (
    <div ref={feld} className={styles.feld}>
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={zeigen}
        aria-controls={`${id}-liste`}
        aria-activedescendant={zeigen && aktiv >= 0 ? `${id}-${aktiv}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setOffen(true);
          setAktiv(-1);
        }}
        onFocus={() => setOffen(true)}
        onBlur={schliessen}
        onKeyDown={(e) => {
          if (e.key === "Escape") return schliessen();
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOffen(true);
            const n = vorschlaege.length;
            if (n) setAktiv(e.key === "ArrowDown" ? (aktiv + 1) % n : (Math.max(aktiv, 0) - 1 + n) % n);
          }
          if (e.key === "Enter" && zeigen && vorschlaege[aktiv]) {
            e.preventDefault();
            waehlen(vorschlaege[aktiv]);
          }
        }}
      />
      {zeigen && (
        <ul id={`${id}-liste`} role="listbox" aria-label={`Vorschläge für ${label}`} className={styles.liste}>
          {vorschlaege.map((v, i) => (
            <li
              key={v}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === aktiv}
              className={styles.eintrag}
              // Sonst verliert das Feld den Fokus und die Liste ist zu, bevor der Klick ankommt.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => waehlen(v)}
            >
              {v}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
