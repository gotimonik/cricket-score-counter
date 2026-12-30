import React from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

/** "moved": handed over from this phone. "busy": another phone was already scoring. "reset": the organizer erased the tournament's matches. */
export type MovedReason = "moved" | "busy" | "reset";

/** Covers the scoring screen while another phone scores the match, so nothing entered here gets lost. */
const ScoringMovedDialog: React.FC<{
  reason: MovedReason | null;
  onTakeOver: () => Promise<void>;
  onWatch: () => void;
  onLeave: () => void;
}> = ({ reason, onTakeOver, onWatch, onLeave }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  React.useEffect(() => setError(""), [reason]);
  const takeOver = async () => {
    setBusy(true);
    setError("");
    try {
      await onTakeOver();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Something went wrong."));
    } finally {
      setBusy(false);
    }
  };
  if (reason === "reset") {
    return (
      <Dialog open fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 900, color: "#0F2E25" }}>{t("This match was erased")}</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14.5, color: "#40505e" }}>{t("The organizer reset the tournament. Balls entered here are not saved any more.")}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button data-ga-click="scoring_reset_leave" variant="contained" onClick={onLeave} sx={{ textTransform: "none", fontWeight: 900, color: "#fff" }}>{t("Leave")}</Button>
        </DialogActions>
      </Dialog>
    );
  }
  return (
    <Dialog open={Boolean(reason)} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 900, color: "#0F2E25" }}>
        {reason === "moved" ? t("Scoring moved to another phone") : t("Another phone is scoring this match")}
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ fontSize: 14.5, color: "#40505e" }}>
          {reason === "moved"
            ? t("This phone has stopped scoring. You can follow the match live, or bring the scoring back here.")
            : t("Only one phone can score at a time. If you take over, you carry on from the other phone's latest ball and it stops scoring.")}
        </Typography>
        {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: "wrap", gap: 1 }}>
        <Button data-ga-click="scoring_take_over" disabled={busy} onClick={takeOver} sx={{ textTransform: "none", fontWeight: 800 }}>
          {reason === "moved" ? t("Score here again") : t("Take over")}
        </Button>
        <Button data-ga-click="scoring_moved_watch" variant="contained" onClick={onWatch} sx={{ textTransform: "none", fontWeight: 900, color: "#fff" }}>
          {t("Watch live")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ScoringMovedDialog;
