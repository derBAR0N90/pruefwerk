import { useSyncExternalStore } from "react";
import { daten } from "./daten";
import type { Session } from "./dbTypes";

export const useSession = (): Pick<Session, "email"> | null =>
  useSyncExternalStore(
    daten.subscribe,
    daten.getSession,
    daten.getSession,
  );
