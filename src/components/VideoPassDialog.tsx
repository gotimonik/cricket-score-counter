import React from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { PlayCircleRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { ADMOB_UNLOCK_AD_ID } from "../utils/constant";
import { watchVideo } from "../hooks/useAdMob";
import { givePass, setVideoAsker, type VideoQuestion } from "../utils/videoPass";
import AppSpinner from "./AppSpinner";

const TEXT = {
  tournament: {
    title: "Unlock a new tournament",
    body: "Your first tournament was free. Watch one short video to the end to create another one.",
  },
  auction: {
    title: "Unlock a new auction",
    body: "Your first auction was free. Watch one short video to the end to create another one.",
  },
} as const;

/** Apps only: one video, chosen by the person, opens the form for one more tournament or auction. */
const VideoPassDialog: React.FC = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [question, setQuestion] = React.useState<VideoQuestion | null>(null);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [closedEarly, setClosedEarly] = React.useState(false);

  React.useEffect(() => {
    setVideoAsker((next) => {
      setClosedEarly(false);
      setBusy(false);
      setQuestion(next);
      setOpen(true);
    });
    return () => setVideoAsker();
  }, []);

  const finish = React.useCallback((answer: boolean) => {
    setOpen(false);
    question?.answer(answer);
  }, [question]);

  React.useEffect(() => {
    if (open && question && question.path !== pathname) finish(false);
  }, [open, question, pathname, finish]);

  if (!question) return null;
  const watch = async () => {
    setClosedEarly(false);
    setBusy(true);
    const result = await watchVideo(() => givePass(question.kind), ADMOB_UNLOCK_AD_ID);
    setBusy(false);
    // No video to show is not the person's fault: go on for free.
    if (result === "closed") setClosedEarly(true);
    else finish(true);
  };

  return (
    <Dialog open={open} onClose={() => !busy && finish(false)} fullWidth maxWidth="xs">
      <DialogTitle>{t(TEXT[question.kind].title)}</DialogTitle>
      <DialogContent sx={{ pt: "16px !important" }}>
        <Typography sx={{ fontWeight: 600, fontSize: 15.5, lineHeight: 1.5, color: "#1d2b26" }}>{t(TEXT[question.kind].body)}</Typography>
        {closedEarly && <Alert severity="info" sx={{ mt: 1.5, fontWeight: 700 }}>{t("The video was closed before the end. Watch it to the end to continue.")}</Alert>}
      </DialogContent>
      <DialogActions sx={{ gap: 1 }}>
        <Button variant="outlined" disabled={busy} onClick={() => finish(false)} data-ga-click={`video_pass_no_${question.kind}`} sx={{ minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}>
          {t("Not now")}
        </Button>
        <Button
          variant="contained"
          disabled={busy}
          onClick={() => void watch()}
          startIcon={busy ? <AppSpinner size={20} color="inherit" /> : <PlayCircleRounded />}
          data-ga-click={`video_pass_watch_${question.kind}`}
          sx={{ flex: 1, minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}
        >
          {t(busy ? "Getting the video…" : "Watch the video")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default VideoPassDialog;
