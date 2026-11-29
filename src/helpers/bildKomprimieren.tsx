// Verkleinert ein Kamerafoto (Tablet-Fotos sind oft 5–10 MB) auf eine
// handliche JPEG-Datei, bevor es hochgeladen wird.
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
  return await new Promise<Blob>((ok, fehler) =>
    canvas.toBlob(
      (b) =>
        b ? ok(b) : fehler(new Error("Foto konnte nicht verarbeitet werden.")),
      "image/jpeg",
      qualitaet,
    ),
  );
}
