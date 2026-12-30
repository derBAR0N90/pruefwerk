import { Boxes, Building2, DoorOpen } from "lucide-react";
import type { OrtTyp } from "./dbTypes";

export const ORT_TYPEN: Record<OrtTyp, { label: string; Icon: typeof Boxes }> = {
  gebaeude: { label: "Gebäude", Icon: Building2 },
  raum: { label: "Raum", Icon: DoorOpen },
  container: { label: "Container", Icon: Boxes },
};
