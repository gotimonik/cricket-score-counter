import React from "react";
import { Box, IconButton, Typography } from "@mui/material";
import { CloseRounded, SportsBaseballRounded, SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import type { PlayerPreview } from "../../services/PlayerStatsService";
import type { BallEvent } from "../../types/cricket";
import { bowlerRunsOf, isLegalBall } from "../../utils/matchStats";
import { LIVE_BOARD, goldGlow } from "../../utils/brand";

const SHOW_MS = 12000;
const n1 = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toFixed(1));
const titleCase = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

type Card = { kind: "batter" | "bowler"; name: string; preview: PlayerPreview; today?: string; id: number };

interface Props {
  battingTeam: string;
  bowlingTeam: string;
  striker?: string;
  nonStriker?: string;
  bowler?: string;
  /** This innings' balls (to tell a new batter from one already in). */
  inningsEvents: BallEvent[];
  lookup: (team: string, name: string) => PlayerPreview | undefined;
  /** Scorer screen: one short stats line, smaller card. */
  compact?: boolean;
}

const spellToday = (events: BallEvent[], bowler: string) => {
  let balls = 0;
  let runs = 0;
  let wickets = 0;
  events.forEach((e) => {
    if (e.bowler !== bowler) return;
    if (isLegalBall(e)) balls += 1;
    runs += bowlerRunsOf(e);
    if (e.type === "wicket" && e.wicketType !== "run-out" && e.extra_type !== "no-ball-extra") wickets += 1;
  });
  return balls > 0 ? `${Math.floor(balls / 6)}${balls % 6 ? `.${balls % 6}` : ""} ov, ${wickets}/${runs}` : undefined;
};

/**
 * "New batter" / "New bowler" card from the player's career: shown for a few
 * seconds when someone walks in or comes on to bowl (linked profiles only).
 */
const NewPlayerPreview: React.FC<Props> = ({ battingTeam, bowlingTeam, striker, nonStriker, bowler, inningsEvents, lookup, compact = false }) => {
  const { t } = useTranslation();
  const [card, setCard] = React.useState<Card | null>(null);
  const prev = React.useRef<{ batters: Set<string>; bowler: string; team: string } | null>(null);
  const seq = React.useRef(0);

  React.useEffect(() => {
    const batterList = [striker, nonStriker].filter((x): x is string => Boolean(x));
    const batters = new Set(batterList);
    const last = prev.current;
    // A bowler cleared for a moment (end of over, "select next bowler")
    // isn't a change: keep the last one we saw.
    prev.current = { batters, bowler: bowler || last?.bowler || "", team: battingTeam };
    // First render or a new innings: remember who's in, show nothing.
    if (!last || last.team !== battingTeam) return;

    const faced = new Set(inningsEvents.flatMap((e) => [e.striker, e.nonStriker]).filter(Boolean) as string[]);
    const newBatter = batterList.find((b) => !last.batters.has(b) && !faced.has(b));
    if (newBatter) {
      const preview = lookup(battingTeam, newBatter);
      if (preview?.batting || preview?.matches) {
        seq.current += 1;
        setCard({ kind: "batter", name: newBatter, preview, id: seq.current });
        return;
      }
    }
    // A new bowler: not the one who bowled the latest ball (e.g. the same
    // bowler re-selected after the over ends).
    const latestBowler = inningsEvents.length ? inningsEvents[inningsEvents.length - 1].bowler : undefined;
    if (bowler && bowler !== last.bowler && bowler !== latestBowler) {
      const preview = lookup(bowlingTeam, bowler);
      if (preview?.bowling || preview?.matches) {
        seq.current += 1;
        setCard({ kind: "bowler", name: bowler, preview, today: spellToday(inningsEvents, bowler), id: seq.current });
      }
    }
    // Only react to who is in; the events are read, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [striker, nonStriker, bowler, battingTeam]);

  React.useEffect(() => {
    if (!card) return;
    const id = card.id;
    const timer = window.setTimeout(() => setCard((c) => (c?.id === id ? null : c)), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [card]);

  if (!card) return null;
  const p = card.preview;
  const lines: string[] = [];
  if (card.kind === "batter") {
    const b = p.batting;
    if (b) {
      lines.push(`${b.innings} inns · ${b.runs} runs · avg ${n1(b.average)} · SR ${n1(b.strikeRate)} · HS ${b.highest}`);
      lines.push(
        [
          b.last ? `Last: ${b.last}` : "",
          b.usualDismissal ? `Usually out ${titleCase(b.usualDismissal.type).toLowerCase()} (${b.usualDismissal.pct}%)` : "",
          b.favouriteZone ? `Scores most to ${b.favouriteZone.zone.toLowerCase()} (${b.favouriteZone.pct}%)` : "",
        ]
          .filter(Boolean)
          .join(" · "),
      );
    } else lines.push(t("First innings with a profile on Cricket Score Counter."));
  } else {
    const w = p.bowling;
    if (w) {
      lines.push(`${w.innings} inns · ${w.wickets} wkts · econ ${w.economy === null ? "–" : w.economy.toFixed(2)} · best ${w.best}`);
      lines.push([w.last ? `Last: ${w.last}` : "", card.today ? `Today: ${card.today}` : ""].filter(Boolean).join(" · "));
    } else lines.push(t("First spell with a profile on Cricket Score Counter."));
  }
  const style = card.kind === "batter" ? p.battingStyle : p.bowlingStyle;
  // Compact: just the headline figures on one line.
  const shown = compact
    ? [
        card.kind === "batter" && p.batting
          ? `Avg ${n1(p.batting.average)} · SR ${n1(p.batting.strikeRate)}${p.batting.last ? ` · Last ${p.batting.last}` : ""}`
          : card.kind === "bowler" && p.bowling
            ? `${p.bowling.wickets} wkts · Econ ${p.bowling.economy === null ? "–" : p.bowling.economy.toFixed(2)}${card.today ? ` · Today ${card.today}` : ""}`
            : lines[0],
      ]
    : lines;

  return (
    <Box
      role="status"
      sx={{
        width: "100%",
        mt: compact ? 0 : 1,
        mb: 0,
        display: "flex",
        gap: compact ? 1 : 1.25,
        alignItems: compact ? "center" : "flex-start",
        p: compact ? 0.9 : 1.25,
        borderRadius: 2.5,
        color: "#fff",
        background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 65%, ${LIVE_BOARD.greenDeep} 100%)`,
        border: `1px solid ${goldGlow(55)}`,
        boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
        animation: "previewIn 260ms ease-out",
        "@keyframes previewIn": { from: { opacity: 0, transform: "translateY(-6px)" }, to: { opacity: 1, transform: "none" } },
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }}
    >
      <Box sx={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", flex: "none", background: `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`, color: LIVE_BOARD.onGold }}>
        {card.kind === "batter" ? <SportsCricketRounded fontSize="small" /> : <SportsBaseballRounded fontSize="small" />}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ color: LIVE_BOARD.goldLight, fontWeight: 900, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.6 }}>
          {card.kind === "batter" ? t("New batter") : t("New bowler")}
          {style ? ` · ${style}` : ""}
        </Typography>
        <Typography sx={{ fontWeight: 900, fontSize: 16, lineHeight: 1.25 }}>{card.name}</Typography>
        {shown.filter(Boolean).map((l) => (
          <Typography key={l} sx={{ fontWeight: 600, fontSize: 12.5, opacity: 0.9, lineHeight: 1.4 }}>
            {l}
          </Typography>
        ))}
      </Box>
      <IconButton size="small" aria-label={t("Close")} onClick={() => setCard(null)} sx={{ color: "rgba(255,255,255,0.75)", mt: -0.5, mr: -0.5 }}>
        <CloseRounded fontSize="small" />
      </IconButton>
    </Box>
  );
};

export default NewPlayerPreview;
