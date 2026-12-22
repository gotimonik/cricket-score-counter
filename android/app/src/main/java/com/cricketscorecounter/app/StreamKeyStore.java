package com.cricketscorecounter.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Remembers the YouTube stream key on this phone. Anyone with the key can
 * stream to the channel, so it's encrypted with a key that never leaves the
 * phone's secure storage (a cloud backup of the file is useless elsewhere).
 */
final class StreamKeyStore {
    private static final String ALIAS = "csc_stream_key";
    private static final String PREFS = "live_stream";
    private static final String VALUE = "key";

    private StreamKeyStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static SecretKey secret() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey existing = (SecretKey) store.getKey(ALIAS, null);
        if (existing != null) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(
            new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        );
        return generator.generateKey();
    }

    static void save(Context context, String key) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secret());
            byte[] data = cipher.doFinal(key.getBytes(StandardCharsets.UTF_8));
            String value =
                Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(data, Base64.NO_WRAP);
            prefs(context).edit().putString(VALUE, value).apply();
        } catch (Exception e) {
            // Not saved: the user types it again next time.
            clear(context);
        }
    }

    /** The saved key, or "" (none, or restored on another phone). */
    static String load(Context context) {
        try {
            String[] parts = prefs(context).getString(VALUE, "").split(":");
            if (parts.length != 2) return "";
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secret(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            clear(context);
            return "";
        }
    }

    static void clear(Context context) {
        prefs(context).edit().remove(VALUE).apply();
    }
}
