import { useEffect, useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import styles from "./CodeScanner.module.css";
import { Button } from "./Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./Dialog";
import { codeZuEtikett } from "../helpers/codeZuEtikett";

const PAUSE_MS = 120;

function kameraFehler(e: unknown): string {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError")
    return "Die Kamera ist nicht erlaubt. Bitte in den Browser-Einstellungen für diese Seite freigeben.";
  if (name === "NotFoundError") return "An diesem Gerät wurde keine Kamera gefunden.";
  if (name === "NotReadableError")
    return "Die Kamera wird gerade von einer anderen App benutzt.";
  return "Der Scanner konnte nicht gestartet werden. Bitte die Nummer von Hand eintragen.";
}

const Kamera = ({ onCode }: { onCode: (code: string) => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    let strom: MediaStream | undefined;

    const starten = async () => {
      const video = videoRef.current!;
      strom = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      // Fenster schon wieder zu, während noch nach der Erlaubnis gefragt wurde
      if (!aktiv) return strom.getTracks().forEach((t) => t.stop());
      video.srcObject = strom;
      await video.play();
      const { codeLesen } = await import("../helpers/codeLeser");

      // Erst zweimal hintereinander gleich gelesen gilt – schützt vor Lesefehlern.
      let vorher = "";
      while (aktiv) {
        const code = codeZuEtikett((await codeLesen(video)) ?? "");
        if (!aktiv) return;
        if (code && code === vorher) return onCodeRef.current(code);
        if (code) vorher = code;
        await new Promise((r) => setTimeout(r, PAUSE_MS));
      }
    };

    starten().catch((e) => {
      strom?.getTracks().forEach((t) => t.stop());
      if (aktiv) setFehler(kameraFehler(e));
    });
    return () => {
      aktiv = false;
      strom?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (fehler)
    return (
      <p className={styles.fehler} role="alert">
        {fehler}
      </p>
    );
  return (
    <div className={styles.bild}>
      <video ref={videoRef} className={styles.video} muted playsInline />
      <div className={styles.rahmen} />
    </div>
  );
};

/** Knopf, der die Kamera öffnet und den Inhalt eines QR- oder Barcodes meldet. */
export const CodeScanner = ({ onCode }: { onCode: (code: string) => void }) => {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => setOffen(true)}>
        <ScanLine size={20} /> Scannen
      </Button>
      <Dialog open={offen} onOpenChange={setOffen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Etikett scannen</DialogTitle>
            <DialogDescription>
              QR-Code oder Barcode in den Rahmen halten. Die Nummer wird automatisch übernommen.
            </DialogDescription>
          </DialogHeader>
          <Kamera
            onCode={(code) => {
              setOffen(false);
              navigator.vibrate?.(80);
              onCode(code);
            }}
          />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOffen(false)}>
              Abbrechen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
