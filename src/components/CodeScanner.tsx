import { useEffect, useRef, useState } from "react";
import { Flashlight, FlashlightOff, ScanLine } from "lucide-react";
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
import { istApp } from "../helpers/huelle";
import { toast } from "../helpers/toast";
import { codeZuEtikett } from "../helpers/codeZuEtikett";

const PAUSE_MS = 120;

// "torch" fehlt noch in den Browser-Typen von TypeScript.
const hatLicht = (spur: MediaStreamTrack) =>
  !!(spur.getCapabilities?.() as { torch?: boolean } | undefined)?.torch;
const lichtStellen = (spur: MediaStreamTrack, an: boolean) =>
  spur.applyConstraints({ advanced: [{ torch: an } as MediaTrackConstraintSet] });

function kameraFehler(e: unknown): string {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError")
    return istApp
      ? "Die Kamera ist nicht erlaubt. Bitte in den Einstellungen des Handys unter Apps bei PrüfWerk freigeben."
      : "Die Kamera ist nicht erlaubt. Bitte in den Browser-Einstellungen für diese Seite freigeben.";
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
  /** Kameraspur, deren Licht sich schalten lässt – sonst null */
  const [lichtSpur, setLichtSpur] = useState<MediaStreamTrack | null>(null);
  const [licht, setLicht] = useState(false);

  const lichtUmschalten = async () => {
    if (!lichtSpur) return;
    try {
      await lichtStellen(lichtSpur, !licht);
      setLicht(!licht);
    } catch {
      toast.error("Das Licht lässt sich gerade nicht schalten.");
    }
  };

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
      if (!aktiv) return;
      const spur = strom.getVideoTracks()[0];
      if (hatLicht(spur)) setLichtSpur(spur);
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
      {lichtSpur && (
        <button
          type="button"
          className={`${styles.licht} ${licht ? styles.lichtAn : ""}`}
          onClick={lichtUmschalten}
        >
          {licht ? <FlashlightOff size={20} /> : <Flashlight size={20} />}
          {licht ? "Licht aus" : "Licht an"}
        </button>
      )}
    </div>
  );
};

/** Knopf, der die Kamera öffnet und den Inhalt eines QR- oder Barcodes meldet. */
export const CodeScanner = ({
  onCode,
  hinweis = "Die Nummer wird automatisch übernommen.",
}: {
  onCode: (code: string) => void;
  hinweis?: string;
}) => {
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
              QR-Code oder Barcode in den Rahmen halten. {hinweis}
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
