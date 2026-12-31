package de.pruefwerk.app;

import android.os.Bundle;
import android.os.Environment;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(HuellePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) aufnahmenLoeschen();
    }

    /** Die App speichert jedes Foto verkleinert bei ihren Daten, das Original der Kamera bleibt sonst liegen. */
    private void aufnahmenLoeschen() {
        File ordner = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] dateien = ordner == null ? null : ordner.listFiles();
        if (dateien != null) for (File datei : dateien) datei.delete();
    }
}
