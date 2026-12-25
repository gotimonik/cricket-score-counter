import React from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { VideocamRounded } from "@mui/icons-material";
import { Capacitor } from "@capacitor/core";
import { Helmet } from "react-helmet";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { API_ROOT_URL } from "../services/AuthService";
import { APP_URL, IOS_APP_URL } from "../utils/constant";
import { normalizeGameId } from "../utils/gameId";
import { canGoLiveFromPhone, openGoLive } from "../utils/liveStream";

/** iPhone or iPad browser (an iPad says it's a Mac, but has a touch screen). */
const isAppleMobileBrowser = (): boolean =>
  Capacitor.getPlatform() === "web" &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/**
 * /camera/:code?key=… — for the phone that films a match. The scorer shows
 * this link as a QR code. In the apps it opens the native camera
 * screen; in a phone's browser it hands over to the app. The key in the link
 * is the match's private overlay key, so no sign-in is needed here.
 */
const CameraPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { gameId: raw = "" } = useParams();
  const gameId = normalizeGameId(raw);
  const key = new URLSearchParams(useLocation().search).get("key") ?? "";
  const [valid, setValid] = React.useState<boolean | null>(null);
  const [problem, setProblem] = React.useState("");
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setProblem("");
    fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}/overlay-key/check?key=${encodeURIComponent(key)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { valid?: boolean }) => !cancelled && setValid(Boolean(body.valid)))
      .catch(() => !cancelled && setProblem(t("Can't reach the server. Check the internet.")));
    return () => {
      cancelled = true;
    };
  }, [gameId, key, attempt, t]);

  const query = `?key=${encodeURIComponent(key)}`;
  const inApp = canGoLiveFromPhone();
  const android = Capacitor.getPlatform() === "web" && /Android/i.test(navigator.userAgent);
  const openApp = `intent://${new URL(APP_URL).host}/camera/${encodeURIComponent(gameId)}${query}#Intent;scheme=https;package=com.cricketscorecounter.mobile;end`;
  const iphone = isAppleMobileBrowser();
  // Without "www": Safari opens the app only for a link to another host than
  // the page it's on. Without the app the site sends it back to this page.
  const openIphoneApp = `https://${new URL(APP_URL).host.replace(/^www\./, "")}/camera/${encodeURIComponent(gameId)}${query}`;
  const goLive = () =>
    openGoLive(`${APP_URL}/overlay/${encodeURIComponent(gameId)}${query}`).catch(() =>
      setProblem(t("Couldn't open the camera screen. Please try again.")),
    );

  const text = { color: "#fff !important", fontWeight: 600, fontSize: 15 } as const;
  const button = { borderRadius: 99, fontWeight: 900, textTransform: "none", px: 3, py: 1.25, color: "#fff" } as const;
  return (
    <Box
      sx={{
        minHeight: "calc(100dvh - var(--app-root-offset, 0px))",
        boxSizing: "border-box",
        px: 3,
        pt: "max(var(--app-safe-top, 0px), 24px)",
        pb: "max(var(--app-bottom-inset, 0px), 24px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        textAlign: "center",
        background: "linear-gradient(180deg, #0b2a1e 0%, #123a2b 45%, #0a2318 100%)",
      }}
    >
      <Helmet>
        <title>{t("Film this match")}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <VideocamRounded sx={{ fontSize: 56, color: "#F1D68A" }} />
      <Typography component="h1" sx={{ color: "#fff !important", fontWeight: 900, fontSize: 26 }}>
        {t("Film this match")}
      </Typography>
      <Typography sx={{ ...text, color: "#F1D68A !important", fontWeight: 900 }}>
        {t("Match")} {gameId}
      </Typography>

      {problem ? (
        <>
          <Typography role="alert" sx={text}>{problem}</Typography>
          <Button variant="outlined" onClick={() => setAttempt((n) => n + 1)} sx={{ ...button, borderColor: "#D9B45A" }}>
            {t("Try again")}
          </Button>
        </>
      ) : valid === null ? (
        <CircularProgress sx={{ color: "#D9B45A" }} aria-label={t("Loading")} />
      ) : !valid ? (
        <Typography role="alert" sx={text}>
          {t("This camera link isn't valid. Ask the person scoring for a new one.")}
        </Typography>
      ) : inApp ? (
        <>
          <Typography sx={{ ...text, maxWidth: 420 }}>
            {t("This phone films. The score and cards come from the phone that is scoring, and show on your video by themselves.")}
          </Typography>
          <Button
            data-ga-click="camera_go_live"
            variant="contained"
            disableElevation
            startIcon={<VideocamRounded />}
            onClick={goLive}
            sx={{ ...button, background: "#d32f2f", "&:hover": { background: "#b71c1c" } }}
          >
            {t("Open camera")}
          </Button>
          <Typography sx={{ ...text, fontSize: 13, maxWidth: 420 }}>
            {t("Hold the phone sideways on a tripod, keep it charging and turn on Do Not Disturb.")}
          </Typography>
        </>
      ) : android ? (
        <>
          <Typography sx={text}>{t("Open this link in the Cricket Score Counter app.")}</Typography>
          <Button href={openApp} variant="contained" disableElevation sx={{ ...button, background: "#d32f2f", "&:hover": { background: "#b71c1c" } }}>
            {t("Open in the app")}
          </Button>
          <Button href="/get-app" sx={{ ...button, color: "#F1D68A" }}>{t("Get the app")}</Button>
        </>
      ) : iphone ? (
        <>
          <Typography sx={text}>{t("Open this link in the Cricket Score Counter app.")}</Typography>
          <Button href={openIphoneApp} variant="contained" disableElevation sx={{ ...button, background: "#d32f2f", "&:hover": { background: "#b71c1c" } }}>
            {t("Open in the app")}
          </Button>
          <Typography sx={{ ...text, fontSize: 13, maxWidth: 420 }}>
            {t("Does the app open without the camera, or not at all? Get the newest version from the App Store, then scan the QR code again.")}
          </Typography>
          <Button href={IOS_APP_URL} sx={{ ...button, color: "#F1D68A" }}>{t("Get or update the app")}</Button>
        </>
      ) : (
        <Typography sx={{ ...text, maxWidth: 420 }}>
          {t("Filming needs an iPhone or Android phone with the newest Cricket Score Counter app. Scan the QR code with that phone.")}
        </Typography>
      )}
      {Capacitor.isNativePlatform() && (
        <Button onClick={() => navigate("/", { replace: true })} sx={{ ...button, color: "#F1D68A" }}>
          {t("Home")}
        </Button>
      )}
    </Box>
  );
};

export default CameraPage;
