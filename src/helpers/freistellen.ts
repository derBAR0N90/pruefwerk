/** Ab hier gilt ein Farbwert als weiß; etwas Luft für das Rauschen in JPG-Bildern. */
const WEISS = 236;
/** So viele Pixel weit wird die Kante weich gezeichnet. */
const KANTE = 2;

/**
 * Macht den weißen Hintergrund durchsichtig, der vom Bildrand aus erreichbar ist. Weiße Flächen
 * innerhalb des Motivs (z. B. ein Display) bleiben. Ändert `rgba`; false = kein weißer Hintergrund.
 */
export function weissEntfernen(rgba: Uint8ClampedArray, breite: number, hoehe: number): boolean {
  const n = breite * hoehe;
  const dunkelster = (i: number) => Math.min(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const weiss = (i: number) => rgba[i * 4 + 3] > 250 && dunkelster(i) >= WEISS;

  const rand: number[] = [];
  for (let x = 0; x < breite; x++) rand.push(x, n - breite + x);
  for (let y = 1; y < hoehe - 1; y++) rand.push(y * breite, y * breite + breite - 1);
  const start = rand.filter(weiss);
  if (start.length < rand.length * 0.3) return false;

  /** 1 = Hintergrund, ab 2 = Abstand der Kantenpixel dazu */
  const marke = new Uint8Array(n);
  const nachbarn = (i: number) => {
    const x = i % breite;
    return [x > 0 ? i - 1 : -1, x < breite - 1 ? i + 1 : -1, i - breite, i + breite].filter((j) => j >= 0 && j < n);
  };
  const stapel: number[] = [];
  for (const i of start) if (!marke[i]) stapel.push(i), (marke[i] = 1);
  const grund = [...stapel];
  while (stapel.length > 0)
    for (const j of nachbarn(stapel.pop()!))
      if (!marke[j] && weiss(j)) stapel.push(j), grund.push(j), (marke[j] = 1);

  // Kantenpixel sind mit Weiß gemischt: Anteil des Motivs schätzen und das Weiß herausrechnen.
  const original = rgba.slice();
  let schicht = grund;
  for (let abstand = 2; abstand < 2 + KANTE; abstand++) {
    const naechste: number[] = [];
    for (const i of schicht)
      for (const j of nachbarn(i)) if (!marke[j]) naechste.push(j), (marke[j] = abstand);
    schicht = naechste;
    for (const i of schicht) {
      const x = i % breite, y = (i - x) / breite;
      let motiv = 255;
      for (let v = Math.max(0, y - 2); v <= Math.min(hoehe - 1, y + 2); v++)
        for (let u = Math.max(0, x - 2); u <= Math.min(breite - 1, x + 2); u++) {
          const k = (v * breite + u) * 4;
          motiv = Math.min(motiv, original[k], original[k + 1], original[k + 2]);
        }
      const eigen = Math.min(original[i * 4], original[i * 4 + 1], original[i * 4 + 2]);
      const anteil = motiv >= 255 ? 1 : Math.min(1, Math.max(0.02, (255 - eigen) / (255 - motiv)));
      for (let k = i * 4; k < i * 4 + 3; k++) rgba[k] = Math.round((original[k] - 255 * (1 - anteil)) / anteil);
      rgba[i * 4 + 3] = Math.round(255 * anteil);
    }
  }
  for (const i of grund) rgba[i * 4 + 3] = 0;
  return true;
}
