import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const datei = (pfad: string) => fileURLToPath(new URL(pfad, import.meta.url));

// "vite build" baut die Fassung mit Supabase, "--mode webspace" die für den eigenen Webspace.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "#datenquelle": datei(
        mode === "webspace" ? "./src/helpers/webspace.ts" : "./src/helpers/supabase.tsx",
      ),
    },
  },
  build: mode === "webspace" ? { outDir: "dist-webspace" } : {},
}));
