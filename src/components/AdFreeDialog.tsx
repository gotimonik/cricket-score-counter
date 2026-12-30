import React from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Snackbar, Typography } from "@mui/material";
import { CloseRounded, PlayCircleRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { INTERSTITIAL_CLOSED, canEarnAdFree, watchVideo } from "../hooks/useAdMob";
import { adFreeUntil, isAdFree, startAdFree, subscribeAdFree } from "../utils/adFree";
import AppSpinner from "./AppSpinner";

const OPEN = "app:ad-free";
export const openAdFreeDialog = () => window.dispatchEvent(new Event(OPEN));

const ASKED_KEY = "csc-ad-free-asked";
const DAY_MS = 24 * 60 * 60 * 1000;

const time = (ms: number) => new Date(ms).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });

/** Apps only: one video, chosen by the person, and no ads on this phone for 24 hours. */
const AdFreeDialog: React.FC = () => {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [offer, setOffer] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  const [until, setUntil] = React.useState(adFreeUntil);

  React.useEffect(() => subscribeAdFree(() => setUntil(adFreeUntil())), []);
  React.useEffect(() => {
    if (!canEarnAdFree()) return undefined;
    const onOpen = () => {
      setProblem("");
      setOffer(false);
      setOpen(true);
    };
    // Right after a full-screen ad, once a day at most.
    const onClosed = () => {
      try {
        if (isAdFree() || Date.now() - (Number(localStorage.getItem(ASKED_KEY)) || 0) < DAY_MS) return;
        localStorage.setItem(ASKED_KEY, String(Date.now()));
        setOffer(true);
      } catch {
        // Can't remember that it was asked: don't ask.
      }
    };
    window.addEventListener(OPEN, onOpen);
    window.addEventListener(INTERSTITIAL_CLOSED, onClosed);
    return () => {
      window.removeEventListener(OPEN, onOpen);
      window.removeEventListener(INTERSTITIAL_CLOSED, onClosed);
    };
  }, []);

  const watch = async () => {
    setProblem("");
    setBusy(true);
    const result = await watchVideo(startAdFree);
    setBusy(false);
    if (result === "closed") setProblem("The video was closed before the end, so the ads stay.");
    if (result === "none") setProblem("There is no video right now. Please try again later.");
  };
  const close = () => !busy && setOpen(false);

  return (
    <>
      <Snackbar
        open={offer}
        autoHideDuration={9000}
        onClose={(_, reason) => reason !== "clickaway" && setOffer(false)}
        message={t("No ads for 24 hours?")}
        ContentProps={{ sx: { background: "#0F2E25 !important", color: "#fff !important", border: "1px solid rgba(217,180,90,0.55)", borderRadius: 3, fontWeight: 700, fontSize: 15 } }}
        action={
          <Button size="small" onClick={openAdFreeDialog} data-ga-click="ad_free_offer" sx={{ minHeight: { xs: 36, sm: 40 }, fontWeight: 900, textTransform: "none", color: "#F1D68A !important" }}>
            {t("Watch one video")}
          </Button>
        }
      />
      <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
        <DialogTitle sx={{ pr: 7 }}>
          {t("No ads for 24 hours")}
          <IconButton aria-label={t("Close")} disabled={busy} onClick={close} sx={{ position: "absolute", right: 8, top: 8 }}>
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: "16px !important" }}>
          {until ? (
            <Alert severity="success" sx={{ fontWeight: 700 }}>{t("Done. No ads on this phone until {{time}}.", { time: time(until) })}</Alert>
          ) : (
            <Typography sx={{ fontWeight: 600, fontSize: 15.5, lineHeight: 1.5, color: "#1d2b26" }}>
              {t("Watch one video to the end. After that, this phone shows no ads for 24 hours. You can do it again when they are back.")}
            </Typography>
          )}
          {problem && !until && <Alert severity="info" sx={{ mt: 1.5, fontWeight: 700 }}>{t(problem)}</Alert>}
        </DialogContent>
        <DialogActions>
          {until ? (
            <Button variant="contained" onClick={close} sx={{ flex: 1, minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}>{t("OK")}</Button>
          ) : (
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => void watch()}
              startIcon={busy ? <AppSpinner size={20} color="inherit" /> : <PlayCircleRounded />}
              data-ga-click="ad_free_watch"
              sx={{ flex: 1, minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}
            >
              <Box component="span">{t(busy ? "Getting the video…" : "Watch the video")}</Box>
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};

export default AdFreeDialog;
