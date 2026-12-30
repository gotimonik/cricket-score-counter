import React from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { followOnChoice, inningsScore, nextTargetScore, testDayText, testInnings, type TestSnapshot, type TestState } from "../utils/testMatch";
import { situationText } from "../utils/testMatch";

const ink = "var(--app-accent-text, #185a9d)";
const gradient = "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)";
export const primarySx = {
  minHeight: 48,
  px: 2.5,
  borderRadius: 2,
  textTransform: "none",
  fontWeight: 800,
  fontSize: "calc(15px * var(--app-font-scale, 1))",
  lineHeight: 1.3,
  color: "#fff",
  background: gradient,
  "&:hover": { background: gradient, filter: "brightness(0.94)" },
} as const;
export const plainSx = { minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: "#0F2E25" } as const;

interface Props {
  state: TestSnapshot & { test: TestState };
  /** All out. Otherwise the scorer is about to declare. */
  allOut: boolean;
  onStart: (followOn: boolean) => void;
  /** All out: the last ball was a mistake. */
  onUndo?: () => void;
  /** Declare: not now. */
  onClose?: () => void;
  /** Lunch, tea, stumps or a draw. */
  onStopPlay: () => void;
}

/** Between two innings of a Test match: who bats next, with the follow-on when it's allowed. */
const TestBreakModal: React.FC<Props> = ({ state, allOut, onStart, onUndo, onClose, onStopPlay }) => {
  const { t } = useTranslation();
  const innings = testInnings(state);
  const now = innings[innings.length - 1];
  if (!now || now.no === 4) return null;
  const [a = "", b = ""] = state.teams as string[];
  const { lead, allowed } = followOnChoice(state);
  const mayFollowOn = now.no === 2 && allowed;
  const next = now.no === 2 ? a : b;
  const target = now.no === 3 ? nextTargetScore(state) : 0;
  const line = now.no === 1 ? "" : now.no === 3 ? t("{{team}} need {{runs}} runs to win", { team: b, runs: target }) : situationText(state);
  return (
    <Dialog
      open
      disableScrollLock
      onClose={onClose}
      sx={{
        "& .MuiDialog-paper": {
          borderRadius: 5,
          background: "linear-gradient(135deg, color-mix(in srgb, var(--app-accent-start, #43cea2) 14%, #e0eafc 86%) 0%, #f8fffc 100%)",
          border: "2px solid var(--app-accent-start, #43cea2)",
          width: { xs: "94vw", sm: "460px" },
          maxWidth: "94vw",
          margin: "8px",
        },
      }}
    >
      <DialogTitle sx={{ pb: 0.5, textAlign: "center", fontWeight: 900, fontSize: "calc(21px * var(--app-font-scale, 1))", color: ink }}>
        {allOut ? t("Innings over") : t("Declare the innings?")}
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 }, textAlign: "center" }}>
        <Typography sx={{ fontWeight: 900, fontSize: "calc(19px * var(--app-font-scale, 1))", color: "#0F2E25", overflowWrap: "anywhere" }}>
          {now.team} {inningsScore(allOut ? now : { ...now, declared: true })}
        </Typography>
        {line && <Typography sx={{ mt: 0.5, fontWeight: 800, fontSize: "calc(16px * var(--app-font-scale, 1))", color: ink, overflowWrap: "anywhere" }}>{line}</Typography>}
        {mayFollowOn && (
          <Typography sx={{ mt: 1.25, fontSize: "calc(14px * var(--app-font-scale, 1))", lineHeight: 1.5, color: "#44525f" }}>
            {t("{{team}} lead by {{runs}}, enough for the follow-on. The captain of {{team}} chooses who bats now.", { team: a, runs: lead })}
          </Typography>
        )}
        {state.test.pause && (
          <Box sx={{ mt: 1.25, display: "inline-block", px: 1.5, py: 0.5, borderRadius: 99, fontWeight: 800, fontSize: "calc(14px * var(--app-font-scale, 1))", color: "#6b4a00", background: "#fdf3d7" }}>
            {testDayText(state.test)}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2, flexDirection: "column", alignItems: "stretch", gap: 1, "& > :not(style) ~ :not(style)": { ml: 0 } }}>
        <Button data-ga-click="test_next_innings" variant="contained" onClick={() => onStart(false)} sx={primarySx}>
          {now.no === 3 ? t("Start the chase: {{team}} bat", { team: next }) : t("{{team}} bat next", { team: next })}
        </Button>
        {mayFollowOn && (
          <Button data-ga-click="test_follow_on" variant="contained" onClick={() => onStart(true)} sx={primarySx}>
            {t("Follow-on: {{team}} bat again", { team: b })}
          </Button>
        )}
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
          {allOut
            ? onUndo && <Button data-ga-click="test_undo_last_ball" onClick={onUndo} sx={plainSx}>{t("Undo last ball")}</Button>
            : <Button data-ga-click="test_keep_batting" onClick={onClose} sx={plainSx}>{t("Keep batting")}</Button>}
          {allOut && <Button data-ga-click="test_stop_play" onClick={onStopPlay} sx={plainSx}>{t("Break or end of day")}</Button>}
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default TestBreakModal;
