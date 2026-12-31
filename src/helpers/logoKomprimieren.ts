/** Verkleinert ein gewähltes Bild zu einem quadratischen Logo (Data-URL), ohne es zu verzerren. */
export async function logoKomprimieren(datei: File): Promise<string> {
  const bitmap = await createImageBitmap(datei);
  try {
    for (const seite of [128, 96, 64]) {
      const canvas = document.createElement("canvas");
      canvas.width = seite;
      canvas.height = seite;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Das Bild konnte nicht verarbeitet werden.");
      const faktor = Math.min(seite / bitmap.width, seite / bitmap.height);
      const b = bitmap.width * faktor;
      const h = bitmap.height * faktor;
      ctx.drawImage(bitmap, (seite - b) / 2, (seite - h) / 2, b, h);
      const url = canvas.toDataURL("image/webp", 0.85);
      if (url.length <= 60_000) return url;
    }
    throw new Error("Das Bild ist zu aufwendig. Bitte ein einfacheres Logo wählen.");
  } finally {
    bitmap.close();
  }
}
