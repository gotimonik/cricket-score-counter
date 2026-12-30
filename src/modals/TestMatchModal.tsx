import React from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { FlagRounded, HandshakeRounded, LocalCafeRounded, NightsStayRounded, PlayArrowRounded, RestaurantRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { testDayText, type TestBreak, type TestState } from "../utils/testMatch";
import { plainSx, primarySx } from "./TestBreakModal";

const ink = "var(--app-accent-text, #185a9d)";
const text = { fontSize: "calc(14px * var(--app-font-scale, 1))", lineHeight: 1.5, color: "#44525f" } as const;

interface Props {
  test: TestState;
  /** Where the match stands, in words. */
  situation: string;
  /** Missing when the innings can't be declared. */
  onDeclare?: () => void;
  onPause: (pause: TestBreak) => void;
  onResume: () => void;
  onDraw: () => void;
  onClose: () => void;
}

/** Scorer's menu of a Test match: declare, lunch, tea, end of the day, draw. */
const TestMatchModal: React.FC<Props> = ({ test, situation, onDeclare, onPause, onResume, onDraw, onClose }) => {
  const { t } = useTranslation();
  const [askDraw, setAskDraw] = React.useState(false);
  const lastDay = test.day >= test.days;
  const over = lastDay && test.pause === "stumps";
  const option = (icon: React.ReactNode, title: string, detail: string, onClick: () => void, ga: string) => (
    <Button
      key={ga}
      data-ga-click={ga}
      onClick={onClick}
      startIcon={icon}
      sx={{ minHeight: { xs: 48, sm: 56 }, minWidth: 0, whiteSpace: "normal", px: 2, justifyContent: "flex-start", textAlign: "left", textTransform: "none", borderRadius: 3, color: "#0F2E25", background: "#fff", border: "1px solid #dfe8e4", "&:hover": { background: "#f3f8f5" } }}
    >
      <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        <Box component="span" sx={{ display: "block", fontWeight: 800, fontSize: "calc(15.5px * var(--app-font-scale, 1))", lineHeight: 1.3 }}>{title}</Box>
        <Box component="span" sx={{ display: "block", ...text, lineHeight: 1.35 }}>{detail}</Box>
      </Box>
    </Button>
  );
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
        {askDraw ? t("End the match as a draw?") : testDayText(test)}
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        {askDraw ? (
          <Typography sx={{ ...text, textAlign: "center" }}>{t("Time is up and nobody has won. The scores are kept.")}</Typography>
        ) : (
          <>
            {situation && <Typography sx={{ ...text, mb: 1.5, textAlign: "center", fontWeight: 700, overflowWrap: "anywhere" }}>{situation}</Typography>}
            {over && <Typography sx={{ ...text, mb: 1.5, px: 1.5, py: 1, borderRadius: 2.5, color: "#6b4a00", background: "#fdf3d7" }}>{t("That was the last day. If nobody has won, end the match as a draw.")}</Typography>}
            <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1 }}>
              {test.pause
                ? option(<PlayArrowRounded />, test.pause === "stumps" ? t("Start day {{n}}", { n: test.day + 1 }) : t("Start play again"), t("Scoring a ball does this too"), onResume, "test_resume")
                : [
                    ...(onDeclare ? [option(<FlagRounded />, t("Declare the innings"), t("The batting captain closes the innings"), onDeclare, "test_declare")] : []),
                    option(<RestaurantRounded />, t("Lunch"), t("People watching see it"), () => onPause("lunch"), "test_lunch"),
                    option(<LocalCafeRounded />, t("Tea"), t("People watching see it"), () => onPause("tea"), "test_tea"),
                    option(<NightsStayRounded />, t("End of day {{n}} (stumps)", { n: test.day }), t("The match is saved. Resume it from the tournament page."), () => onPause("stumps"), "test_stumps"),
                  ]}
              {option(<HandshakeRounded />, t("End the match as a draw"), t("Time is up and nobody has won"), () => setAskDraw(true), "test_draw")}
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", gap: 1, pb: 2 }}>
        <Button onClick={askDraw ? () => setAskDraw(false) : onClose} sx={plainSx}>{askDraw ? t("Go back") : t("Close")}</Button>
        {askDraw && <Button data-ga-click="test_draw_confirm" variant="contained" onClick={onDraw} sx={primarySx}>{t("End as a draw")}</Button>}
      </DialogActions>
    </Dialog>
  );
};

export default TestMatchModal;
