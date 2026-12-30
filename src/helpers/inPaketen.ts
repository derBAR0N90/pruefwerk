/** Fragt lange Listen in Stücken ab, damit weder Adresse noch Antwort zu groß werden. */
export async function inPaketen<T, R>(
  liste: T[],
  groesse: number,
  holen: (paket: T[]) => Promise<R[]>,
): Promise<R[]> {
  const pakete: T[][] = [];
  for (let i = 0; i < liste.length; i += groesse) pakete.push(liste.slice(i, i + groesse));
  return (await Promise.all(pakete.map(holen))).flat();
}
