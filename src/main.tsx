import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import "./schriften.css";
import "./base.css";
import "./global.css";
import { daten } from "./helpers/daten";
import { huelleStarten, istApp } from "./helpers/huelle";
import { themaStarten, useIstDunkel } from "./helpers/thema";
import { AuthGate } from "./components/AuthGate";
import Kunden from "./pages/Kunden";
import { KundeRahmen } from "./pages/KundeRahmen";
import Geraete from "./pages/Geraete";
import Orte from "./pages/Orte";
import Geraet from "./pages/Geraet";
import EinstellungenSeite from "./pages/EinstellungenSeite";
import Hilfe from "./pages/Hilfe";
import Pruefung from "./pages/Pruefung";
import Protokoll from "./pages/Protokoll";
import Ueberfaellig from "./pages/Ueberfaellig";

themaStarten();
huelleStarten();

// Offline-Hülle, damit die installierte App auch ohne Netz startet.
if (!istApp && import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

const Hinweise = () => (
  <Toaster position="top-center" richColors theme={useIstDunkel() ? "dark" : "light"} />
);

// Ohne Internet hielte die Bibliothek sonst auch Zugriffe auf das Gerät selbst zurück.
const networkMode = daten.lokal ? "always" : "online";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, staleTime: 30_000, networkMode },
    mutations: { networkMode },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <AuthGate>
          <Routes>
            <Route path="/" element={<Kunden />} />
            <Route path="/kunde/:kundeId" element={<KundeRahmen />}>
              <Route index element={<Geraete />} />
              <Route path="orte" element={<Orte />} />
              <Route path="protokoll" element={<Protokoll />} />
              <Route path="ueberfaellig" element={<Ueberfaellig />} />
            </Route>
            <Route element={<KundeRahmen />}>
              <Route path="/geraete" element={<Geraete />} />
              <Route path="/orte" element={<Orte />} />
              <Route path="/protokoll" element={<Protokoll />} />
              <Route path="/ueberfaellig" element={<Ueberfaellig />} />
            </Route>
            <Route path="/einstellungen" element={<EinstellungenSeite />} />
            <Route path="/hilfe" element={<Hilfe />} />
            <Route path="/geraet/:geraetId" element={<Geraet />} />
            <Route path="/pruefung/:geraetId" element={<Pruefung />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthGate>
      </HashRouter>
      <Hinweise />
    </QueryClientProvider>
  </StrictMode>,
);
