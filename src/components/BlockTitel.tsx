import type { LucideIcon } from "lucide-react";
import styles from "../pages/EinstellungenSeite.module.css";

/** Überschrift eines Einstellungsblocks mit Glas-Symbolkachel. */
export const BlockTitel = ({ Symbol, children }: { Symbol: LucideIcon; children: string }) => (
  <h2 className={styles.h2}>
    <span className={styles.chip} aria-hidden="true">
      <Symbol size={20} />
    </span>
    {children}
  </h2>
);
