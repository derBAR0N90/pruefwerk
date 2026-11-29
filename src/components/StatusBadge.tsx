import { AlertTriangle, CheckCircle2, Clock, Minus } from "lucide-react";
import { Badge } from "./Badge";
import { pruefStatus } from "../helpers/pruefStatus";

export const StatusBadge = ({ naechste }: { naechste: string | null }) => {
  const s = pruefStatus(naechste);
  if (s.tone === "ueberfaellig")
    return (
      <Badge variant="destructive">
        <AlertTriangle size={14} /> {s.label}
      </Badge>
    );
  if (s.tone === "bald")
    return (
      <Badge variant="warning">
        <Clock size={14} /> {s.label}
      </Badge>
    );
  if (s.tone === "ok")
    return (
      <Badge variant="success">
        <CheckCircle2 size={14} /> {s.label}
      </Badge>
    );
  return (
    <Badge variant="outline">
      <Minus size={14} /> {s.label}
    </Badge>
  );
};
