import { useId } from "react";
import styles from "./Logo.module.css";

/** Prüfplakette: Ring mit Monatsstrichen, Kerbe oben, Haken in der Mitte. */
export const Logo = ({ size = 32, animiert = false }: { size?: number; animiert?: boolean }) => {
  const maske = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <mask id={maske}>
        <circle cx="50" cy="50" r="39.5" fill="none" stroke="#fff" strokeWidth="17" />
        <path d="M42 1h16l-8 13z" />
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={i} x="48" y="3" width="4" height="9" rx="2" transform={`rotate(${(i + 1) * 30} 50 50)`} />
        ))}
      </mask>
      <rect
        width="100"
        height="100"
        fill="currentColor"
        mask={`url(#${maske})`}
        className={animiert ? styles.ring : undefined}
      />
      <path
        d="M36 51l10 10 19-22"
        fill="none"
        stroke="var(--logo-haken, #7fdcab)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animiert ? styles.haken : undefined}
      />
    </svg>
  );
};
