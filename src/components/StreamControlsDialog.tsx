import React from "react";
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Chip,
} from "@mui/material";
import {
  CloseRounded,
  FormatListNumberedRounded,
  EventRounded,
  HandshakeRounded,
  LiveTvRounded,
  ScoreboardRounded,
  SportsCricketRounded,
  SportsBaseballRounded,
  PersonRounded,
  GroupsRounded,
  CompareArrowsRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import type { OverlayNextMatch, OverlayPlayerPick, OverlaySceneExtra, OverlaySceneKind } from "../utils/streamOverlay";

/**
 * Scorer → stream overlay and TV view: put a card on screen for everyone
 * (match summary, batting / bowling card, partnership, squads, comparison,
 * player, up next) for a while, or go back to
 * the score bar. Automatic cards (match starting, innings break, result)
 * show by themselves; this is for everything else.
 */

const DURATIONS = [
  { value: 10, label: "10s" },
  { value: 20, label: "20s" },
  { value: 30, label: "30s" },
  { value: 3600, label: "Until hidden" },
];

const CARDS: { kind: "summary" | "batting" | "bowling" | "partnership"; label: string; hint: string; icon: React.ReactNode; color: string }[] = [
  { kind: "summary", label: "Match summary", hint: "Both innings, top batters & bowlers", icon: <ScoreboardRounded />, color: "#185a9d" },
  { kind: "batting", label: "Batting card", hint: "Every batter's runs, balls & dismissal", icon: <SportsCricketRounded />, color: "#2e7d32" },
  { kind: "bowling", label: "Bowling card", hint: "Overs, runs, wickets & economy", icon: <SportsBaseballRounded />, color: "#7b3fe4" },
  { kind: "partnership", label: "Partnership", hint: "Current stand & fall of wickets", icon: <HandshakeRounded />, color: "#e07a00" },
];

// Tournament matches only: the tournament's remaining fixtures and playoffs.
const FIXTURES_CARD = {
  kind: "fixtures" as const,
  label: "Upcoming matches",
  hint: "The tournament's next fixtures and playoffs",
  icon: <FormatListNumberedRounded />,
  color: "#00897b",
};

interface Props {
  open: boolean;
  onClose: () => void;
  /** Sends OVERLAY_SCENE_SET for this match. */
  onSend: (scene: { kind: OverlaySceneKind; seconds: number } & OverlaySceneExtra) => void;
  /** Squads for the "Player card" (matches scored with players). */
  squads?: Array<{ team: string; players: string[] }>;
  /** Players on the field now, listed first. */
  onField?: { team: string; name: string }[];
  /** Opens the share sheet (overlay link + setup steps). */
  onGetOverlayLink?: () => void;
  /** Tournament match: offers the "Upcoming matches" card. */
  isTournament?: boolean;
}

const StreamControlsDialog: React.FC<Props> = ({ open, onClose, onSend, onGetOverlayLink, isTournament, squads = [], onField = [] }) => {
  const { t } = useTranslation();
  const [seconds, setSeconds] = React.useState(20);
  const [nextOpen, setNextOpen] = React.useState(false);
  const [next, setNext] = React.useState<OverlayNextMatch>({ team1: "", team2: "", info: "" });
  const [sent, setSent] = React.useState("");
  const [playerOpen, setPlayerOpen] = React.useState(false);
  const [playerTeam, setPlayerTeam] = React.useState(0);
  const [compare, setCompare] = React.useState(["", ""]);
  const teams = squads.map((s) => s.team).filter(Boolean);
  const squadsWithPlayers = squads.filter((s) => s.players.length > 0);

  React.useEffect(() => {
    if (!sent) return undefined;
    const timer = window.setTimeout(() => setSent(""), 2500);
    return () => window.clearTimeout(timer);
  }, [sent]);

  const send = (kind: OverlaySceneKind, label: string, extra?: OverlaySceneExtra) => {
    onSend({ kind, seconds, ...extra });
    setSent(kind === "hide" ? t("Back to the score bar") : t("Showing \"{{card}}\" on screen", { card: t(label) }));
  };

  // Players for the comparison, as "team index:player index".
  const pickOf = (value: string): OverlayPlayerPick | null => {
    const [ti, pi] = value.split(":").map(Number);
    const squad = value ? squadsWithPlayers[ti] : undefined;
    const name = squad?.players[pi];
    return squad && name ? { team: squad.team, name } : null;
  };
  const pickA = pickOf(compare[0]);
  const pickB = pickOf(compare[1]);
  // Striker against the other batter and the bowler (onField: striker first).
  const pairs = onField.length > 1 ? onField.slice(1).map((p) => [onField[0], p]) : [];

  const cardSx = {
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: 1.5,
    px: 1.5,
    py: 1.25,
    borderRadius: 2.5,
    textAlign: "left",
    justifyContent: "flex-start",
    border: "1px solid rgba(12,53,88,0.12)",
    background: "#fff",
    "&:hover": { background: "#f6f9fb" },
  } as const;
  const icon = (node: React.ReactNode, bg: string) => (
    <Box sx={{ width: 40, height: 40, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: bg, flex: "none" }}>
      {node}
    </Box>
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}>
      <DialogTitle sx={{ fontWeight: 900, pr: 6, display: "flex", alignItems: "center", gap: 1 }}>
        <LiveTvRounded sx={{ color: "#e53935" }} />
        {t("Show on stream")}
        <IconButton onClick={onClose} aria-label={t("Close")} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "4px !important", pb: 2.5, bgcolor: "#f3f6f8" }}>
        <Typography sx={{ fontWeight: 600, fontSize: 13, color: "#526274 !important", mb: 1.25 }}>
          {t("Puts a card on your live stream's score overlay and in TV view, for everyone watching. \"Match starting\", \"Innings break\" and \"Result\" cards show by themselves.")}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.25, flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0c3558 !important" }}>{t("Show for")}</Typography>
          <ToggleButtonGroup size="small" exclusive value={seconds} onChange={(_, v: number | null) => v && setSeconds(v)}>
            {DURATIONS.map((d) => (
              <ToggleButton key={d.value} value={d.value} sx={{ textTransform: "none", fontWeight: 800, px: 1.25 }}>
                {t(d.label)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>

        <Box sx={{ display: "grid", gap: 1 }}>
          {(isTournament ? [...CARDS, FIXTURES_CARD] : CARDS).map((c) => (
            <ButtonBase key={c.kind} data-ga-click={`stream_card_${c.kind}`} onClick={() => send(c.kind, c.label)} sx={cardSx}>
              {icon(c.icon, c.color)}
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t(c.label)}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>{t(c.hint)}</Typography>
              </Box>
            </ButtonBase>
          ))}

          {teams.length === 2 && (
            <Box sx={{ ...cardSx, flexDirection: "column", alignItems: "stretch", cursor: "default", "&:hover": undefined }}>
              <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Pick a team")}</Typography>
              {([
                { kind: "batting", label: "Batting card" },
                { kind: "bowling", label: "Bowling card" },
                ...(squadsWithPlayers.length ? [{ kind: "squad", label: "Squad" }] : []),
              ] as { kind: "batting" | "bowling" | "squad"; label: string }[]).map((row) => (
                <Box key={row.kind} role="group" aria-label={t(row.label)} sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                  <Typography sx={{ width: 92, flex: "none", fontWeight: 700, fontSize: 13, color: "#6b7785 !important" }}>{t(row.label)}</Typography>
                  {teams.map((team) => (
                    <Chip
                      key={team}
                      label={team}
                      variant="outlined"
                      onClick={() => send(row.kind, `${team} · ${t(row.label)}`, { team })}
                      data-ga-click={`stream_card_${row.kind}_team`}
                      sx={{ fontWeight: 800, background: "#fff", maxWidth: 150 }}
                    />
                  ))}
                </Box>
              ))}
            </Box>
          )}

          {squadsWithPlayers.length === 2 && (
            <ButtonBase data-ga-click="stream_card_squads" onClick={() => send("squads", "Both squads")} sx={cardSx}>
              {icon(<GroupsRounded />, "#0F2E25")}
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Both squads")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>{t("The two teams side by side")}</Typography>
              </Box>
            </ButtonBase>
          )}

          {squadsWithPlayers.length > 0 && (
            <Box role="group" aria-label={t("Compare players")} sx={{ ...cardSx, flexDirection: "column", alignItems: "stretch", cursor: "default", "&:hover": undefined }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                {icon(<CompareArrowsRounded />, "#c2410c")}
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Compare players")}</Typography>
                  <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>{t("Head to head: today and career")}</Typography>
                </Box>
              </Box>
              {pairs.length > 0 && (
                <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                  {pairs.map(([a, b]) => (
                    <Chip
                      key={`${a.name}-${b.team}-${b.name}`}
                      label={`${a.name} v ${b.name}`}
                      onClick={() => send("compare", `${a.name} v ${b.name}`, { players: [a, b] })}
                      data-ga-click="stream_card_compare_pair"
                      sx={{ fontWeight: 800, background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } }}
                    />
                  ))}
                </Box>
              )}
              <Box sx={{ display: "flex", gap: 1 }}>
                {[0, 1].map((i) => (
                  <TextField
                    key={i}
                    select
                    size="small"
                    fullWidth
                    label={t(i ? "Player 2" : "Player 1")}
                    value={compare[i]}
                    onChange={(e) => setCompare((c) => (i ? [c[0], e.target.value] : [e.target.value, c[1]]))}
                    SelectProps={{ native: true }}
                    InputLabelProps={{ shrink: true }}
                  >
                    <option value="" />
                    {squadsWithPlayers.map((s, ti) => (
                      <optgroup key={s.team} label={s.team}>
                        {s.players.map((name, pi) => (
                          <option key={name} value={`${ti}:${pi}`}>
                            {name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </TextField>
                ))}
              </Box>
              <Button
                data-ga-click="stream_card_compare"
                variant="contained"
                disableElevation
                disabled={!pickA || !pickB || compare[0] === compare[1]}
                onClick={() => pickA && pickB && send("compare", `${pickA.name} v ${pickB.name}`, { players: [pickA, pickB] })}
                sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
              >
                {t("Compare")}
              </Button>
            </Box>
          )}

          <Box sx={{ ...cardSx, flexDirection: "column", alignItems: "stretch", cursor: "default", "&:hover": undefined }}>
            <ButtonBase
              data-ga-click="stream_card_next_open"
              onClick={() => setNextOpen((v) => !v)}
              sx={{ display: "flex", alignItems: "center", gap: 1.5, justifyContent: "flex-start", textAlign: "left", borderRadius: 2 }}
            >
              {icon(<EventRounded />, "#00897b")}
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Up next")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("Announce the next match")}
                </Typography>
              </Box>
            </ButtonBase>
            {nextOpen && (
              <Box sx={{ display: "grid", gap: 1, mt: 1.25 }}>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                  <TextField size="small" label={t("Team 1")} value={next.team1} inputProps={{ maxLength: 60 }} onChange={(e) => setNext((n) => ({ ...n, team1: e.target.value }))} fullWidth />
                  <Typography sx={{ fontWeight: 800, color: "#6b7785 !important" }}>{t("vs")}</Typography>
                  <TextField size="small" label={t("Team 2")} value={next.team2} inputProps={{ maxLength: 60 }} onChange={(e) => setNext((n) => ({ ...n, team2: e.target.value }))} fullWidth />
                </Box>
                <TextField
                  size="small"
                  label={t("Time or note (optional)")}
                  placeholder={t("e.g. Starts 4:30 PM · Semi-final")}
                  value={next.info}
                  inputProps={{ maxLength: 80 }}
                  onChange={(e) => setNext((n) => ({ ...n, info: e.target.value }))}
                />
                <Button
                  data-ga-click="stream_card_next"
                  variant="contained"
                  disableElevation
                  disabled={!next.team1.trim() || !next.team2.trim()}
                  onClick={() => send("next", "Up next", { next })}
                  sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
                >
                  {t("Show \"Up next\"")}
                </Button>
              </Box>
            )}
          </Box>

          {squadsWithPlayers.length > 0 && (
            <Box sx={{ ...cardSx, flexDirection: "column", alignItems: "stretch", cursor: "default", "&:hover": undefined }}>
              <ButtonBase
                data-ga-click="stream_card_player_open"
                onClick={() => setPlayerOpen((v) => !v)}
                sx={{ display: "flex", alignItems: "center", gap: 1.5, justifyContent: "flex-start", textAlign: "left", borderRadius: 2 }}
              >
                {icon(<PersonRounded />, "#b8862b")}
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Player card")}</Typography>
                  <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                    {t("Photo, today's figures and career stats of any player")}
                  </Typography>
                </Box>
              </ButtonBase>
              {playerOpen && (
                <Box sx={{ mt: 1.25 }}>
                  {onField.length > 0 && (
                    <>
                      <Typography sx={{ fontWeight: 800, fontSize: 12, color: "#6b7785 !important", textTransform: "uppercase", letterSpacing: 0.4, mb: 0.75 }}>
                        {t("On the field")}
                      </Typography>
                      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mb: 1.25 }}>
                        {onField.map((p) => (
                          <Chip
                            key={`${p.team}-${p.name}`}
                            label={p.name}
                            onClick={() => send("player", p.name, { player: p })}
                            data-ga-click="stream_card_player"
                            sx={{ fontWeight: 800, background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } }}
                          />
                        ))}
                      </Box>
                    </>
                  )}
                  <Box sx={{ display: "flex", gap: 0.75, mb: 0.75 }}>
                    {squadsWithPlayers.map((s, i) => (
                      <Chip
                        key={s.team}
                        size="small"
                        label={s.team}
                        variant={playerTeam === i ? "filled" : "outlined"}
                        onClick={() => setPlayerTeam(i)}
                        sx={{ fontWeight: 800, maxWidth: "50%" }}
                      />
                    ))}
                  </Box>
                  <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                    {(squadsWithPlayers[playerTeam] ?? squadsWithPlayers[0]).players.map((name) => {
                      const team = (squadsWithPlayers[playerTeam] ?? squadsWithPlayers[0]).team;
                      return (
                        <Chip
                          key={`${team}-${name}`}
                          label={name}
                          variant="outlined"
                          onClick={() => send("player", name, { player: { name, team } })}
                          data-ga-click="stream_card_player"
                          sx={{ fontWeight: 700, background: "#fff" }}
                        />
                      );
                    })}
                  </Box>
                </Box>
              )}
            </Box>
          )}

          <Button
            data-ga-click="stream_card_hide"
            variant="outlined"
            onClick={() => send("hide", "")}
            sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none", py: 1, mt: 0.5, background: "#fff" }}
          >
            {t("Back to score bar")}
          </Button>
        </Box>

        <Typography role="status" sx={{ minHeight: 20, mt: 1.25, textAlign: "center", fontWeight: 800, fontSize: 13, color: "#2e7d32 !important" }}>
          {sent}
        </Typography>
        {onGetOverlayLink && (
          <Typography sx={{ textAlign: "center", fontSize: 12.5, fontWeight: 600, color: "#6b7785 !important" }}>
            {t("Not streaming yet?")}{" "}
            <Box
              component="button"
              type="button"
              onClick={onGetOverlayLink}
              sx={{ border: 0, background: "none", p: 0, font: "inherit", fontWeight: 800, color: "#185a9d", cursor: "pointer", textDecoration: "underline" }}
            >
              {t("Get the overlay link")}
            </Box>
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default StreamControlsDialog;
