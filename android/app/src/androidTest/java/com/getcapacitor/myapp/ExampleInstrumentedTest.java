package com.getcapacitor.myapp;

import static org.junit.Assert.*;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Instrumented test, which will execute on an Android device.
 *
 * @see <a href="http://d.android.com/tools/testing">Testing documentation</a>
 */
@RunWith(AndroidJUnit4.class)
public class ExampleInstrumentedTest {

    @Test
    public void useAppContext() throws Exception {
        // Context of the app under test.
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();

        assertEquals("org.weekzer0.template", appContext.getPackageName());
        try (java.io.InputStream data = appContext.getAssets().open("public/campus.json");
             java.util.Scanner scanner = new java.util.Scanner(data, "UTF-8").useDelimiter("\\A")) {
            org.json.JSONObject guide = new org.json.JSONObject(scanner.next());
            assertTrue(guide.has("events"));
            if (guide.getBoolean("demo")) {
                try (java.io.InputStream preview = appContext.getAssets().open("public/northern.html")) {
                    assertTrue("Northern sample must ship in the demo", preview.read() != -1);
                }
            }
        }
    }
}
