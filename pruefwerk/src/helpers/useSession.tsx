import { useSyncExternalStore } from "react";
import { supabase } from "./supabase";
import type { Session } from "./dbTypes";

export const useSession = (): Session | null =>
  useSyncExternalStore(
    supabase.subscribe,
    supabase.getSession,
    supabase.getSession,
  );
