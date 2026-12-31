// Einfacher Offline-Speicher: Die Programmdateien der Seite werden beim Besuch abgelegt,
// damit die App auch ohne Netz startet. Daten (Supabase) werden nie zwischengespeichert.
const NAME = "pruefwerk-huelle-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(["./", "./manifest.webmanifest"]).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Erst das Netz (damit Updates sofort ankommen), ohne Netz der gemerkte Stand.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const kopie = res.clone();
          caches.open(NAME).then((c) => c.put(req, kopie));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("./"))),
  );
});
