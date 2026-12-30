import type { ReactNode } from "react";

const ZEICHEN: Record<1 | 2 | 3, { name: string; form: ReactNode }> = {
  1: {
    name: "I",
    form: (
      <>
        <circle cx={24} cy={24} r={20} />
        <path d="M24 11 v13 M13 24 h22 M17 30 h14 M21 36 h6" />
      </>
    ),
  },
  2: {
    name: "II",
    form: (
      <>
        <rect x={6} y={6} width={36} height={36} />
        <rect x={15} y={15} width={18} height={18} />
      </>
    ),
  },
  3: {
    name: "III",
    form: (
      <>
        <path d="M24 3 L45 24 L24 45 L3 24 Z" />
        <path d="M18 17 v14 M24 17 v14 M30 17 v14" />
      </>
    ),
  },
};

/** Zeichen der Schutzklasse, wie es auf dem Typenschild steht. */
export const SchutzklasseSymbol = ({ klasse, className }: { klasse: 1 | 2 | 3; className?: string }) => (
  <svg
    viewBox="0 0 48 48"
    className={className}
    role="img"
    aria-label={`Zeichen für Schutzklasse ${ZEICHEN[klasse].name}`}
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <title>{`Schutzklasse ${ZEICHEN[klasse].name}`}</title>
    {ZEICHEN[klasse].form}
  </svg>
);
