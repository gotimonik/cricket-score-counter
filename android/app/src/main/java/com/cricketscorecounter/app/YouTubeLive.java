package com.cricketscorecounter.mobile;

import android.accounts.Account;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Live streams on the user's own YouTube channel, without copying a stream
 * key: creates the live stream, gives back its key and address, and ends it.
 *
 * Google hands the access straight to this phone. Nothing goes through our
 * server, and nothing but live streams this app created is read or changed.
 * All calls here block: run them on WORK.
 */
final class YouTubeLive {
    /** One at a time, and going on when the camera screen has been closed. */
    static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    private static final String SCOPE = "https://www.googleapis.com/auth/youtube";
    private static final String API = "https://www.googleapis.com/youtube/v3/";
    private static final String PREFS = "youtube_live";
    private static final String ACCOUNT = "account";
    /** The live stream to end. Still there after a crash: ended next time. */
    private static final String OPEN_ID = "open_id";
    private static final int TITLE_MAX = 100;
    /** YouTube's limit for a thumbnail. */
    private static final int THUMBNAIL_MAX = 2 * 1024 * 1024;
    private static final String UPLOAD = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId=";

    static final class Broadcast {
        final String id;
        final String streamKey;

        Broadcast(String id, String streamKey) {
            this.id = id;
            this.streamKey = streamKey;
        }

        String link() {
            return "https://www.youtube.com/watch?v=" + id;
        }
    }

    /** YouTube said no; `reason` is its own word for why. */
    static final class Refused extends IOException {
        final int status;
        final String reason;

        Refused(int status, String reason) {
            super(status + " " + reason);
            this.status = status;
            this.reason = reason;
        }
    }

    private YouTubeLive() {}

    // ---- Account -----------------------------------------------------------

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static String account(Context context) {
        return prefs(context).getString(ACCOUNT, "");
    }

    static void setAccount(Context context, String name) {
        prefs(context).edit().putString(ACCOUNT, name).apply();
    }

    /** Has a resolution (Google's own screen) the first time, a token after that. */
    static Task<AuthorizationResult> authorize(Context context, String account) {
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(SCOPE)))
            .setAccount(new Account(account, GoogleAuthUtil.GOOGLE_ACCOUNT_TYPE))
            .build();
        return Identity.getAuthorizationClient(context).authorize(request);
    }

    /** A token without showing anything, or an exception. */
    private static String silentToken(Context context, String account) throws IOException {
        try {
            String token = Tasks.await(authorize(context, account), 20, TimeUnit.SECONDS).getAccessToken();
            if (token != null) return token;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            throw new IOException(e);
        }
        throw new Refused(401, "authError");
    }

    // ---- Live streams ------------------------------------------------------

    static Broadcast create(Context context, String account, String title, boolean unlisted, boolean forKids) throws IOException {
        String token = silentToken(context, account);
        try {
            return create(context, account, token, title, unlisted, forKids);
        } catch (Refused e) {
            if (e.status != 401) throw e;
            // Access taken away on Google's side: the phone still had the old token.
            forget(context, token);
            return create(context, account, silentToken(context, account), title, unlisted, forKids);
        }
    }

    private static Broadcast create(Context context, String account, String token, String title, boolean unlisted, boolean forKids)
        throws IOException {
        endOpen(context, account);
        try {
            long[] serverTime = { System.currentTimeMillis() };
            JSONObject stream = call(token, "POST", "liveStreams?part=snippet,cdn", new JSONObject()
                .put("snippet", new JSONObject().put("title", "Cricket Score Counter"))
                .put("cdn", new JSONObject()
                    .put("ingestionType", "rtmp")
                    .put("resolution", "720p")
                    .put("frameRate", "30fps")), serverTime);
            String key = stream.getJSONObject("cdn").getJSONObject("ingestionInfo").getString("streamName");

            // By YouTube's clock: a start time in the past is refused, and a
            // phone's own clock can be wrong. It starts when the video arrives.
            SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
            iso.setTimeZone(TimeZone.getTimeZone("UTC"));
            JSONObject broadcast = call(token, "POST", "liveBroadcasts?part=snippet,status,contentDetails", new JSONObject()
                .put("snippet", new JSONObject()
                    .put("title", cleanTitle(title))
                    .put("scheduledStartTime", iso.format(new Date(serverTime[0] + 30_000))))
                .put("status", new JSONObject()
                    .put("privacyStatus", unlisted ? "unlisted" : "public")
                    .put("selfDeclaredMadeForKids", forKids))
                // Not ended by YouTube when the video stops: mobile internet at
                // a ground comes and goes, and the match goes on.
                .put("contentDetails", new JSONObject()
                    .put("enableAutoStart", true)
                    .put("enableAutoStop", false)
                    .put("monitorStream", new JSONObject().put("enableMonitorStream", false))), null);
            String id = broadcast.getString("id");
            prefs(context).edit().putString(OPEN_ID, id).apply();
            try {
                call(token, "POST", "liveBroadcasts/bind?part=id&id=" + Uri.encode(id)
                    + "&streamId=" + Uri.encode(stream.getString("id")), null, null);
            } catch (IOException e) {
                endOpen(context, account);
                throw e;
            }
            return new Broadcast(id, key);
        } catch (JSONException e) {
            throw new IOException(e);
        }
    }

    /**
     * Ends the live stream this app started last, if it's still open. One that
     * never went live is removed, so no empty stream stays on the channel. If
     * it doesn't work out now it is tried again before the next one.
     */
    static void endOpen(Context context, String account) {
        String id = prefs(context).getString(OPEN_ID, "");
        if (id.isEmpty() || account.isEmpty()) return;
        try {
            String token = silentToken(context, account);
            for (int attempt = 0; attempt < 4; attempt++) {
                JSONArray items = call(token, "GET", "liveBroadcasts?part=status&id=" + Uri.encode(id), null, null).optJSONArray("items");
                JSONObject found = items == null ? null : items.optJSONObject(0);
                String status = found == null ? "" : found.getJSONObject("status").optString("lifeCycleStatus");
                if (status.equals("created") || status.equals("ready")) {
                    call(token, "DELETE", "liveBroadcasts?id=" + Uri.encode(id), null, null);
                } else if (status.equals("live") || status.equals("testing")) {
                    call(token, "POST", "liveBroadcasts/transition?broadcastStatus=complete&part=id&id=" + Uri.encode(id), null, null);
                } else if (status.endsWith("Starting")) {
                    // Can't be ended while it is starting.
                    Thread.sleep(4000);
                    continue;
                }
                // Gone or complete already otherwise.
                prefs(context).edit().remove(OPEN_ID).apply();
                return;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException | JSONException e) {
            // Tried again before the next live stream.
        }
    }

    /** The picture people see before they open the stream (a JPEG). */
    static void setThumbnail(Context context, String account, String id, byte[] jpeg) throws IOException {
        if (jpeg.length == 0 || jpeg.length > THUMBNAIL_MAX) return;
        send(silentToken(context, account), "POST", UPLOAD + Uri.encode(id), jpeg, "image/jpeg", null);
    }

    /** What to tell the person filming. */
    static String explain(Exception error) {
        String reason = error instanceof Refused ? ((Refused) error).reason : "";
        switch (reason) {
            case "liveStreamingNotEnabled":
                return "Live streaming isn't turned on for this YouTube channel yet. Turn it on in the YouTube app (Create → Go live). YouTube can take up to 24 hours.";
            case "livePermissionBlocked":
                return "YouTube doesn't allow this channel to go live right now. Check YouTube Studio.";
            case "youtubeSignupRequired":
                return "This Google account has no YouTube channel yet. Create one in the YouTube app, or choose another account.";
            case "insufficientPermissions":
            case "authError":
                return "YouTube access was refused. Try again and allow access, or use a stream key.";
            case "":
                return "Couldn't reach YouTube. Check the internet and try again.";
            default:
                return "YouTube didn't accept this (" + reason + "). Try again, or use a stream key.";
        }
    }

    static String cleanTitle(String title) {
        // YouTube refuses these two characters.
        String clean = title.replace('<', ' ').replace('>', ' ').trim();
        if (clean.isEmpty()) return "Live cricket";
        if (clean.length() <= TITLE_MAX) return clean;
        // Not through the middle of an emoji.
        int end = Character.isHighSurrogate(clean.charAt(TITLE_MAX - 1)) ? TITLE_MAX - 1 : TITLE_MAX;
        return clean.substring(0, end);
    }

    private static void forget(Context context, String token) {
        try {
            GoogleAuthUtil.clearToken(context, token);
        } catch (Exception e) {
            // The next request says so.
        }
    }

    /** `serverTime` (optional): gets the time of the answer by YouTube's clock. */
    private static JSONObject call(String token, String method, String path, JSONObject body, long[] serverTime) throws IOException {
        byte[] data = body == null ? new byte[0] : body.toString().getBytes(StandardCharsets.UTF_8);
        return send(token, method, API + path, data, "application/json; charset=utf-8", serverTime);
    }

    private static JSONObject send(String token, String method, String address, byte[] data, String type, long[] serverTime) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(address).openConnection();
        try {
            http.setRequestMethod(method);
            http.setConnectTimeout(15_000);
            http.setReadTimeout(20_000);
            http.setRequestProperty("Authorization", "Bearer " + token);
            if (method.equals("POST")) {
                http.setDoOutput(true);
                http.setRequestProperty("Content-Type", type);
                http.setFixedLengthStreamingMode(data.length);
                try (OutputStream out = http.getOutputStream()) {
                    out.write(data);
                }
            }
            int status = http.getResponseCode();
            String text = read(status < 400 ? http.getInputStream() : http.getErrorStream());
            if (status >= 400) throw new Refused(status, reasonOf(text));
            if (serverTime != null && http.getDate() > 0) serverTime[0] = http.getDate();
            return text.isEmpty() ? new JSONObject() : new JSONObject(text);
        } catch (JSONException e) {
            throw new IOException(e);
        } finally {
            http.disconnect();
        }
    }

    private static String reasonOf(String text) {
        try {
            JSONArray errors = new JSONObject(text).getJSONObject("error").optJSONArray("errors");
            JSONObject first = errors == null ? null : errors.optJSONObject(0);
            return first == null ? "unknown" : first.optString("reason", "unknown");
        } catch (JSONException e) {
            return "unknown";
        }
    }

    private static String read(InputStream in) throws IOException {
        if (in == null) return "";
        try (InputStream input = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = input.read(buffer)) > 0) out.write(buffer, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
