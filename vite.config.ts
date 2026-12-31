import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const datei = (pfad: string) => fileURLToPath(new URL(pfad, import.meta.url));

// "vite build" baut die Fassung mit Supabase, "--mode webspace" die für den eigenen Webspace
// und "--mode lokal" die, die alles auf dem Gerät speichert.
const ABLAGE: Record<string, string> = {
  webspace: "./src/helpers/webspace.ts",
  lokal: "./src/helpers/lokal.ts",
};

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "#datenquelle": datei(ABLAGE[mode] ?? "./src/helpers/supabase.tsx"),
    },
  },
  build: ABLAGE[mode] ? { outDir: `dist-${mode}` } : {},
}));
