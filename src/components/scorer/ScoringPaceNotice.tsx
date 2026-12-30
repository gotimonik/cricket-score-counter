import React from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FAST_BALLS, FAST_MS, type PaceStep } from "../../utils/scoringPace";

/** Balls scored too fast (utils/scoringPace.ts): two warnings, then a question. "mistake": take the extra balls back. */
const ScoringPaceNotice: React.FC<{
  step: PaceStep | "mistake" | null;
  onClose: () => void;
  onUndo?: () => void;
  onCatchingUp: () => void;
  onMistake: () => void;
}> = ({ step, onClose, onUndo, onCatchingUp, onMistake }) => {
  const { t } = useTranslation();
  const fast = { n: FAST_BALLS, s: FAST_MS / 1000 };
  const text =
    step === "second"
      ? t("Very fast again: {{n}} balls in {{s}} seconds. Please check the score.", fast)
      : step === "mistake"
        ? t("Take back the extra balls with Undo, then go on.")
        : t("That was quick: {{n}} balls in {{s}} seconds. Is the score right?", fast);
  return (
    <>
      <Snackbar
        open={step !== null && step !== "pause"}
        autoHideDuration={step === "mistake" ? 20000 : 8000}
        onClose={(_e, reason) => reason !== "clickaway" && onClose()}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        // Just above the scoring buttons: the score it asks about stays in view.
        sx={{ "&.MuiSnackbar-root": { bottom: "calc(196px + var(--app-bottom-inset, 0px) + var(--app-ad-banner-height, 0px)) !important" } }}
      >
        <Alert
          severity="warning"
          sx={{ alignItems: "center", fontWeight: 700, color: "#4a2e00", background: "#fff1cc", border: "1px solid #7a4b00", "& .MuiAlert-icon": { color: "#7a4b00" } }}
          action={
            <>
              {onUndo && (
                <Button type="button" onClick={onUndo} data-ga-click="fast_scoring_undo" sx={{ minHeight: { xs: 36, sm: 40 }, fontWeight: 900, textTransform: "none", color: "#4a2e00" }}>
                  {t("Undo")}
                </Button>
              )}
              <Button type="button" onClick={onClose} sx={{ minHeight: { xs: 36, sm: 40 }, minWidth: 0, fontWeight: 800, textTransform: "none", color: "#4a2e00" }}>
                {t("OK")}
              </Button>
            </>
          }
        >
          {text}
        </Alert>
      </Snackbar>
      {/* No way out but an answer. */}
      <Dialog open={step === "pause"} maxWidth="xs" fullWidth aria-labelledby="scoring-pace-title">
        <DialogTitle id="scoring-pace-title" sx={{ fontWeight: 900, color: "#0F2E25" }}>{t("Scoring is paused")}</DialogTitle>
        <DialogContent>
          <Typography sx={{ color: "#40505e" }}>
            {t("Balls are being added much faster than they can be bowled. Are you catching up, or was it a mistake?")}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: "wrap" }}>
          <Button type="button" onClick={onMistake} data-ga-click="fast_scoring_mistake" sx={{ minHeight: { xs: 38, sm: 44 }, fontWeight: 800, textTransform: "none", color: "#0F2E25" }}>
            {t("It was a mistake")}
          </Button>
          <Button type="button" variant="contained" onClick={onCatchingUp} data-ga-click="fast_scoring_catching_up" sx={{ minHeight: { xs: 38, sm: 44 }, fontWeight: 900, textTransform: "none" }}>
            {t("I'm catching up")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ScoringPaceNotice;
