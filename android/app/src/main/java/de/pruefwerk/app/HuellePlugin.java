package de.pruefwerk.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/** Was eine Webseite in der App nicht selbst kann. Gegenstück: src/helpers/huelle.ts */
@CapacitorPlugin(name = "Huelle")
public class HuellePlugin extends Plugin {

    private Integer leistenfarbe;
    private Uri ziel;
    private OutputStream ausgabe;

    // Beides geht direkt an die Seite: Ältere WebViews melden jeden Seitenwechsel als neue Seite, und Capacitor
    // wirft dann alle angemeldeten Zuhörer weg.
    @Override
    public void load() {
        getActivity()
            .getOnBackPressedDispatcher()
            .addCallback(
                getActivity(),
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        String frage =
                            "!window.dispatchEvent(new CustomEvent('huelle-zurueck', { cancelable: true, detail: " +
                            getBridge().getWebView().canGoBack() +
                            " }))";
                        getBridge()
                            .getWebView()
                            .evaluateJavascript(frage, (erledigt) -> {
                                if (!"true".equals(erledigt)) getActivity().moveTaskToBack(true);
                            });
                    }
                }
            );
    }

    private static boolean istDunkel(Configuration stand) {
        return (stand.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @PluginMethod
    public void darstellung(PluginCall call) {
        call.resolve(new JSObject().put("dunkel", istDunkel(getContext().getResources().getConfiguration())));
    }

    @PluginMethod
    public void drucken(PluginCall call) {
        String titel = call.getString("titel", "PrüfWerk");
        getActivity().runOnUiThread(() -> {
            PrintManager drucker = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            PrintAttributes blatt = new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .build();
            // Die Grundfarbe der Ansicht würde sonst als Seitenrand mitgedruckt
            getBridge().getWebView().setBackgroundColor(Color.WHITE);
            try {
                drucker.print(titel, getBridge().getWebView().createPrintDocumentAdapter(titel), blatt);
                call.resolve();
            } catch (RuntimeException e) {
                call.reject("Drucken ist auf diesem Gerät nicht möglich.", e);
            }
        });
    }

    /** Färbt die Flächen hinter Uhrzeit und Navigationsleiste wie die Kopfzeile. */
    @PluginMethod
    public void leiste(PluginCall call) {
        leistenfarbe = Color.parseColor(call.getString("farbe", "#0c3640"));
        getActivity().runOnUiThread(this::faerben);
        call.resolve();
    }

    private void faerben() {
        if (leistenfarbe != null) getActivity().getWindow().getDecorView().setBackgroundColor(leistenfarbe);
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration neu) {
        super.handleOnConfigurationChanged(neu);
        // Die Ansicht selbst merkt den Wechsel zwischen hell und dunkel erst nach einem Neustart
        getBridge()
            .getWebView()
            .evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('huelle-darstellung', { detail: " + istDunkel(neu) + " }))",
                null
            );
        // Erst nachdem Capacitor selbst die Grundfarbe gesetzt hat
        getActivity().getWindow().getDecorView().post(() -> getActivity().getWindow().getDecorView().post(this::faerben));
    }

    /** Fragt, wohin die Datei soll. Danach kommt der Inhalt in Stücken über dateiSchreiben. */
    @PluginMethod
    public void dateiAnlegen(PluginCall call) {
        schliessen();
        ziel = null;
        Intent auswahl = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("typ", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        try {
            startActivityForResult(call, auswahl, "dateiAngelegt");
        } catch (RuntimeException e) {
            call.reject("Auf diesem Gerät lässt sich keine Datei speichern.", e);
        }
    }

    @ActivityCallback
    private void dateiAngelegt(PluginCall call, ActivityResult ergebnis) {
        if (call == null) return;
        Intent daten = ergebnis.getData();
        if (ergebnis.getResultCode() != Activity.RESULT_OK || daten == null || daten.getData() == null) {
            call.resolve(new JSObject().put("angelegt", false));
            return;
        }
        ziel = daten.getData();
        try {
            ausgabe = getContext().getContentResolver().openOutputStream(ziel, "wt");
            if (ausgabe == null) throw new IOException("kein Ziel");
            call.resolve(new JSObject().put("angelegt", true));
        } catch (Exception e) {
            verwerfen();
            call.reject("Die Datei konnte dort nicht gespeichert werden.", e);
        }
    }

    @PluginMethod
    public void dateiSchreiben(PluginCall call) {
        try {
            ausgabe.write(Base64.decode(call.getString("base64", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            verwerfen();
            call.reject("Die Datei konnte nicht vollständig gespeichert werden. Ist genug Speicher frei?", e);
        }
    }

    @PluginMethod
    public void dateiFertig(PluginCall call) {
        try {
            OutputStream offen = ausgabe;
            ausgabe = null;
            offen.close();
            call.resolve();
        } catch (Exception e) {
            verwerfen();
            call.reject("Die Datei konnte nicht vollständig gespeichert werden. Ist genug Speicher frei?", e);
        }
    }

    private void schliessen() {
        try {
            if (ausgabe != null) ausgabe.close();
        } catch (IOException e) {
            // wird ohnehin verworfen
        }
        ausgabe = null;
    }

    /** Eine halbe Sicherung sähe aus wie eine ganze, deshalb weg damit. */
    private void verwerfen() {
        schliessen();
        try {
            if (ziel != null) DocumentsContract.deleteDocument(getContext().getContentResolver(), ziel);
        } catch (Exception e) {
            // Der Speicherort erlaubt kein Löschen
        }
        ziel = null;
    }
}
