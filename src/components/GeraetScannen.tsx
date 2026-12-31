import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./GeraetScannen.module.css";
import { Button } from "./Button";
import { CodeScanner } from "./CodeScanner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./Dialog";
import { daten } from "../helpers/daten";
import { toast } from "../helpers/toast";
import { useKunden } from "../helpers/useKunden";
import type { Betriebsmittel, Kunde } from "../helpers/dbTypes";

type Treffer = Pick<Betriebsmittel, "id" | "kunde_id" | "geraeteart" | "hersteller">;
type Props = { kunde: Kunde | null; onAnlegen: (etikett: string) => void };

/**
 * Öffnet das Gerät zum gescannten Etikett. Gesucht wird bei allen Kunden, der gewählte geht vor:
 * Dieselbe Nummer kann es bei mehreren Kunden geben.
 */
export const GeraetScannen = ({ kunde, onAnlegen }: Props) => {
  const navigate = useNavigate();
  const kunden = useKunden();
  const [offen, setOffen] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ code: string; treffer: Treffer[] }>({ code: "", treffer: [] });
  const { code, treffer } = ergebnis;
  const kundenName = (id: string) => kunden.data?.find((k) => k.id === id)?.name ?? "Unbekannter Kunde";

  const suchen = async (gescannt: string) => {
    try {
      const gefunden = await daten.select<Treffer>(
        "betriebsmittel",
        `select=id,kunde_id,geraeteart,hersteller&etiketten_id=eq.${encodeURIComponent(gescannt)}`,
      );
      const eigenes = gefunden.find((g) => g.kunde_id === kunde?.id);
      const eindeutig = eigenes ?? (gefunden.length === 1 ? gefunden[0] : null);
      if (!eindeutig) {
        setErgebnis({ code: gescannt, treffer: gefunden });
        setOffen(true);
        return;
      }
      if (kunde && !eigenes) toast(`Dieses Gerät gehört zu ${kundenName(eindeutig.kunde_id)}.`);
      navigate(`/geraet/${eindeutig.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Das Gerät konnte nicht gesucht werden.");
    }
  };

  return (
    <>
      <CodeScanner onCode={suchen} hinweis="Das passende Gerät öffnet sich automatisch." />
      <Dialog open={offen} onOpenChange={setOffen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{treffer.length ? "Welches Gerät?" : "Gerät nicht gefunden"}</DialogTitle>
            <DialogDescription>
              {treffer.length
                ? `Das Etikett ${code} gibt es bei mehreren Kunden.`
                : `Zum Etikett ${code} gibt es noch kein Gerät.`}
            </DialogDescription>
          </DialogHeader>
          {treffer.length > 0 && (
            <div className={styles.auswahl}>
              {treffer.map((g) => (
                <Button key={g.id} variant="outline" size="lg" onClick={() => navigate(`/geraet/${g.id}`)}>
                  {kundenName(g.kunde_id)}: {g.geraeteart || g.hersteller || "Ohne Bezeichnung"}
                </Button>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOffen(false)}>
              Abbrechen
            </Button>
            {treffer.length === 0 && (
              <Button
                size="lg"
                onClick={() => {
                  setOffen(false);
                  onAnlegen(code);
                }}
              >
                Gerät anlegen
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
