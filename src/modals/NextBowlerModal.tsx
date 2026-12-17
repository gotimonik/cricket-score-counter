import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import SportsBaseballIcon from "@mui/icons-material/SportsBaseball";
import { useTranslation } from "react-i18next";

const primaryButtonSx = {
  textTransform: "none",
  fontWeight: 700,
  fontSize: "calc(14px * var(--app-font-scale, 1))",
  minHeight: 40,
  px: 2.25,
  py: 0.9,
  color: "#fff",
  borderRadius: 2,
  background:
    "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
  boxShadow:
    "0 2px 8px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 22%, transparent 78%)",
  "&:hover": {
    background:
      "linear-gradient(90deg, var(--app-accent-end, #185a9d) 0%, var(--app-accent-start, #43cea2) 100%)",
  },
};

const playerButtonSx = {
  justifyContent: "flex-start",
  textTransform: "none",
  borderRadius: 2,
  minHeight: { xs: 40, sm: 46 },
  px: 1.2,
  fontWeight: 800,
  color: "var(--app-accent-text, #185a9d)",
  borderColor:
    "color-mix(in srgb, var(--app-accent-end, #185a9d) 55%, transparent 45%)",
  background:
    "color-mix(in srgb, var(--app-accent-end, #185a9d) 10%, #fff 90%)",
  "& .MuiButton-startIcon": {
    mr: 0.8,
  },
};

interface NextBowlerModalProps {
  open: boolean;
  bowlers: string[];
  currentBowler: string;
  onConfirm: (bowler: string) => void;
}

const NextBowlerModal: React.FC<NextBowlerModalProps> = ({
  open,
  bowlers,
  currentBowler,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [bowler, setBowler] = useState("");
  const [error, setError] = useState("");
  const allowedBowlers = useMemo(
    () => bowlers.filter((name) => name !== currentBowler),
    [bowlers, currentBowler],
  );

  useEffect(() => {
    if (!open) return;
    setBowler((prev) =>
      prev && allowedBowlers.includes(prev) ? prev : (allowedBowlers[0] ?? ""),
    );
    setError("");
  }, [open, allowedBowlers]);

  return (
    <Dialog
      open={open}
      disableScrollLock
      fullWidth
      maxWidth="xs"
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
          maxHeight: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }, // inside the safe-area padding of .MuiDialog-container
          m: { xs: "8px", sm: 2 },
          p: { xs: 1.5, sm: 2 },
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          color: "var(--app-accent-text, #185a9d)",
          fontWeight: 800,
          pb: 1,
        }}
      >
        <SportsBaseballIcon />
        {t("Select Next Bowler")}
      </DialogTitle>
      <DialogContent
        sx={{
          width: "100%",
          px: { xs: 1.5, sm: 3 },
          overflowY: "auto",
          scrollbarGutter: "stable",
        }}
      >
        <Typography
          sx={{
            color: "var(--app-accent-text, #185a9d)",
            fontWeight: 800,
            fontSize: "calc(13px * var(--app-font-scale, 1))",
            mb: 1.5,
          }}
        >
          {t("Over completed. Choose bowler for next over.")}
        </Typography>
        <Box
          sx={{
            p: 1.6,
            borderRadius: 2,
            border:
              "1.5px solid color-mix(in srgb, var(--app-accent-end, #185a9d) 45%, transparent 55%)",
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--app-accent-end, #185a9d) 10%, #ffffff 90%) 0%, #f8fffc 100%)",
            boxShadow:
              "0 2px 8px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 14%, transparent 86%)",
          }}
        >
          <Typography
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.7,
              fontWeight: 900,
              fontSize: "calc(15px * var(--app-font-scale, 1))",
              color: "var(--app-accent-text, #185a9d)",
            }}
          >
            <SportsBaseballIcon fontSize="small" />
            {t("Pick the Next Bowler")}
          </Typography>
          <Typography
            sx={{
              color: "var(--app-accent-text, #185a9d)",
              fontSize: "calc(13px * var(--app-font-scale, 1))",
              mb: 1.2,
            }}
          >
            {t("Last over bowler cannot bowl consecutive overs.")}
          </Typography>
          {currentBowler && (
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.6,
                borderRadius: 999,
                px: 1.2,
                py: 0.4,
                mb: 1.2,
                border:
                  "1px solid color-mix(in srgb, var(--app-accent-end, #185a9d) 35%, transparent 65%)",
                background:
                  "color-mix(in srgb, var(--app-accent-end, #185a9d) 8%, #fff 92%)",
                color: "var(--app-accent-text, #185a9d)",
                fontSize: "calc(12px * var(--app-font-scale, 1))",
                fontWeight: 600,
              }}
            >
              {t("Last over")}: {currentBowler}
            </Box>
          )}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(0, 1fr)" },
              gap: 0.9,
            }}
          >
            {allowedBowlers.map((name) => {
              const selected = name === bowler;
              return (
                <Button
                  key={`next-bowler-${name}`}
                  variant={selected ? "contained" : "outlined"}
                  startIcon={
                    selected ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />
                  }
                  onClick={() => {
                    setError("");
                    setBowler(name);
                  }}
                  sx={{
                    ...playerButtonSx,
                    color: selected
                      ? "#fff"
                      : "var(--app-accent-text, #185a9d)",
                    background: selected
                      ? "linear-gradient(90deg, var(--app-accent-end, #185a9d) 0%, var(--app-accent-start, #43cea2) 100%)"
                      : "color-mix(in srgb, var(--app-accent-end, #185a9d) 10%, #fff 90%)",
                  }}
                >
                  {name}
                </Button>
              );
            })}
          </Box>
        </Box>
        {!allowedBowlers.length && (
          <Typography
            sx={{
              color: "#e53935",
              fontSize: "calc(13px * var(--app-font-scale, 1))",
              mt: 1,
            }}
          >
            {t(
              "No eligible bowler available. Previous over bowler cannot bowl consecutive overs.",
            )}
          </Typography>
        )}
        {error && (
          <Typography
            sx={{
              color: "#e53935",
              fontSize: "calc(13px * var(--app-font-scale, 1))",
              mt: 1,
            }}
          >
            {error}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button
          data-ga-click="confirm_next_bowler"
          variant="contained"
          onClick={() => {
            if (!bowler) {
              setError(t("Please select a bowler."));
              return;
            }
            if (bowler === currentBowler) {
              setError(t("Same bowler cannot bowl the next over."));
              return;
            }
            onConfirm(bowler);
          }}
          disabled={!allowedBowlers.length}
          sx={primaryButtonSx}
        >
          {t("Confirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NextBowlerModal;
