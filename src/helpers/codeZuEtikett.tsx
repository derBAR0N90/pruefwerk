/**
 * Macht aus dem Inhalt eines QR- oder Barcodes die Etiketten-ID.
 * Enthält ein QR-Code eine Internetadresse mit genau einer längeren Nummer, zählt diese Nummer.
 */
export function codeZuEtikett(code: string): string {
  const text = code.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (/^https?:\/\//i.test(text)) {
    const nummern = text.match(/\d{6,}/g);
    if (nummern?.length === 1) return nummern[0];
  }
  return text;
}
