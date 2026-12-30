/** Kleinstes Rechteck um alles Sichtbare; null, wenn das Bild nirgends durchsichtig ist. */
export function sichtbarerBereich(rgba: Uint8ClampedArray, breite: number, hoehe: number) {
  let durchsichtig = false;
  let links = breite, oben = hoehe, rechts = -1, unten = -1;
  for (let y = 0, i = 3; y < hoehe; y++)
    for (let x = 0; x < breite; x++, i += 4) {
      if (rgba[i] < 250) durchsichtig = true;
      if (rgba[i] < 12) continue;
      if (x < links) links = x;
      if (x > rechts) rechts = x;
      if (y < oben) oben = y;
      if (y > unten) unten = y;
    }
  if (!durchsichtig || rechts < 0) return null;
  return { x: links, y: oben, breite: rechts - links + 1, hoehe: unten - oben + 1 };
}

const alsBlob = (canvas: HTMLCanvasElement, typ: string, qualitaet: number) =>
  new Promise<Blob>((ok, fehler) =>
    canvas.toBlob(
      (b) => (b ? ok(b) : fehler(new Error("Foto konnte nicht verarbeitet werden."))),
      typ,
      qualitaet,
    ),
  );

// Verkleinert ein Kamerafoto (Tablet-Fotos sind oft 5–10 MB) auf eine
// handliche JPEG-Datei, bevor es hochgeladen wird. Freigestellte Bilder
// bleiben durchsichtig und werden auf das Gerät zugeschnitten.
export async function bildKomprimieren(
  datei: File,
  maxSeite = 1600,
  qualitaet = 0.8,
): Promise<Blob> {
  const bitmap = await createImageBitmap(datei);
  const faktor = Math.min(1, maxSeite / Math.max(bitmap.width, bitmap.height));
  const breite = Math.round(bitmap.width * faktor);
  const hoehe = Math.round(bitmap.height * faktor);
  const canvas = document.createElement("canvas");
  canvas.width = breite;
  canvas.height = hoehe;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Foto konnte nicht verarbeitet werden.");
  ctx.drawImage(bitmap, 0, 0, breite, hoehe);
  bitmap.close();
  if (datei.type !== "image/jpeg") {
    const b = sichtbarerBereich(ctx.getImageData(0, 0, breite, hoehe).data, breite, hoehe);
    if (b) {
      const ausschnitt = ctx.getImageData(b.x, b.y, b.breite, b.hoehe);
      canvas.width = b.breite;
      canvas.height = b.hoehe;
      ctx.putImageData(ausschnitt, 0, 0);
      // Kann der Browser kein WebP schreiben, liefert er von selbst PNG.
      return alsBlob(canvas, "image/webp", 0.86);
    }
  }
  return alsBlob(canvas, "image/jpeg", qualitaet);
}

const ENDUNG: Record<string, string> = { "image/webp": "webp", "image/png": "png" };
export const fotoEndung = (foto: Blob) => ENDUNG[foto.type] ?? "jpg";

/** Freigestellte Fotos haben eine andere Endung als Kamerafotos (.jpg). */
export const istFreigestellt = (pfad: string | null | undefined) => /\.(webp|png)$/.test(pfad ?? "");
