import { useId } from "react";
import styles from "./Logo.module.css";

type Props = {
  size?: number;
  /** Der Ring läuft auf, dann setzt sich der Haken; nach 15 Sekunden Pause wieder von vorn. */
  animiert?: boolean;
};

/** Prüfplakette: Ring mit Monatsstrichen, Kerbe oben, Haken in der Mitte. */
export const Logo = ({ size = 32, animiert = false }: Props) => {
  const maske = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={animiert ? styles.animiert : undefined}
    >
      {/* Feste Maße: Der Browser rechnet die Maske sonst ohne Strichbreite und schneidet den Ring an */}
      <mask id={maske} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <circle cx="50" cy="50" r="39.5" fill="none" stroke="#fff" strokeWidth="17" />
        <path d="M42 1h16l-8 13z" />
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={i} x="48" y="3" width="4" height="9" rx="2" transform={`rotate(${(i + 1) * 30} 50 50)`} />
        ))}
      </mask>
      <g mask={`url(#${maske})`}>
        {/* Etwas breiter als der Ring der Maske, damit deren Kante allein die Form bestimmt */}
        <circle
          className={styles.ring}
          cx="50"
          cy="50"
          r="39.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="20"
          pathLength="100"
          transform="rotate(-90 50 50)"
        />
      </g>
      <path
        className={styles.haken}
        d="M36 51l10 10 19-22"
        fill="none"
        stroke="var(--logo-haken, #7fdcab)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="100"
      />
    </svg>
  );
};
