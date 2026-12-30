import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { NotificationsActiveRounded } from "@mui/icons-material";
import AuthService from "../../services/AuthService";
import { BOARD } from "../../utils/brand";
import { enablePush, pushState } from "../../utils/push";
import { OFFER_TEXT, OFFER_TITLE, mayOffer, onOfferAnswered, saidLater } from "../../utils/pushOffer";

/**
 * Home, only in the iPhone and Android apps, for people who are signed in and
 * were never asked: says what they would get before the phone's own question,
 * which can only be asked once.
 */
const PushOffer: React.FC = () => {
  const [show, setShow] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    let gone = false;
    const look = () => {
      if (!AuthService.isLoggedIn() || !mayOffer()) return setShow(false);
      pushState().then((s) => !gone && setShow(s === "prompt"));
      return undefined;
    };
    look();
    const stop = AuthService.subscribe(look);
    // Answered in the pop-up on top of this page (PushWelcome).
    const answered = onOfferAnswered(() => setShow(false));
    return () => {
      gone = true;
      stop();
      answered();
    };
  }, []);
  if (!show) return null;

  return (
    <Box
      component="section"
      aria-labelledby="push-offer-title"
      sx={{ width: "100%", maxWidth: 1080, mx: "auto", mb: 2, p: { xs: 2, sm: 2.5 }, boxSizing: "border-box", borderRadius: "14px", textAlign: "left", color: BOARD.chalk, background: `linear-gradient(135deg, #1d4a3c 0%, ${BOARD.greenDeep} 100%)`, border: `1px solid ${BOARD.gold}` }}
    >
      <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
        <NotificationsActiveRounded sx={{ color: BOARD.gold, mt: 0.25 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography id="push-offer-title" component="h2" sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.3, color: "#fff" }}>{OFFER_TITLE}</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 14.5, lineHeight: 1.5, color: "rgba(255,255,255,0.88)" }}>
            {OFFER_TEXT}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ mt: 1.75, display: "flex", flexWrap: "wrap", gap: 1 }}>
        <Button
          disabled={busy}
          data-ga-click="push_offer_yes"
          onClick={async () => {
            setBusy(true);
            await enablePush();
            setShow(false);
          }}
          sx={{ minHeight: { xs: 38, sm: 44 }, px: 2.5, borderRadius: 99, textTransform: "none", fontWeight: 800, fontSize: 15, color: "#2A1F05", background: `linear-gradient(180deg, #F8E3A6 0%, ${BOARD.gold} 100%)`, "&:hover": { background: BOARD.gold } }}
        >
          Turn on
        </Button>
        <Button
          data-ga-click="push_offer_later"
          onClick={() => {
            saidLater();
            setShow(false);
          }}
          sx={{ minHeight: { xs: 38, sm: 44 }, px: 2, borderRadius: 99, textTransform: "none", fontWeight: 700, fontSize: 15, color: "#fff" }}
        >
          Not now
        </Button>
      </Box>
    </Box>
  );
};

export default PushOffer;
