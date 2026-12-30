import React, { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PanToolIcon from "@mui/icons-material/PanTool";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { useTranslation } from "react-i18next";

interface Props {
  open: boolean;
  /** The ball it belongs to, e.g. "Starc to Rohit, 1 run". */
  ball: string;
  fielders: string[];
  /** Already marked on this ball. */
  current?: string;
  /** "" removes the mark. */
  onConfirm: (fielder: string) => void;
  onClose: () => void;
}

/** Marks a dropped catch on the last ball. The score doesn't change. */
const DroppedCatchModal: React.FC<Props> = ({ open, ball, fielders, current = "", onConfirm, onClose }) => {
  const { t } = useTranslation();
  const [fielder, setFielder] = useState(current);
  useEffect(() => {
    if (open) setFielder(current);
  }, [open, current]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" disableScrollLock PaperProps={{ sx: { borderRadius: 4 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900 }}>
        <PanToolIcon />
        {t("Dropped catch")}
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ mt: 1.5, mb: 1.25, fontWeight: 700, fontSize: "calc(13.5px * var(--app-font-scale, 1))", color: "#40505e" }}>
          {t("Last ball")}: {ball}
          <br />
          {t("Who dropped it? The score doesn't change.")}
        </Typography>
        <Box role="radiogroup" aria-label={t("Who dropped it?")} sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 0.9 }}>
          {fielders.map((name) => {
            const selected = fielder === name;
            return (
              <Button
                key={name}
                role="radio"
                aria-checked={selected}
                variant={selected ? "contained" : "outlined"}
                disableElevation
                startIcon={selected ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />}
                onClick={() => setFielder(name)}
                sx={{ justifyContent: "flex-start", textAlign: "left", whiteSpace: "normal", borderRadius: 2, minHeight: { xs: 36, sm: 42 }, fontWeight: 800 }}
              >
                {name}
              </Button>
            );
          })}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {current && (
          <Button onClick={() => onConfirm("")} sx={{ mr: "auto", fontWeight: 800 }}>
            {t("Remove mark")}
          </Button>
        )}
        <Button onClick={onClose} sx={{ fontWeight: 800 }}>
          {t("Cancel")}
        </Button>
        <Button data-ga-click="confirm_dropped_catch" variant="contained" disabled={!fielder} onClick={() => onConfirm(fielder)} sx={{ fontWeight: 800 }}>
          {t("Save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DroppedCatchModal;
