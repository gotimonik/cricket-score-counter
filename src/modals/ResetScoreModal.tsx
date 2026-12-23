import React, { useState } from "react";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import {
  Box,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import ModalInfoButton from "../components/ModalInfoButton";

const BALLS_STEP = 5;
const MIN_BALLS = 5;
const MAX_BALLS = 300;

export default function ResetScoreModal({
  open,
  handleClose,
  handleSubmit,
}: {
  open: boolean;
  handleClose: () => void;
  handleSubmit: (
    noOfOvers: number,
    matchLengthMode: "overs" | "balls",
    totalBalls: number
  ) => void;
}) {
  const [overs, setOvers] = useState<number>(8);
  const [matchLengthMode, setMatchLengthMode] = useState<"overs" | "balls">(
    "overs"
  );
  const [balls, setBalls] = useState<number>(30);
  const isBallsValid =
    matchLengthMode !== "balls" ||
    (balls > 0 && balls >= MIN_BALLS && balls <= MAX_BALLS && balls % BALLS_STEP === 0);
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      disableScrollLock
      onClose={handleClose}
      sx={{
        "& .MuiDialog-paper": {
          borderRadius: 5,
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--app-accent-start, #43cea2) 14%, #e0eafc 86%) 0%, #f8fffc 100%)",
          boxShadow:
            "0 8px 32px 0 color-mix(in srgb, var(--app-accent-start, #43cea2) 35%, transparent 65%)",
          border: "2px solid var(--app-accent-start, #43cea2)",
          backdropFilter: "blur(8px)",
          maxWidth: "94vw",
          width: { xs: "94vw", md: "50vw", sm: "94vw" },
          margin: "8px",
        },
      }}
    >
      <DialogTitle
        sx={{
          fontWeight: 800,
          color: "var(--app-accent-text, #185a9d)",
          textAlign: "center",
          pb: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 1,
          position: "relative",
        }}
      >
        <ModalInfoButton
          title={t("Resetting the score")}
          description={t(
            "Lets you start a new match or fix mistakes. All previous runs, wickets, and overs will be cleared. This action cannot be undone.",
          )}
          iconSx={{ position: "absolute", right: 8, top: 8 }}
        />
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "flex-start",
            gap: 0.6,
            px: 1.6,
            py: 0.4,
            borderRadius: 999,
            background:
              "color-mix(in srgb, var(--app-accent-start, #43cea2) 12%, #ffffff 88%)",
            border:
              "1px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 35%, transparent 65%)",
            fontSize: "calc(17px * var(--app-font-scale, 1))",
            fontWeight: 800,
          }}
        >
          <span role="img" aria-label="reset">
            🔄
          </span>
          {t("Restart Match?")}
        </Box>
      </DialogTitle>
      <DialogContent
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          pt: 0,
        }}
      >
        <Typography
          sx={{
            color: "var(--app-accent-text, #185a9d)",
            mb: 1.2,
            textAlign: "left",
            fontSize: "calc(13px * var(--app-font-scale, 1))",
          }}
        >
          {t("Set the match length for the new match:")}
        </Typography>
        <Box
          sx={{
            width: "100%",
            p: 1.2,
            borderRadius: 2,
            border:
              "1px solid color-mix(in srgb, var(--app-accent-end, #185a9d) 20%, transparent 80%)",
            background:
              "color-mix(in srgb, var(--app-accent-end, #185a9d) 6%, #ffffff 94%)",
          }}
        >
          <ToggleButtonGroup
            value={matchLengthMode}
            exclusive
            fullWidth
            size="small"
            onChange={(_e, value) => {
              if (value) setMatchLengthMode(value);
            }}
            sx={{
              mb: 1,
              background: "#fff",
              borderRadius: 2,
              "& .MuiToggleButton-root": {
                fontWeight: 700,
                textTransform: "none",
                borderRadius: 2,
              },
              "& .Mui-selected": {
                background:
                  "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%) !important",
                color: "#fff !important",
              },
            }}
          >
            <ToggleButton value="overs" data-ga-click="reset_match_length_mode_overs">
              {t("By Overs")}
            </ToggleButton>
            <ToggleButton value="balls" data-ga-click="reset_match_length_mode_balls">
              {t("By Balls")}
            </ToggleButton>
          </ToggleButtonGroup>
          {matchLengthMode === "balls" ? (
            <>
              <label
                htmlFor="nomberOfBalls"
                style={{
                  fontWeight: 600,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  marginBottom: 6,
                  display: "block",
                  color: "var(--app-accent-text, #185a9d)",
                }}
              >
                {t("Balls")}
              </label>
              <TextField
                autoFocus
                required
                margin="dense"
                id="nomberOfBalls"
                aria-label="Balls"
                type="number"
                size="small"
                error={!isBallsValid}
                helperText={
                  isBallsValid
                    ? t("In steps of {{step}}", { step: BALLS_STEP })
                    : t("Enter a multiple of {{step}} between {{min}} and {{max}}.", {
                        step: BALLS_STEP,
                        min: MIN_BALLS,
                        max: MAX_BALLS,
                      })
                }
                inputProps={{
                  min: MIN_BALLS,
                  max: MAX_BALLS,
                  step: BALLS_STEP,
                  inputMode: "numeric",
                  style: {
                    textAlign: "center",
                    fontWeight: 700,
                    fontSize: "calc(22px * var(--app-font-scale, 1))",
                    letterSpacing: 1,
                    padding: "10px 0",
                    touchAction: "manipulation",
                  },
                }}
                fullWidth
                variant="outlined"
                value={balls}
                onChange={(e) => setBalls(Number(e.target.value))}
                sx={{
                  mt: 1,
                  mb: 0.2,
                  borderRadius: 2,
                  background: "#fff",
                  boxShadow:
                    "0 1px 4px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 13%, transparent 87%)",
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                  },
                }}
              />
            </>
          ) : (
            <>
              <label
                htmlFor="nomberOfOvers"
                style={{
                  fontWeight: 600,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  marginBottom: 6,
                  display: "block",
                  color: "var(--app-accent-text, #185a9d)",
                }}
              >
                {t("Overs")}
              </label>
              <TextField
                autoFocus
                required
                margin="dense"
                id="nomberOfOvers"
                aria-label="Overs"
                type="number"
                size="small"
                inputProps={{
                  min: 1,
                  max: 100,
                  inputMode: "numeric",
                  pattern: "[0-9]*",
                  style: {
                    textAlign: "center",
                    fontWeight: 700,
                    fontSize: "calc(22px * var(--app-font-scale, 1))",
                    letterSpacing: 1,
                    padding: "10px 0",
                    touchAction: "manipulation",
                  },
                }}
                fullWidth
                variant="outlined"
                value={overs}
                onChange={(e) => setOvers(Number(e.target.value))}
                sx={{
                  mt: 1,
                  mb: 0.2,
                  borderRadius: 2,
                  background: "#fff",
                  boxShadow:
                    "0 1px 4px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 13%, transparent 87%)",
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 2,
                  },
                }}
              />
            </>
          )}
        </Box>
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between", px: 3, pb: 2 }}>
        <Button
          data-ga-click="cancel_reset_score"
          onClick={handleClose}
          color="secondary"
          variant="outlined"
          sx={{
            fontWeight: 600,
            borderRadius: 2,
            px: 3,
            py: 1,
            fontSize: "calc(15px * var(--app-font-scale, 1))",
            borderWidth: 2,
            background: "#fff",
            transition: "all 0.2s",
            "&:hover": {
              background: "linear-gradient(90deg, #ffffff 0%, #f3fbff 100%)",
              borderColor: "var(--app-accent-text, #185a9d)",
            },
          }}
        >
          {t("Cancel")}
        </Button>
        <Button
          data-ga-click="confirm_reset_score"
          type="submit"
          disabled={matchLengthMode === "balls" ? !isBallsValid : !overs}
          onClick={() => {
            if (matchLengthMode === "balls") {
              if (!isBallsValid) return;
              handleSubmit(Math.ceil(balls / 5), "balls", balls);
            } else if (overs) {
              handleSubmit(overs, "overs", overs * 6);
            }
          }}
          color="primary"
          variant="contained"
          sx={{
            fontWeight: 700,
            borderRadius: 2,
            px: 3.2,
            py: 1,
            fontSize: "calc(15px * var(--app-font-scale, 1))",
            background:
              "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
            color: "#fff",
            boxShadow:
              "0 2px 8px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 22%, transparent 78%)",
            transition: "all 0.2s",
            "&:hover": {
              background:
                "linear-gradient(90deg, var(--app-accent-end, #185a9d) 0%, var(--app-accent-start, #43cea2) 100%)",
              color: "#fff",
            },
          }}
        >
          {t("Restart")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
