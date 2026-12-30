import { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./Select.module.css";

type Props = {
  value: string;
  onValueChange: (wert: string) => void;
  className?: string;
  "aria-label": string;
  /** <option>-Elemente */
  children: ReactNode;
};

// Bewusst die eingebaute Auswahl des Geräts: Handys zeigen und scrollen sie selbst.
export const Select = ({ value, onValueChange, className, children, ...rest }: Props) => (
  <span className={[styles.huelle, className].filter(Boolean).join(" ")}>
    <select
      className={styles.feld}
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      {...rest}
    >
      {children}
    </select>
    <ChevronDown size={18} className={styles.pfeil} aria-hidden />
  </span>
);
