import { sichtbarerBereich } from "./bildKomprimieren";
import { weissEntfernen } from "./freistellen";

/** Kleinstes Rechteck um alles, was sich vom Hintergrund (Farbe der linken oberen Ecke) abhebt. */
function inhalt(rgba: Uint8ClampedArray, breite: number, hoehe: number) {
  const durchsichtig = sichtbarerBereich(rgba, breite, hoehe);
  if (durchsichtig) return durchsichtig;
  const [r, g, b] = rgba;
  let links = breite, oben = hoehe, rechts = -1, unten = -1;
  for (let y = 0, i = 0; y < hoehe; y++)
    for (let x = 0; x < breite; x++, i += 4) {
      const abstand = Math.abs(rgba[i] - r) + Math.abs(rgba[i + 1] - g) + Math.abs(rgba[i + 2] - b);
      if (abstand < 90) continue;
      if (x < links) links = x;
      if (x > rechts) rechts = x;
      if (y < oben) oben = y;
      if (y > unten) unten = y;
    }
  if (rechts < 0) return null;
  return { x: links, y: oben, breite: rechts - links + 1, hoehe: unten - oben + 1 };
}

/**
 * Verkleinert ein gewähltes Bild zu einem Logo (Data-URL). Leerer Rand ringsum wird abgeschnitten,
 * damit das Logo später die ganze Kachel füllt. Mit `freistellen` verschwindet stattdessen nur ein
 * weißer Hintergrund; ein farbiger gehört zum Logo und bleibt ganz erhalten.
 */
export async function logoKomprimieren(datei: Blob, freistellen = false): Promise<string> {
  const bitmap = await createImageBitmap(datei).catch(() => {
    throw new Error("Dieses Bild kann nicht gelesen werden. Bitte ein PNG oder JPG wählen.");
  });
  try {
    const voll = document.createElement("canvas");
    // Handyfotos vorab verkleinern, damit Randsuche und Freistellen schnell bleiben.
    const vorab = freistellen ? Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height)) : 1;
    voll.width = Math.max(1, Math.round(bitmap.width * vorab));
    voll.height = Math.max(1, Math.round(bitmap.height * vorab));
    const vctx = voll.getContext("2d", { willReadFrequently: true });
    if (!vctx) throw new Error("Das Bild konnte nicht verarbeitet werden.");
    vctx.drawImage(bitmap, 0, 0, voll.width, voll.height);
    const pixel = vctx.getImageData(0, 0, voll.width, voll.height);
    if (freistellen && weissEntfernen(pixel.data, voll.width, voll.height)) vctx.putImageData(pixel, 0, 0);
    const suche = freistellen ? sichtbarerBereich : inhalt;
    const bereich =
      suche(pixel.data, voll.width, voll.height) ??
      { x: 0, y: 0, breite: voll.width, hoehe: voll.height };
    // Ein schmaler Streifen innen, damit weiche Ränder und Bildrauschen nicht als Rand stehen bleiben
    const rand = freistellen ? 0 : Math.floor(Math.min(bereich.breite, bereich.hoehe) * 0.015);
    if (bereich.breite > rand * 4 && bereich.hoehe > rand * 4) {
      bereich.x += rand;
      bereich.y += rand;
      bereich.breite -= rand * 2;
      bereich.hoehe -= rand * 2;
    }
    for (const maxSeite of freistellen ? [384, 256, 192, 128, 96] : [192, 128, 96]) {
      const faktor = Math.min(1, maxSeite / Math.max(bereich.breite, bereich.hoehe));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bereich.breite * faktor));
      canvas.height = Math.max(1, Math.round(bereich.hoehe * faktor));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Das Bild konnte nicht verarbeitet werden.");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(voll, bereich.x, bereich.y, bereich.breite, bereich.hoehe, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/webp", 0.85);
      if (url.length <= 60_000) return url;
    }
    throw new Error("Das Bild ist zu aufwendig. Bitte ein einfacheres Logo wählen.");
  } finally {
    bitmap.close();
  }
}
