import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Dialog, DialogContent, IconButton, Typography } from "@mui/material";
import { CloseRounded, IosShareRounded, SportsCricketRounded, TableChartRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import AuthService from "../../services/AuthService";
import { askForRatingAfter } from "../../utils/askForRating";
import { BOARD } from "../../utils/brand";
import { formatInningsOvers, getCompletedMatchById, type CompletedMatchRecord } from "../../utils/completedMatches";
import { APP_URL } from "../../utils/constant";
import { keepLink } from "../../utils/keepMatches";
import { matchStoryCard } from "../../utils/shareCards";
import ShareSheet from "../share/ShareSheet";
import { boardButtonSx, ghostButtonSx, goldButtonSx } from "../ui/Pavilion";

/**
 * After "Finish Game" (friendly matches): the result, and what people want
 * next. Without an account the match has no page others can open, so what is
 * shared is the picture of the result.
 */
const MatchOverDialog: React.FC<{ match: CompletedMatchRecord; onClose: () => void }> = ({ match, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [sharing, setSharing] = React.useState(false);
  // Not kept when the phone's space is full: then there is nothing to open.
  const [stored] = React.useState(() => Boolean(getCompletedMatchById(match.id)));
  const [signedIn] = React.useState(() => AuthService.isLoggedIn());
  const done = () => {
    askForRatingAfter(match.snapshot);
    onClose();
  };
  const scoreOf = (inn: CompletedMatchRecord["innings"][number]) => `${inn.runs}/${inn.wickets}`;
  const innings = match.innings.filter((inn) => !inn.phase);
  const lines = match.teams.map((name) => ({ name, innings: innings.filter((inn) => inn.battingTeam === name) }));

  if (sharing) {
    return (
      <ShareSheet
        open
        onClose={() => setSharing(false)}
        title={t("Share result")}
        url={APP_URL}
        text={`${match.teams[0]} vs ${match.teams[1]}: ${match.resultText}`}
        fileName="match-result.png"
        makeImage={() =>
          matchStoryCard({
            heading: `${match.teams[0]} vs ${match.teams[1]}`,
            live: false,
            teams: lines.map((line) => ({
              name: line.name,
              score: line.innings.map(scoreOf).join(" & ") || undefined,
              overs: line.innings.length === 1 && match.snapshot.matchLengthMode !== "balls" ? line.innings[0].overs : undefined,
            })),
            status: match.resultText,
            url: APP_URL,
            cta: "Score your own matches, free",
          })
        }
      />
    );
  }

  return (
    <Dialog open onClose={done} fullWidth maxWidth="xs" aria-labelledby="match-over-title" PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}>
      <Box sx={{ position: "relative", px: 5.5, pt: 3, pb: 2.25, textAlign: "center", background: `radial-gradient(120% 140% at 50% 0%, #1d4a3c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`, borderBottom: `3px solid ${BOARD.gold}` }}>
        <IconButton aria-label={t("Close")} onClick={done} sx={{ position: "absolute", top: 8, right: 8, color: "#fff" }}>
          <CloseRounded />
        </IconButton>
        <Typography id="match-over-title" component="h2" sx={{ color: "#fff !important", fontWeight: 900, fontSize: 21, lineHeight: 1.25, overflowWrap: "anywhere" }}>
          {match.resultText}
        </Typography>
      </Box>
      <DialogContent sx={{ px: 2.5, pt: 2, pb: 2.5 }}>
        {lines.map((line) => (
          <Box key={line.name} sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2, py: 0.75 }}>
            <Typography sx={{ minWidth: 0, color: "#1d2b26", fontWeight: 800, fontSize: 16, overflowWrap: "anywhere" }}>{line.name}</Typography>
            <Box sx={{ flex: "none", textAlign: "right" }}>
              {line.innings.map((inn, i) => (
                <Typography key={i} sx={{ color: "#1d2b26", fontWeight: 900, fontSize: 17 }}>
                  {scoreOf(inn)}{" "}
                  <Box component="span" sx={{ fontWeight: 600, fontSize: 14, color: "#4a5a54" }}>({formatInningsOvers(inn.balls, match.snapshot.matchLengthMode)})</Box>
                </Typography>
              ))}
            </Box>
          </Box>
        ))}
        <Box sx={{ mt: 1.5, display: "grid", gap: 1 }}>
          <Button data-ga-click="match_over_share" startIcon={<IosShareRounded />} onClick={() => setSharing(true)} sx={{ ...goldButtonSx, minHeight: 48 }}>
            {t("Share result")}
          </Button>
          {stored && (
            <Button
              data-ga-click="match_over_scorecard"
              startIcon={<TableChartRounded />}
              onClick={() => {
                done();
                navigate(`/match-history/${match.id}`);
              }}
              sx={boardButtonSx}
            >
              {t("See full scorecard")}
            </Button>
          )}
          <Button data-ga-click="match_over_new" startIcon={<SportsCricketRounded />} onClick={done} sx={ghostButtonSx}>
            {t("New match")}
          </Button>
        </Box>
        {!signedIn && stored && (
          <Box sx={{ mt: 2, p: 1.5, borderRadius: 3, textAlign: "center", background: "#fff8e1", border: `1px solid ${BOARD.gold}` }}>
            <Typography sx={{ color: "#1d2b26", fontWeight: 600, fontSize: 14.5, lineHeight: 1.45 }}>{t("This match is only on this phone.")}</Typography>
            <Button
              data-ga-click="match_over_keep"
              onClick={() => {
                onClose();
                navigate("/signup", { state: { next_redirect: keepLink(match.id) } });
              }}
              sx={{ mt: 0.5, minHeight: 40, textTransform: "none", fontWeight: 900, fontSize: 15, color: BOARD.green, textDecoration: "underline" }}
            >
              {t("Sign in to keep it")}
            </Button>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default MatchOverDialog;
