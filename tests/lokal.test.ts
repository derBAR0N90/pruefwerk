import "fake-indexeddb/auto";
import { beforeEach, expect, test } from "vitest";
import { daten } from "../src/helpers/lokal";

const leer = { kunden: [], containers: [], betriebsmittel: [], pruefungen: [] };
const kunde = async (name: string) => (await daten.insert<any>("kunden", { name }))[0].id as string;
const ort = async (kunde_id: string, name: string) =>
  (await daten.insert<any>("containers", { kunde_id, name, typ: "raum" }))[0].id as string;
const geraet = async (kunde_id: string, etiketten_id: string, mehr = {}) =>
  (await daten.insert<any>("betriebsmittel", { kunde_id, etiketten_id, ...mehr }))[0].id as string;
const nummern = async (abfrage: string) =>
  (await daten.select<any>("betriebsmittel", abfrage)).map((g) => g.etiketten_id).join();

beforeEach(async () => {
  await daten.wiederherstellen!(leer);
});

test("neue Zeilen sind vollständig, die Kundennamen eindeutig", async () => {
  const id = await kunde("A");
  expect((await daten.select<any>("kunden", `id=eq.${id}`))[0]).toMatchObject({ archiviert: false, telefon: null });
  await expect(kunde("A")).rejects.toThrow(/duplicate/);
  await expect(kunde("  ")).rejects.toThrow(/leer/);
  const b = await kunde("B");
  await expect(daten.update("kunden", `id=eq.${b}`, { name: "A" })).rejects.toThrow(/duplicate/);
  await daten.update("kunden", `id=eq.${b}`, { name: "B", telefon: "1" });
  expect(await daten.select("kunden")).toHaveLength(2);
});

test("Etikett je Kunde nur einmal, Ort muss zum Kunden gehören", async () => {
  const [a, b] = [await kunde("A"), await kunde("B")];
  await geraet(a, "1");
  await geraet(b, "1");
  await expect(geraet(a, "1")).rejects.toThrow(/duplicate/);
  await expect(geraet(a, "2", { container_id: await ort(b, "Büro") })).rejects.toThrow(/anderen Kunden/);
  await expect(geraet("fehlt", "3")).rejects.toThrow(/Kunden/);
  expect(await daten.select("betriebsmittel")).toHaveLength(2);
  await expect(daten.update("betriebsmittel", "etiketten_id=eq.1", { kunde_id: b })).rejects.toThrow(/änderbar/);
});

test("Filter, Sortierung mit leeren Werten, Grenze und Ortsname", async () => {
  const a = await kunde("A");
  const o = await ort(a, "Halle & Hof");
  const ids = [
    await geraet(a, "c", { naechste_pruefung: "2027-02-01", container_id: o }),
    await geraet(a, "a & b", { naechste_pruefung: null }),
    await geraet(a, "ä", { naechste_pruefung: "2026-01-01" }),
  ];
  expect(await nummern("order=naechste_pruefung.asc.nullslast,id.asc")).toBe("ä,c,a & b");
  expect(await nummern("order=naechste_pruefung.desc")).toBe("a & b,c,ä");
  expect(await nummern("order=naechste_pruefung.desc.nullslast&limit=1")).toBe("c");
  expect(await nummern("order=etiketten_id.asc")).toBe("ä,a & b,c");
  expect(await nummern(`etiketten_id=eq.${encodeURIComponent("a & b")}`)).toBe("a & b");
  expect(await nummern(`id=in.(${ids[0]},${ids[2]})&order=etiketten_id.asc`)).toBe("ä,c");
  const [g] = await daten.select<any>("betriebsmittel", `select=*,containers(name)&id=eq.${ids[0]}`);
  expect(g.containers).toEqual({ name: "Halle & Hof" });
});

test("jüngste Prüfung zuerst, auch bei verschieden geschriebenen Zeitpunkten", async () => {
  const g = await geraet(await kunde("A"), "1");
  const p = (pruefer: string, created_at: string) =>
    daten.insert("pruefungen", { betriebsmittel_id: g, pruefdatum: "2026-05-01", pruefer, created_at });
  await p("alt", "2026-05-01T10:00:00.5+00:00");
  await p("neu", "2026-05-01T11:00:00.000Z");
  const [erste] = await daten.select<any>(
    "pruefungen",
    `betriebsmittel_id=eq.${g}&order=pruefdatum.desc,created_at.desc&limit=1`,
  );
  expect(erste.pruefer).toBe("neu");
});

test("Löschen: Kunde mit Geräten bleibt, Ort wird gelöst, Prüfungen und Foto gehen mit", async () => {
  const a = await kunde("A");
  const o = await ort(a, "Büro");
  await daten.uploadFoto("x/1.jpg", new Blob(["bild"], { type: "image/png" }));
  const g = await geraet(a, "1", { container_id: o, foto_pfad: "x/1.jpg" });
  await daten.insert("pruefungen", { betriebsmittel_id: g, pruefdatum: "2026-01-01" });
  expect(await daten.fotoUrl("x/1.jpg")).toMatch(/^blob:/);

  await expect(daten.remove("kunden", `id=eq.${a}`)).rejects.toThrow(/foreign key/);
  await daten.remove("containers", `id=eq.${o}`);
  expect((await daten.select<any>("betriebsmittel"))[0].container_id).toBeNull();
  expect(await daten.remove("betriebsmittel", `id=eq.${g}`)).toHaveLength(1);
  expect(await daten.select("pruefungen")).toHaveLength(0);
  await expect(daten.fotoUrl("x/1.jpg")).rejects.toThrow(/nicht gefunden/);
  await ort(a, "Neu");
  await daten.remove("kunden", `id=eq.${a}`);
  expect(await daten.select("containers")).toHaveLength(0);
});

test("neues Foto ersetzt das alte", async () => {
  await daten.uploadFoto("x/1.jpg", new Blob(["1"]));
  const g = await geraet(await kunde("A"), "1", { foto_pfad: "x/1.jpg" });
  await daten.uploadFoto("x/2.jpg", new Blob(["2"]));
  await daten.update("betriebsmittel", `id=eq.${g}`, { foto_pfad: "x/2.jpg" });
  await expect(daten.fotoUrl("x/1.jpg")).rejects.toThrow();
  expect(await daten.fotoUrl("x/2.jpg")).toMatch(/^blob:/);
});

test("Wiederherstellen ersetzt alles; eine fehlerhafte Sicherung ändert nichts", async () => {
  await kunde("Alt");
  const gut = {
    kunden: [{ id: "k", name: "Neu" }],
    containers: [{ id: "o", kunde_id: "k", name: "Büro" }],
    betriebsmittel: [{ id: "g", kunde_id: "k", etiketten_id: "1", container_id: "o" }],
    pruefungen: [{ id: "p", betriebsmittel_id: "g", pruefdatum: "2026-01-01" }],
    einstellungen: [{ pruefer: "P" }],
  };
  const kaputt = [
    { ...gut, kunden: [] },
    { ...gut, betriebsmittel: [{ ...gut.betriebsmittel[0], foto_pfad: "fehlt.jpg" }] },
    { ...gut, pruefungen: [{ id: "p", betriebsmittel_id: "x", pruefdatum: "2026-01-01" }] },
    { ...gut, kunden: [gut.kunden[0], gut.kunden[0]] },
    { ...gut, kunden: [null] },
  ];
  for (const k of kaputt) {
    await expect(daten.wiederherstellen!(k)).rejects.toThrow();
    expect((await daten.select<any>("kunden")).map((z) => z.name)).toEqual(["Alt"]);
  }
  expect(await daten.wiederherstellen!(gut)).toEqual({ kunden: 1, containers: 1, betriebsmittel: 1, pruefungen: 1 });
  expect((await daten.select<any>("kunden"))[0]).toMatchObject({ name: "Neu", archiviert: false });
  expect(await daten.select("einstellungen")).toEqual([{ pruefer: "P" }]);
});
