// Legt den Serverteil zur gebauten App. Eine lokale config.php darf nie ins Paket geraten.
import { cpSync } from "node:fs";

cpSync("server", "dist-webspace", {
  recursive: true,
  filter: (pfad) => !/config\.php$|packen\.mjs$/.test(pfad),
});
