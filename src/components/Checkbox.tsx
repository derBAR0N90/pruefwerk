import { InputHTMLAttributes } from "react";
import { Check } from "lucide-react";
import styles from "./Checkbox.module.css";
export const Checkbox = ({ className, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) => (
  <span className={[styles.box, className].filter(Boolean).join(" ")}>
    <input type="checkbox" className={styles.input} {...p} />
    <span className={styles.mark}><Check size={18} strokeWidth={3} /></span>
  </span>
);
