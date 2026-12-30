# Mehrere Kunden – Entwurf

**Ziel:** Mehrere Kunden verwalten, jeder mit eigenen Orten (Gebäude, Raum oder Container), Geräten und Protokollen. Kunden sollen sauber getrennt sein.

**Nicht-Ziele:** Kein Kunden-Login. Keine Verschachtelung (Raum in Gebäude), einstufige Liste reicht.

## Ansätze
1. **Kunde als eigene Tabelle, Orte einstufig mit Typ (gewählt):** einfach, passt auf Baustelle und Praxis.
2. Orte verschachtelt (Gebäude → Raum): vom Nutzer als unnötig abgelehnt.
3. Getrennte Datenbank je Kunde: keine Gesamtübersicht, hoher Aufwand.

## Verhalten
- Start: Kundenliste mit Zahl der Orte, Geräte, überfälligen und bald fälligen Prüfungen.
- Nach Auswahl zeigen Geräte, Orte und Protokolle nur diesen Kunden; Wechsel oben im Kopf.
- Kunde: Name, Kunden-Nr., Anschrift, Ansprechpartner, Telefon, E-Mail, Bemerkungen.
- Jedes Gerät gehört genau einem Kunden, ein Ort ist optional und muss zum selben Kunden gehören.
- Ortsname und Etiketten-ID sind je Kunde eindeutig.
- Protokoll: Kunden-Nr. und Betreiber kommen vom Kunden, nie zwei Kunden in einem Protokoll.
- Kunde löschen nur ohne Geräte (seine Orte gehen mit), sonst archivieren.

## Bestand
Geräte, Prüfungen und Fotos bleiben. Zwei Kunden werden angelegt: Praxis-Räume (Labor, Anmeldung, Personal, Behandlungszimmer 1–3) an „Arztpraxis“, alles andere an „Baufirma“. Namen und die Zuordnung des Geräts ohne Ort (461235893) werden vor der Umstellung bestätigt.

## Festlegungen beim Bauen
- Tabelle `containers` und Spalte `container_id` behalten ihren Namen, damit die alte Seite während der Umstellung noch lesen kann.
- Datenbank-Migration und Veröffentlichung gehören zusammen und erfolgen erst nach Freigabe.
- Nachtrag vom Nutzer: Seitenauswahl links in einem auf- und zuklappbaren Menü (am Handy als Überblendung).
