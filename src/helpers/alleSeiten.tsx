const SEITE = 1000;

// Supabase liefert höchstens 1000 Zeilen auf einmal – deshalb seitenweise laden.
export async function alleSeiten<T>(
  laden: (ab: number, anzahl: number) => Promise<T[]>,
): Promise<T[]> {
  const alle: T[] = [];
  for (;;) {
    const teil = await laden(alle.length, SEITE);
    alle.push(...teil);
    if (teil.length < SEITE) return alle;
  }
}
