import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { NotificationsActiveRounded } from "@mui/icons-material";
import AuthService from "../../services/AuthService";
import { BOARD } from "../../utils/brand";
import { enablePush, pushState } from "../../utils/push";

const LATER_KEY = "csc-push-offer-later";
const DAY = 24 * 60 * 60_000;
/** After "Not now": once more a month later, then never again. */
const mayOffer = (): boolean => {
  try {
    const { times = 0, at = 0 } = JSON.parse(localStorage.getItem(LATER_KEY) ?? "{}") ?? {};
    return times === 0 || (times === 1 && Date.now() - at > 30 * DAY);
  } catch {
    return true;
  }
};
const saidLater = () => {
  try {
    const { times = 0 } = JSON.parse(localStorage.getItem(LATER_KEY) ?? "{}") ?? {};
    localStorage.setItem(LATER_KEY, JSON.stringify({ times: times + 1, at: Date.now() }));
  } catch {
    // It may be offered again then.
  }
};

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
    return () => {
      gone = true;
      stop();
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
          <Typography id="push-offer-title" component="h2" sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.3, color: "#fff" }}>Get your figures on your phone</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 14.5, lineHeight: 1.5, color: "rgba(255,255,255,0.88)" }}>
            Your runs and wickets after a match, a reminder the evening before your tournament, and matches you left unfinished. Never at night, at most two reminders a day.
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
          sx={{ minHeight: 44, px: 2.5, borderRadius: 99, textTransform: "none", fontWeight: 800, fontSize: 15, color: "#2A1F05", background: `linear-gradient(180deg, #F8E3A6 0%, ${BOARD.gold} 100%)`, "&:hover": { background: BOARD.gold } }}
        >
          Turn on
        </Button>
        <Button
          data-ga-click="push_offer_later"
          onClick={() => {
            saidLater();
            setShow(false);
          }}
          sx={{ minHeight: 44, px: 2, borderRadius: 99, textTransform: "none", fontWeight: 700, fontSize: 15, color: "#fff" }}
        >
          Not now
        </Button>
      </Box>
    </Box>
  );
};

export default PushOffer;
