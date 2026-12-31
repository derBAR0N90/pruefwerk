/** Stabile Farbe und Anfangsbuchstabe je Kunde, für die Kacheln im Menü und in der Liste. */
export const kundenFarbe = (name: string): { buchstabe: string; farbton: number } => {
  let h = 0;
  for (const z of name) h = (h * 31 + z.charCodeAt(0)) % 360;
  // Nur Blau-Grün-Gold-Bereich, damit es zum Markenton passt
  const palette = [178, 190, 205, 160, 215, 38];
  return { buchstabe: (name.trim()[0] ?? "?").toUpperCase(), farbton: palette[h % palette.length] };
};
