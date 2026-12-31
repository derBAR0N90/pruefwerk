# PrüfWerk als Android-App

Die App ist die lokale Fassung (`npm run build:lokal`) in einer Capacitor-Hülle: ohne Anmeldung, ohne
Internet-Berechtigung, alle Daten nur auf dem Gerät. Was die Webseite nicht selbst kann (drucken, Dateien ablegen,
Systemleiste), steht in `HuellePlugin.java` und wird aus `src/helpers/huelle.ts` aufgerufen.

## Bauen

Nötig sind Node 24, Java 21 und das Android SDK 37 (`ANDROID_HOME`).

    npm ci
    npm run app:sync
    cd android && ./gradlew assembleRelease   # Datei zum Installieren: app/build/outputs/apk/release
    ./gradlew bundleRelease                   # Paket für den Play Store

Vor jeder neuen Fassung `versionCode` und `versionName` in `app/build.gradle` erhöhen.

## Signaturschlüssel

`schluessel.properties` (nicht im Repository) nennt den Schlüssel:

    datei=/pfad/zu/pruefwerk.jks
    passwort=...
    alias=pruefwerk

Android nimmt Aktualisierungen nur mit demselben Schlüssel an. Geht er verloren, muss die App gelöscht und neu
installiert werden, und mit ihr verschwinden die Daten.

## Nicht mehr ändern, sobald die App benutzt wird

- `appId` in `capacitor.config.json`: Android hielte sie sonst für eine andere App.
- `server.hostname` und `server.androidScheme` (Vorgabe `https://localhost`): Daran hängen die gespeicherten Daten.
