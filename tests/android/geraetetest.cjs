// Prüft die App auf einem angeschlossenen (nachgebildeten) Gerät: node tests/android/geraetetest.cjs [Teil …]
// Ablauf auf GitHub: .github/workflows/android.yml
const { _android } = require("playwright-core"),
  fs = require("fs"),
  assert = require("assert"),
  cp = require("child_process");
const PKG = "de.pruefwerk.app",
  ADB = "adb",
  O = process.env.AUSGABE || "geraetetest";
fs.mkdirSync(O, { recursive: true });
const T = 30000,
  warte = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => cp.execFileSync(ADB, a, { encoding: "utf8", maxBuffer: 1e8 });
const bild = (n) =>
  fs.writeFileSync(
    `${O}/${n}.png`,
    cp.execFileSync(ADB, ["exec-out", "screencap", "-p"], { maxBuffer: 1e8 }),
  );
// Bedienung außerhalb der App (Druckdialog, Dateiauswahl) über die Oberfläche
const baum = () => {
  for (let i = 0; i < 6; i++) {
    try {
      adb("shell", "uiautomator", "dump", "/sdcard/b.xml");
      return adb("shell", "cat", "/sdcard/b.xml");
    } catch {}
  }
  return "";
};
const knoten = (x, re) =>
  [...x.matchAll(/<node [^>]*>/g)]
    .map((m) => m[0])
    .filter((n) => re.test(n))
    .map((n) => {
      const b = n
        .match(/bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"/)
        .slice(1)
        .map(Number);
      return { n, x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1 };
    });
const tippe = async (re, frist = T, letzter) => {
  const bis = Date.now() + frist;
  for (;;) {
    const x = baum(),
      k = knoten(x, re);
    if (k.length) {
      const z = letzter ? k.at(-1) : k[0];
      adb("shell", "input", "tap", z.x, z.y);
      return z.n;
    }
    if (Date.now() > bis) {
      bild("fehler");
      fs.writeFileSync(O + "/fehler.xml", x);
      throw Error("nicht gefunden: " + re);
    }
    await new Promise((r) => setTimeout(r, 700));
  }
};
const vornApp = () =>
  adb("shell", "dumpsys", "activity", "activities").match(
    /(?:topResumedActivity|ResumedActivity)[=:].*?u0 (\S+)/,
  )?.[1] ?? "";
// Mit mehreren MB Fotos, damit die Sicherung in vielen Stücken geschrieben wird
const DATEI = O + "/einspielen.json";
{
  const s = JSON.parse(fs.readFileSync(__dirname + "/sicherung.json"));
  s.tabellen.betriebsmittel.slice(1, 4).forEach((g, i) => {
    g.foto_pfad = `${g.id}/1.jpg`;
    const bytes = Buffer.from(Array.from({ length: 2_000_003 + i }, (_, n) => (n * 7919 + (n >> 8)) & 255));
    s.fotos.push({ pfad: g.foto_pfad, typ: "image/jpeg", base64: bytes.toString("base64") });
  });
  fs.writeFileSync(DATEI, JSON.stringify(s));
}
const nur = process.argv.slice(2),
  teil = async (n, f) => {
    if (nur.length && !nur.includes(n)) return;
    const t = Date.now();
    try {
      await f();
      console.log("ok", n, Math.round((Date.now() - t) / 1000) + "s");
    } catch (e) {
      console.log("FEHLER", n, String(e.stack || e).slice(0, 900));
      try {
        bild("fehler_" + n);
      } catch {}
      process.exitCode = 1;
    }
  };
const start = () => adb("shell", "am", "start", "-W", "-n", PKG + "/.MainActivity");
(async () => {
  const d = (await _android.devices())[0];
  d.setDefaultTimeout(T);
  let p;
  const neu = async () => {
    start();
    // Nach einem Neustart meldet das Gerät kurz noch die alte Ansicht, und die Hinweisseite ersetzt die erste
    for (let i = 0; ; i++) {
      try {
        const pid = Number(adb("shell", "pidof", PKG));
        p = await d.webViews().find((w) => w.pid() === pid).page();
        p.setDefaultTimeout(T);
        await p.locator("header, h1").first().waitFor({ timeout: 5000 });
        break;
      } catch (e) {
        if (i > 40) throw e;
        await warte(500);
      }
    }
    return p;
  };
  const gehe = (h) =>
      p.evaluate((x) => {
        location.hash = x;
      }, h),
    zurueck = () => adb("shell", "input", "keyevent", "KEYCODE_BACK");
  const vorn = async (re, frist = T) => {
    const bis = Date.now() + frist;
    while (!re.test(vornApp())) {
      if (Date.now() > bis) throw Error("vorn: " + vornApp());
      await warte(500);
    }
  };
  const inApp = () => vorn(new RegExp(PKG));
  await neu();
  // Auf Geräten mit zu altem WebView kommt nur der Hinweis
  if (Number((await p.evaluate(() => navigator.userAgent)).match(/Chrome\/(\d+)/)[1]) < 111) {
    await p.getByText("Android System WebView").waitFor();
    bild("veraltet");
    console.log("ok Hinweis auf veraltetes WebView");
    return;
  }
  await teil("start", async () => {
    await p.getByText("Noch keine aktiven Kunden").waitFor();
    bild("start");
    assert.equal(await p.getByText("lokal", { exact: true }).count(), 0);
    assert.equal(
      (await p.evaluate(() => navigator.serviceWorker?.getRegistrations().then((r) => r.length))) || 0,
      0,
    );
    const x = await p.evaluate(() => [location.href, innerWidth, innerHeight, navigator.userAgent]);
    console.log(x.join(" | "));
    assert.equal(
      await p.evaluate(() =>
        fetch("https://example.com").then(
          () => "netz",
          () => "kein Netz",
        ),
      ),
      "kein Netz",
    );
  });
  await teil("einspielen", async () => {
    adb("push", DATEI, "/sdcard/Download/test-sicherung.json");
    adb(
      "shell",
      "content",
      "call",
      "--method",
      "scan_file",
      "--uri",
      "content://media",
      "--arg",
      "/sdcard/Download/test-sicherung.json",
    );
    await gehe("#/einstellungen");
    const k = p.getByRole("button", { name: "Sicherung einspielen" });
    await k.scrollIntoViewIfNeeded();
    await k.click();
    await vorn(/documentsui/);
    await tippe(/test-sicherung/);
    await p.getByRole("button", { name: "Alles ersetzen" }).click();
    await p.getByText("Sicherung eingespielt").waitFor();
    await inApp();
  });
  await teil("bleibt", async () => {
    adb("shell", "am", "force-stop", PKG);
    await neu();
    await gehe("#/geraete");
    await p.getByText("Knetmaschine").first().waitFor();
    await p.getByText("Knetmaschine").first().click();
    await p.waitForURL(/geraet\//);
    await p.waitForFunction(() =>
      [...document.images].some((i) => i.src.startsWith("blob:") && i.naturalWidth > 50),
    );
    await warte(800);
    bild("geraet");
  });
  await teil("sichern", async () => {
    await gehe("#/einstellungen");
    const k = p.getByRole("button", { name: "Sicherung speichern" });
    await k.scrollIntoViewIfNeeded();
    await k.click();
    await vorn(/documentsui/);
    await warte(1500);
    zurueck();
    await inApp();
    await warte(1000);
    assert.equal(await p.getByText("Sicherung erstellt").count(), 0);
    await k.click();
    await vorn(/documentsui/);
    await warte(1500);
    bild("sichern");
    await tippe(/text="(SAVE|Save|SPEICHERN|Speichern)"/);
    await p.getByText("Sicherung erstellt").waitFor();
    const n = adb("shell", "ls", "/sdcard/Download", "/sdcard/Documents")
      .split(/\s+/)
      .filter((x) => /^pruefwerk-sicherung/.test(x));
    console.log(n.join());
    const ort = adb("shell", "find", "/sdcard/", "-name", "pruefwerk-sicherung*").trim().split("\n").at(-1);
    adb("pull", ort, O + "/zurueck.json");
    const a = JSON.parse(fs.readFileSync(O + "/zurueck.json")),
      b = JSON.parse(fs.readFileSync(DATEI));
    assert.equal(a.fotos.length, b.fotos.length);
    const nachPfad = (x) => Object.fromEntries(x.fotos.map((f) => [f.pfad, f.base64]));
    assert.deepEqual(nachPfad(a), nachPfad(b));
    assert.deepEqual(a.tabellen.kunden, b.tabellen.kunden);
    console.log("Datei", fs.statSync(O + "/zurueck.json").size);
  });
  await teil("zurueck", async () => {
    await gehe("#/");
    await warte(500);
    await gehe("#/geraete");
    await warte(500);
    await p.getByRole("button", { name: "Menü aufklappen" }).click();
    await p.locator("#seitenmenue").waitFor();
    bild("menue");
    zurueck();
    await p.locator("#seitenmenue").waitFor({ state: "detached" });
    assert.match(p.url(), /geraete/);
    await gehe("#/protokoll");
    await p
      .getByRole("button", { name: /wählen/ })
      .first()
      .click();
    await p.getByRole("button", { name: /Protokolle? ansehen/ }).click();
    await p.locator("article").first().waitFor();
    zurueck();
    await p.getByText("Angaben auf dem Protokoll").waitFor();
    zurueck();
    await p.waitForURL(/geraete/);
    await p.getByRole("button", { name: "Neues Gerät" }).click();
    await p.getByRole("dialog").waitFor();
    await warte(700);
    for (let i = 0; i < 3 && (await p.getByRole("dialog").count()); i++) {
      zurueck();
      await warte(800);
    }
    assert.equal(await p.getByRole("dialog").count(), 0);
    assert.match(p.url(), /geraete/);
    zurueck();
    await p.waitForURL(/#\/$/);
    await inApp();
    zurueck();
    await vorn(/launcher|Launcher/);
    start();
    await inApp();
    await p.getByRole("main").waitFor();
  });
  await teil("drucken", async () => {
    await gehe("#/protokoll");
    await p
      .getByRole("button", { name: /wählen/ })
      .first()
      .click();
    await p.getByRole("button", { name: /Protokolle? ansehen/ }).click();
    await p.locator("article").first().waitFor();
    await p.getByRole("button", { name: /Drucken/ }).click();
    await vorn(/printspooler/);
    await warte(4000);
    bild("druck");
    let x = baum();
    if (!/Save as PDF|Als PDF/.test(x)) {
      await tippe(/destination_spinner|Select a printer/);
      await tippe(/Save as PDF|Als PDF/, T, true);
      await warte(2500);
    }
    bild("druck2");
    await tippe(/print_button|content-desc="Save to PDF"/);
    await vorn(/documentsui/);
    await tippe(/text="(SAVE|Save|SPEICHERN|Speichern)"/);
    await inApp();
    await warte(2500);
    const ort = adb("shell", "find", "/sdcard/", "-name", "*.pdf").trim().split("\n");
    console.log(ort.join(" | "));
    adb("pull", ort.at(-1), O + "/druck.pdf");
    zurueck();
  });
  await teil("scanner", async () => {
    await gehe("#/geraete");
    const k = p.getByRole("button", { name: /Scannen/ }).first();
    await k.click();
    await tippe(/While using the app|Bei Nutzung/i);
    await p.waitForFunction(() => {
      const v = document.querySelector("video");
      return v && v.videoWidth > 0 && v.currentTime > 0;
    });
    await warte(1500);
    bild("scanner");
    console.log(
      await p.evaluate(() =>
        JSON.stringify([
          document.querySelector("video").videoWidth,
          !!document.querySelector("video").srcObject.getVideoTracks()[0].getCapabilities().torch,
        ]),
      ),
    );
    assert.equal(await p.getByRole("alert").count(), 0);
    console.log(
      "Leser",
      await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((r) => /wasm|codeLeser/.test(r.name))
          .map((r) => r.name.split("/").pop())
          .join(),
      ),
    );
    zurueck();
    await p.getByRole("dialog").waitFor({ state: "detached" });
  });
  await teil("kamera", async () => {
    await gehe("#/geraete");
    await p.getByRole("button", { name: "Neues Gerät" }).click();
    const k = p.getByRole("dialog").getByRole("button", { name: /Foto/ }).first();
    await k.scrollIntoViewIfNeeded();
    await k.click();
    await warte(3000);
    const x = baum();
    if (/permission_allow/.test(x)) await tippe(/permission_allow_foreground/);
    await vorn(/camera/i);
    await warte(4000);
    bild("kamera");
    for (let i = 0; i < 3 && /camera/i.test(vornApp()); i++) {
      const y = baum();
      const s = knoten(y, /shutter_button|content-desc="Shutter"/)[0],
        f = knoten(y, /done_button|content-desc="Done"|btn_done/)[0],
        w = knoten(y, /NEXT|text="Next"|confirm_button/)[0];
      const z = f || s || w;
      if (z) adb("shell", "input", "tap", z.x, z.y);
      await warte(4000);
    }
    bild("kamera2");
    await inApp();
    await p.getByRole("dialog").getByRole("img", { name: "Foto des Geräts" }).waitFor();
    await warte(800);
    bild("foto");
  });
  await teil("dunkel", async () => {
    adb("shell", "cmd", "uimode", "night", "yes");
    await warte(2000);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.thema), "dunkel");
    await gehe("#/");
    await warte(500);
    bild("dunkel");
    // auch nach einem Neustart im Dunkeln
    adb("shell", "am", "force-stop", PKG);
    await neu();
    await warte(1000);
    const stand = () => [document.documentElement.dataset.thema, matchMedia("(prefers-color-scheme: dark)").matches];
    console.log(JSON.stringify(await p.evaluate(stand)));
    assert.equal((await p.evaluate(stand))[0], "dunkel");
    adb("shell", "cmd", "uimode", "night", "no");
  });
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 300));
