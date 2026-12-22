import React from "react";
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { PhonelinkRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import ScorerService from "../../services/ScorerService";
import { APP_URL } from "../../utils/constant";
import { copyText, shareNative } from "../../utils/share";
import QrCode from "../share/QrCode";

/** On the scoring phone: a one-time QR code that hands the live match to another phone. */
const MoveScoringDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  code: string;
  clientMatchId: string;
  isTournament: boolean;
}> = ({ open, onClose, code, clientMatchId, isTournament }) => {
  const { t } = useTranslation();
  const [link, setLink] = React.useState("");
  const [error, setError] = React.useState("");
  const [attempt, setAttempt] = React.useState(0);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLink("");
    setError("");
    setCopied(false);
    ScorerService.createMove(code, clientMatchId)
      .then(({ token }) => !cancelled && setLink(`${APP_URL}/score-here/${encodeURIComponent(code)}?k=${encodeURIComponent(token)}`))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : t("Something went wrong.")));
    return () => {
      cancelled = true;
    };
  }, [open, code, clientMatchId, attempt, t]);

  const send = async () => {
    const outcome = await shareNative({ title: t("Score this match"), text: t("Open this on the phone that will score the match"), url: link });
    if (outcome === "unsupported") setCopied(await copyText(link));
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900, color: "#0F2E25" }}>
        <PhonelinkRounded /> {t("Move to another phone")}
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ fontSize: 14.5, color: "#40505e" }}>
          {t("Scan this with the phone that will score from now on. It opens the match exactly where you are, and scoring stops on this phone.")}
        </Typography>
        <Box sx={{ minHeight: 232, my: 1.5, display: "grid", placeItems: "center" }}>
          {error ? (
            <Alert severity="error" action={<Button size="small" onClick={() => setAttempt((n) => n + 1)}>{t("Try again")}</Button>}>
              {error}
            </Alert>
          ) : link ? (
            <QrCode value={link} size={224} label={t("QR code to move the match")} />
          ) : (
            <CircularProgress aria-label={t("Loading")} />
          )}
        </Box>
        <Typography sx={{ fontSize: 13, color: "#526274" }}>
          {t("Works once, for 15 minutes. Only show it to someone you trust to score.")}
          {isTournament ? ` ${t("They need to sign in, so the result can be saved to the tournament.")}` : ""}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} sx={{ textTransform: "none", fontWeight: 800 }}>{t("Close")}</Button>
        <Button variant="contained" disabled={!link} onClick={send} sx={{ textTransform: "none", fontWeight: 900, color: "#fff" }}>
          {copied ? t("Copied") : t("Send link")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MoveScoringDialog;
