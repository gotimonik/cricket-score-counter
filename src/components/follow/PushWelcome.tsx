import React from "react";
import { useLocation } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from "@mui/material";
import { NotificationsActiveRounded } from "@mui/icons-material";
import AuthService from "../../services/AuthService";
import { isAdFreePage } from "../../utils/adRules";
import { BOARD } from "../../utils/brand";
import { enablePush, pushState } from "../../utils/push";
import { OFFER_TEXT, OFFER_TITLE, neverAnswered, offerAnswered, saidLater } from "../../utils/pushOffer";
import { isTextField } from "../../utils/textField";
import { goldButtonSx } from "../ui/Pavilion";

/** Signing in, scoring, watching a match, bidding: never in the way there. It comes on the next page. */
const isBusyPage = (pathname: string): boolean => /^\/(login|signup|reset-password)(\/|$)/.test(pathname) || isAdFreePage(pathname);
const LOOK_MS = 1_200;

/**
 * Phone apps, once, after registering or signing in: what notifications bring,
 * before the phone's own question, which an iPhone asks only one time. That
 * question comes after "Turn on" and never by itself.
 */
const PushWelcome: React.FC = () => {
  const { pathname } = useLocation();
  /** Someone has just signed in and wasn't asked yet. */
  const [due, setDue] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let was = AuthService.isLoggedIn();
    return AuthService.subscribe(() => {
      const now = AuthService.isLoggedIn();
      if (now === was) return;
      was = now;
      setDue(now);
      if (!now) setOpen(false);
    });
  }, []);

  React.useEffect(() => {
    if (!due || open || isBusyPage(pathname)) return undefined;
    let gone = false;
    const timer = window.setInterval(async () => {
      // One thing at a time: not over another pop-up, not while typing.
      if (document.querySelector(".MuiDialog-root") || isTextField(document.activeElement)) return;
      window.clearInterval(timer);
      const ask = neverAnswered() && (await pushState()) === "prompt";
      if (gone) return;
      setDue(false);
      setOpen(ask);
    }, LOOK_MS);
    return () => {
      gone = true;
      window.clearInterval(timer);
    };
  }, [due, open, pathname]);

  const later = React.useCallback(() => {
    saidLater();
    setOpen(false);
    offerAnswered();
  }, []);
  const turnOn = async () => {
    setBusy(true);
    await enablePush();
    setBusy(false);
    setOpen(false);
    offerAnswered();
  };

  // Android's back button closes this, not the page below.
  React.useEffect(() => {
    if (!open) return undefined;
    const back = (event: Event) => {
      event.preventDefault();
      if (!busy) later();
    };
    window.addEventListener("app:back", back);
    return () => window.removeEventListener("app:back", back);
  }, [open, busy, later]);

  return (
    <Dialog open={open} onClose={busy ? undefined : later} fullWidth maxWidth="xs" aria-labelledby="push-welcome-title" PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}>
      <Box sx={{ px: 3, pt: 3, pb: 2.25, textAlign: "center", background: `radial-gradient(120% 140% at 50% 0%, #1d4a3c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`, borderBottom: `3px solid ${BOARD.gold}` }}>
        <Box sx={{ width: 64, height: 64, mx: "auto", mb: 1.25, borderRadius: "50%", display: "grid", placeItems: "center", color: BOARD.goldLight, background: "rgba(217,180,90,0.16)", border: "1px solid rgba(217,180,90,0.55)" }}>
          <NotificationsActiveRounded sx={{ fontSize: 34 }} />
        </Box>
        <Typography id="push-welcome-title" component="h2" sx={{ color: "#fff !important", fontWeight: 900, fontSize: 20, lineHeight: 1.2 }}>{OFFER_TITLE}</Typography>
      </Box>
      <DialogContent sx={{ pt: 2.25, pb: 1, textAlign: "center" }}>
        <Typography sx={{ color: "#1d2b26 !important", fontWeight: 600, fontSize: 15, lineHeight: 1.5 }}>{OFFER_TEXT}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2.5, pt: 1.5, flexDirection: "column", gap: 1 }}>
        <Button fullWidth disabled={busy} onClick={turnOn} data-ga-click="push_welcome_yes" sx={{ ...goldButtonSx, minHeight: { xs: 42, sm: 48 } }}>Turn on</Button>
        <Button fullWidth disabled={busy} onClick={later} data-ga-click="push_welcome_later" sx={{ minHeight: { xs: 38, sm: 44 }, borderRadius: 99, textTransform: "none", fontWeight: 800, color: BOARD.green }}>Not now</Button>
      </DialogActions>
    </Dialog>
  );
};

export default PushWelcome;
