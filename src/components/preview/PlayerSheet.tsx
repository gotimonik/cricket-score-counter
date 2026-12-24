import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Dialog, DialogContent, IconButton, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CloseRounded, OpenInNewRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import PlayerAvatar from "../player/PlayerAvatar";
import { PlayerStatsService, type PlayerCareerResponse, type PlayerPreview } from "../../services/PlayerStatsService";
import { battingLines, bowlingLines, fieldingText, formatOvers, getPlayerPerformance, type SnapshotLike } from "../../utils/matchStats";
import { BOARD } from "../../utils/brand";
import { LIVE_BOARD } from "../../utils/brand";

export interface PlayerSheetTarget {
  name: string;
  team: string;
}

interface Props {
  target: PlayerSheetTarget | null;
  onClose: () => void;
  /** The match being shown, for today's figures. */
  snapshot: SnapshotLike;
  ballsPerOver: number;
  /** Linked profile (id, photo, styles) when there is one. */
  preview?: PlayerPreview;
  /** Scorer: don't offer to leave the match for the profile page. */
  hideProfileLink?: boolean;
}

const n = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "–" : v.toFixed(d));

const Tile: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <Box sx={{ p: 1, borderRadius: 2, background: "#f3f6f8", textAlign: "center", minWidth: 0 }}>
    <Typography sx={{ fontWeight: 900, fontSize: 17, color: LIVE_BOARD.green, lineHeight: 1.2 }}>{value}</Typography>
    <Typography sx={{ fontWeight: 800, fontSize: 10.5, color: "#5b6976", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</Typography>
  </Box>
);

const SubTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography sx={{ fontWeight: 900, color: "#526274", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, mt: 2, mb: 0.75 }}>
    {children}
  </Typography>
);

/**
 * Tap a player's name: photo, today's figures, career record and recent
 * innings and spells, with a link to the full profile (record history).
 */
const PlayerSheet: React.FC<Props> = ({ target, onClose, snapshot, ballsPerOver, preview, hideProfileLink = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [career, setCareer] = React.useState<PlayerCareerResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const playerId = preview?.playerId;

  React.useEffect(() => {
    setCareer(null);
    if (!target || !playerId) return;
    let cancelled = false;
    setLoading(true);
    PlayerStatsService.getCareer(playerId)
      .then((res) => !cancelled && setCareer(res))
      .catch(() => {
        // Hidden profile or offline: today's figures still show.
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [target, playerId]);

  const today = React.useMemo(
    () => (target ? getPlayerPerformance(snapshot, target.team, target.name) : null),
    [target, snapshot],
  );

  if (!target) return null;
  const s = career?.overall;
  const recent = career?.recentMatches ?? [];
  // Newest first; a Test match gives two of each.
  const each = recent.flatMap((m) => (m.batting2 || m.bowling2 ? [{ ...m, batting: m.batting2, bowling: m.bowling2 }, m] : [m]));
  const innings = each.filter((m) => m.batting && (m.batting.balls > 0 || m.batting.out)).slice(0, 5);
  const spells = each.filter((m) => m.bowling && m.bowling.balls > 0).slice(0, 5);
  const styles = [preview?.battingStyle, preview?.bowlingStyle].filter(Boolean).join(" · ");
  const bat = today?.batting;
  const bowl = today?.bowling;
  const fielding = today?.fielding;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" fullScreen={fullScreen} PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 4, overflow: "hidden" } }}>
      <Box sx={{ position: "relative", px: 2, pt: 2.5, pb: 2, color: "#fff", background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 60%, ${LIVE_BOARD.greenDeep} 100%)`, textAlign: "center" }}>
        <IconButton aria-label={t("Close")} onClick={onClose} sx={{ position: "absolute", right: 8, top: 8, color: "rgba(255,255,255,0.8)" }}>
          <CloseRounded />
        </IconButton>
        <Box sx={{ display: "flex", justifyContent: "center", mb: 1 }}>
          <Box sx={{ p: "3px", borderRadius: "50%", background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)` }}>
            <PlayerAvatar name={target.name} avatarUrl={preview?.avatarUrl ?? career?.player.avatarUrl} size={96} />
          </Box>
        </Box>
        <Typography sx={{ fontWeight: 900, fontSize: 21, lineHeight: 1.2 }}>{career?.player.name || target.name}</Typography>
        <Typography sx={{ fontWeight: 700, fontSize: 13, color: BOARD.goldLight }}>
          {[target.team, styles].filter(Boolean).join(" · ")}
        </Typography>
      </Box>

      <DialogContent sx={{ px: 2, pt: 1, pb: 2.5 }}>
        <SubTitle>{t("This match")}</SubTitle>
        {bat || bowl || fieldingText(fielding) ? (
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75 }}>
            {bat && <Tile label={t("Batting")} value={battingLines(today!).map((b) => `${b.runs}${b.out ? "" : "*"} (${b.balls})`).join(" & ")} />}
            {bat && <Tile label={t("4s / 6s")} value={battingLines(today!).map((b) => `${b.fours} / ${b.sixes}`).join(" & ")} />}
            {bowl && <Tile label={t("Bowling")} value={bowlingLines(today!).map((b) => `${b.wickets}/${b.runs}`).join(" & ")} />}
            {bowl && <Tile label={t("Overs")} value={bowlingLines(today!).map((b) => formatOvers(b.balls, ballsPerOver)).join(" & ")} />}
            {fieldingText(fielding) && (
              <Tile label={t("Fielding")} value={fieldingText(fielding)} />
            )}
          </Box>
        ) : (
          <Typography sx={{ color: "#5b6976", fontWeight: 600, fontSize: 14 }}>{t("Hasn't batted or bowled yet.")}</Typography>
        )}

        {!playerId ? (
          <Typography sx={{ mt: 2, color: "#5b6976", fontWeight: 600, fontSize: 13.5 }}>
            {t("No linked player profile, so there's no career record yet. Add players from My Teams or a tournament squad to link them.")}
          </Typography>
        ) : loading && !career ? (
          <Typography sx={{ mt: 2, color: "#5b6976", fontWeight: 600, fontSize: 13.5 }}>{t("Loading career…")}</Typography>
        ) : s ? (
          <>
            <SubTitle>{t("Career")}</SubTitle>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.75 }}>
              <Tile label={t("Matches")} value={s.matches} />
              <Tile label={t("Runs")} value={s.batting.runs} />
              <Tile label={t("Avg")} value={n(s.batting.average)} />
              <Tile label={t("SR")} value={n(s.batting.strikeRate)} />
              <Tile label={t("HS")} value={`${s.batting.highest}${s.batting.highestNotOut ? "*" : ""}`} />
              <Tile label={t("Wkts")} value={s.bowling.wickets} />
              <Tile label={t("Econ")} value={n(s.bowling.economy, 2)} />
              <Tile label={t("Best")} value={s.bowling.wickets ? `${s.bowling.bestWickets}/${s.bowling.bestRuns}` : "–"} />
            </Box>
            {innings.length > 0 && (
              <>
                <SubTitle>{t("Last {{n}} innings", { n: innings.length })}</SubTitle>
                {innings.map((m) => (
                  <Box key={`bat-${m.matchId}`} sx={{ display: "flex", justifyContent: "space-between", gap: 1, py: 0.6, borderBottom: "1px solid #edf1f4" }}>
                    <Typography sx={{ fontSize: 13.5, color: "#40505e", fontWeight: 600, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                      {t("vs {{team}}", { team: m.opponent })}
                    </Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 900, color: LIVE_BOARD.green, flex: "none" }}>
                      {m.batting!.runs}
                      {m.batting!.out ? "" : "*"} <Box component="span" sx={{ fontWeight: 600, color: "#7a8794" }}>({m.batting!.balls})</Box>
                    </Typography>
                  </Box>
                ))}
              </>
            )}
            {spells.length > 0 && (
              <>
                <SubTitle>{t("Last {{n}} spells", { n: spells.length })}</SubTitle>
                {spells.map((m) => (
                  <Box key={`bowl-${m.matchId}`} sx={{ display: "flex", justifyContent: "space-between", gap: 1, py: 0.6, borderBottom: "1px solid #edf1f4" }}>
                    <Typography sx={{ fontSize: 13.5, color: "#40505e", fontWeight: 600, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                      {t("vs {{team}}", { team: m.opponent })}
                    </Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 900, color: LIVE_BOARD.green, flex: "none" }}>
                      {m.bowling!.wickets}/{m.bowling!.runs}{" "}
                      <Box component="span" sx={{ fontWeight: 600, color: "#7a8794" }}>({formatOvers(m.bowling!.balls)} ov)</Box>
                    </Typography>
                  </Box>
                ))}
              </>
            )}
          </>
        ) : (
          <Typography sx={{ mt: 2, color: "#5b6976", fontWeight: 600, fontSize: 13.5 }}>{t("This profile's record is private.")}</Typography>
        )}

        {playerId && !hideProfileLink && (
          <Button
            fullWidth
            variant="contained"
            endIcon={<OpenInNewRounded />}
            onClick={() => navigate(`/players/${playerId}`)}
            data-ga-click="player_sheet_full_profile"
            sx={{ mt: 2.5, fontWeight: 900, textTransform: "none", borderRadius: 99, color: "#fff", background: BOARD.green, "&:hover": { background: BOARD.greenDeep } }}
          >
            {t("Full profile & record history")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PlayerSheet;
