import { ReactNode } from "react";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { Einstellungen, useEinstellungen } from "../helpers/useEinstellungen";

/**
 * Lädt die Einstellungen bei jedem Öffnen frisch (sie können am anderen Gerät geändert
 * worden sein) und zeigt erst dann den Inhalt. Beim Fehler bewusst kein
 * Rückfall auf Standardwerte: Sonst würde still mit falschen Grenzwerten geprüft.
 */
export const MitEinstellungen = ({ children }: { children: (e: Einstellungen) => ReactNode }) => {
  const e = useEinstellungen();
  if (e.isFetchedAfterMount && e.isError)
    return (
      <div role="alert">
        <p>Deine Einstellungen konnten nicht geladen werden: {e.error.message}</p>
        <Button variant="outline" size="lg" onClick={() => e.refetch()}>
          Noch einmal versuchen
        </Button>
      </div>
    );
  if (e.isFetchedAfterMount && e.data) return children(e.data);
  return <Skeleton style={{ height: "24rem", borderRadius: "var(--radius-md)" }} />;
};
