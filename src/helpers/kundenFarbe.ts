/** Stabile Blau-/Grautöne und Anfangsbuchstabe je Kunde, für die Glaskacheln im Menü und in der Liste. */
const STUFEN = [
  [206, 34, 66, 38],
  [212, 40, 62, 34],
  [200, 26, 60, 36],
  [218, 36, 66, 40],
  [196, 22, 54, 32],
  [208, 30, 70, 44],
] as const;

export const kundenFarbe = (name: string): { buchstabe: string; stil: Record<string, string> } => {
  let h = 0;
  for (const z of name) h = (h * 31 + z.charCodeAt(0)) % 360;
  const [farbton, saettigung, hell, dunkel] = STUFEN[h % STUFEN.length];
  return {
    buchstabe: (name.trim()[0] ?? "?").toUpperCase(),
    stil: {
      "--k1": `hsl(${farbton} ${saettigung}% ${hell}%)`,
      "--k2": `hsl(${farbton} ${saettigung + 8}% ${dunkel}%)`,
    },
  };
};
