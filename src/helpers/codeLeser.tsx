import { BarcodeDetector, prepareZXingModule } from "barcode-detector/ponyfill";
// Kommt mit barcode-detector und wird mit der Seite ausgeliefert, statt von einem fremden Server.
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

prepareZXingModule({
  overrides: {
    locateFile: (pfad: string, basis: string) =>
      pfad.endsWith(".wasm") ? wasmUrl : basis + pfad,
  },
});

const leser = new BarcodeDetector();

/** Inhalt des Codes, der der Bildmitte am nächsten liegt, sonst null. */
export async function codeLesen(video: HTMLVideoElement): Promise<string | null> {
  const codes = await leser.detect(video);
  const abstand = ({ boundingBox: b }: (typeof codes)[number]) =>
    Math.hypot(
      b.x + b.width / 2 - video.videoWidth / 2,
      b.y + b.height / 2 - video.videoHeight / 2,
    );
  codes.sort((a, b) => abstand(a) - abstand(b));
  return codes[0]?.rawValue || null;
}
