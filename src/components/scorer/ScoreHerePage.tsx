import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { PhonelinkRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import AuthService from "../../services/AuthService";
import ScorerService, { type MovePreview } from "../../services/ScorerService";
import { normalizeGameId } from "../../utils/gameId";
import { putHandoff } from "../../utils/scorerDevice";
import { goldButtonSx } from "../ui/Pavilion";
import LinkPage from "./LinkPage";

/** /score-here/:code?k=… : this phone takes over scoring a live match. */
const ScoreHerePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { gameId: raw = "" } = useParams();
  const code = normalizeGameId(raw);
  const token = new URLSearchParams(location.search).get("k") ?? "";
  const [match, setMatch] = React.useState<MovePreview | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    ScorerService.previewMove(code, token)
      .then((m) => !cancelled && setMatch(m))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [code, token]);

  const start = async () => {
    if (match?.needsLogin && !AuthService.isLoggedIn()) {
      navigate("/login", { state: { next_redirect: `${location.pathname}${location.search}` } });
      return;
    }
    setBusy(true);
    setError("");
    try {
      putHandoff(code, await ScorerService.claim(code, token));
      navigate(`/create-game?handoff=${encodeURIComponent(code)}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Something went wrong."));
      setBusy(false);
    }
  };

  return (
    <LinkPage title={t("Score this match on this phone")} icon={<PhonelinkRounded />} loading={!match && !error} error={error}>
      {match && (
        <>
          <Box sx={{ my: 2, p: 1.5, borderRadius: 3, background: "#f3f7f5" }}>
            <Typography sx={{ fontWeight: 800, color: "#0F2E25", overflowWrap: "anywhere" }}>{match.teams.join(" v ")}</Typography>
            <Typography sx={{ mt: 0.5, color: "#40505e", overflowWrap: "anywhere" }}>
              {match.batting} <b>{match.score}/{match.wickets}</b> ({match.overs} {t("ov")})
            </Typography>
          </Box>
          <Typography sx={{ mb: 2, fontSize: 14.5, color: "#40505e" }}>
            {t("You carry on from the latest ball. The other phone stops scoring.")}
          </Typography>
          <Button data-ga-click="score_here" fullWidth variant="contained" disabled={busy} onClick={start} sx={goldButtonSx}>
            {match.needsLogin && !AuthService.isLoggedIn() ? t("Sign in to score") : t("Start scoring here")}
          </Button>
        </>
      )}
    </LinkPage>
  );
};

export default ScoreHerePage;
