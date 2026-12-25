package uk.co.nikorag.blobsboard;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Nobody touches the remote while a game is on, so don't let the screensaver cover it.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Android marks whatever a remote has focused, which here is the whole screen. The app draws its own.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getBridge().getWebView().setDefaultFocusHighlightEnabled(false);
        }
    }
}
