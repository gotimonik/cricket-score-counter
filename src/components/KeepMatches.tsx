import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import AppSpinner from "./AppSpinner";
import AuthService from "../services/AuthService";
import { BOARD } from "../utils/brand";
import { keepMatches, phoneOnlyMatches } from "../utils/keepMatches";
import { boardButtonSx } from "./ui/Pavilion";

/**
 * Match history: matches that are only on this phone. Signed out: a way to
 * keep them. Signed in: one button puts them into the account. Someone who
 * tapped "Sign in to keep it" after a match (?keep=<id>) needs no second tap.
 */
const KeepMatches: React.FC<{ signedIn: boolean; onKept: () => void }> = ({ signedIn, onKept }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [matches, setMatches] = React.useState(phoneOnlyMatches);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const asked = React.useRef(false);

  const keep = async (which: typeof matches) => {
    setBusy(true);
    setFailed(false);
    const left = await keepMatches(which);
    setBusy(false);
    setFailed(left > 0);
    setMatches(phoneOnlyMatches());
    if (left < which.length) onKept();
  };

  React.useEffect(() => {
    if (!signedIn || asked.current) return;
    asked.current = true;
    const id = new URLSearchParams(search).get("keep");
    const one = matches.filter((m) => m.id === id);
    if (one.length) void keep(one);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  if (!matches.length) return null;
  const text = !signedIn
    ? t("Your matches are only on this phone. Sign in and you won't lose them.")
    : matches.length === 1
      ? t("1 match is only on this phone.")
      : t("{{n}} matches are only on this phone.", { n: matches.length });
  return (
    <Box role="status" sx={{ mb: 2, p: 2, borderRadius: 3, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, background: "#fff8e1", border: `1px solid ${BOARD.gold}` }}>
      <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
        <Typography sx={{ color: "#1d2b26", fontWeight: 700, fontSize: 15, lineHeight: 1.45 }}>{text}</Typography>
        {failed && <Typography sx={{ mt: 0.5, color: "#b42318", fontWeight: 700, fontSize: 14 }}>{t("That didn't work. Check the internet and try again.")}</Typography>}
      </Box>
      <Button
        disabled={busy}
        data-ga-click={signedIn ? "keep_matches_add" : "keep_matches_sign_in"}
        startIcon={busy ? <AppSpinner size={18} color="inherit" /> : undefined}
        onClick={() => (AuthService.isLoggedIn() ? void keep(matches) : navigate("/login", { state: { next_redirect: "/match-history" } }))}
        sx={boardButtonSx}
      >
        {signedIn ? t("Add to my account") : t("Login")}
      </Button>
    </Box>
  );
};

export default KeepMatches;
