package hu.piacbufe.crm;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // saját natív bővítmény: konyhai bonnyomtató (a super.onCreate előtt kell regisztrálni)
        registerPlugin(BonPrinterPlugin.class);
        registerPlugin(ScreenPlugin.class); // kijelző elsötétítése tétlenségkor
        super.onCreate(savedInstanceState);
    }
}
