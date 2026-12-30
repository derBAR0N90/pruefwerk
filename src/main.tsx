import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import "./base.css";
import "./global.css";
import { AuthGate } from "./components/AuthGate";
import Kunden from "./pages/Kunden";
import { KundeRahmen } from "./pages/KundeRahmen";
import Geraete from "./pages/Geraete";
import Orte from "./pages/Orte";
import Geraet from "./pages/Geraet";
import Pruefung from "./pages/Pruefung";
import Protokoll from "./pages/Protokoll";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 30_000 } },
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
            </Route>
            <Route path="/geraet/:geraetId" element={<Geraet />} />
            <Route path="/pruefung/:geraetId" element={<Pruefung />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthGate>
      </HashRouter>
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  </StrictMode>,
);
