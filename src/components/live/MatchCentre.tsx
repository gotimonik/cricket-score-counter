import { DEFAULT_ALL_OUT } from "../../utils/teamSize";
import CommentaryLangToggle from "./CommentaryLangToggle";
import useCommentaryLang from "../../hooks/useCommentaryLang";
import { wordsOf, type CommentaryLang } from "../../utils/commentaryWords";
import React from "react";
import { Box, Button, Chip, Tab, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  buildCommentary,
  buildInningsSeries,
  buildWinSeries,
  hasShotData,
  type CommentaryItem,
  type CommentaryTag,
  type InningsSeries,
  type WinPoint,
} from "../../utils/matchCentre";
import type { OversMap, SnapshotLike } from "../../utils/matchStats";
import { rankMatchMvp } from "../../utils/mvpPoints";
import MvpPanel from "./MvpPanel";
import InningsWagonWheel from "../wagon/InningsWagonWheel";
import { statCardBackground } from "../../utils/cardSurface";
import { getBallsPerOver, type SuperOverPhase } from "../../types/cricket";
import { superOverLabel } from "../../utils/superOverView";
import SlideTabs from "../ui/SlideTabs";
import { LIVE_BOARD } from "../../utils/brand";

const TEAM_COLORS = ["#c79a2a", "#1f7a5c"] as const;
const WICKET_COLOR = "#d6334a";
/** Overs of commentary shown at first; "Show over N" adds one more each tap. */
const OVERS_SHOWN = 3;

export type MatchCentreTab = "commentary" | "graphs" | "mvp" | "wagon";

interface MatchCentreProps {
  teams: string[];
  recentEventsByTeams: Record<string, OversMap | undefined> | undefined;
  /** Runs to win once the chase has started, else 0. */
  targetScore?: number;
  /** Legal balls per innings (0 when the length isn't fixed). */
  totalBalls: number;
  /** Rain: the first innings' own length, when the chase is shorter. */
  firstInningsBalls?: number;
  ballsPerOver: number;
  playerRosterByTeam?: Record<string, string[] | undefined>;
  /** Without player names: the wickets that end each team's innings. */
  allOutAt?: Record<string, number>;
  /** Match decided: the win bar shows the result instead of a live chance. */
  winningTeam?: string;
  /** Open on this tab. */
  defaultTab?: MatchCentreTab;
  /**
   * Show just one section, without the inner tabs (the page has its own).
   * "winbar" shows only the win-probability bar (nothing when there's no chase).
   */
  view?: MatchCentreTab | "winbar";
  /** Super overs after a tie: their innings join the commentary. */
  superOvers?: SuperOverPhase[];
  /** Test matches: all four innings, for the MVP points (the rest shows two of them). */
  wholeMatch?: SnapshotLike;
}

interface CommentaryInnings {
  key: string;
  label: string;
  team: string;
  /** The fielding side, for the wagon wheel's batting lines. */
  opponent: string;
  overs: OversMap | undefined;
  inningsBalls: number;
  ballsPerOver: number;
  target: number;
}

const sumRuns = (overs: OversMap | undefined) => {
  const s = buildInningsSeries("", overs);
  return s.points.length ? s.points[s.points.length - 1].total : 0;
};

const hasEvents = (overs: OversMap | undefined) =>
  Object.values(overs ?? {}).some(
    (list) => Array.isArray(list) && list.length > 0,
  );

// ---------------------------------------------------------------- charts

const W = 340;
const H = 190;
const PAD = { top: 12, right: 10, bottom: 26, left: 32 };
const innerW = W - PAD.left - PAD.right;
const innerH = H - PAD.top - PAD.bottom;

const niceMax = (v: number) => {
  if (v <= 10) return 10;
  const step = v <= 50 ? 10 : v <= 120 ? 20 : v <= 250 ? 50 : 100;
  return Math.ceil(v / step) * step;
};

const Axes: React.FC<{
  yMax: number;
  xLabels: Array<{ x: number; label: string }>;
  ySuffix?: string;
}> = ({ yMax, xLabels, ySuffix = "" }) => (
  <>
    {[0, 0.25, 0.5, 0.75, 1].map((f) => {
      const y = PAD.top + innerH * (1 - f);
      return (
        <g key={f}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y}
            y2={y}
            stroke="#e3e9ee"
            strokeWidth={1}
          />
          <text
            x={PAD.left - 5}
            y={y + 3}
            textAnchor="end"
            fontSize={9}
            fill="#7a8794"
          >
            {Math.round(yMax * f)}
            {ySuffix}
          </text>
        </g>
      );
    })}
    {xLabels.map((l) => (
      <text
        key={`${l.x}-${l.label}`}
        x={l.x}
        y={H - 8}
        textAnchor="middle"
        fontSize={9}
        fill="#7a8794"
      >
        {l.label}
      </text>
    ))}
  </>
);

const overTicks = (maxOver: number, xOf: (over: number) => number) => {
  const step = maxOver <= 10 ? 1 : maxOver <= 20 ? 2 : 5;
  const ticks: Array<{ x: number; label: string }> = [];
  for (let o = step; o <= maxOver; o += step)
    ticks.push({ x: xOf(o), label: String(o) });
  return ticks;
};

const Legend: React.FC<{
  items: Array<{ label: string; color: string; dashed?: boolean }>;
}> = ({ items }) => (
  <Box
    sx={{
      display: "flex",
      gap: 1.5,
      flexWrap: "wrap",
      justifyContent: "center",
      mt: 0.5,
    }}
  >
    {items.map((i) => (
      <Box
        key={i.label}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          fontSize: 12,
          fontWeight: 700,
          color: "#40505e",
        }}
      >
        <Box
          sx={{
            width: 16,
            height: 0,
            borderTop: `3px ${i.dashed ? "dashed" : "solid"} ${i.color}`,
          }}
        />
        {i.label}
      </Box>
    ))}
  </Box>
);

const WormChart: React.FC<{ series: InningsSeries[]; maxOver: number }> = ({
  series,
  maxOver,
}) => {
  const yMax = niceMax(
    Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.total))),
  );
  const xOf = (over: number) =>
    PAD.left + (over / Math.max(1, maxOver)) * innerW;
  const yOf = (v: number) => PAD.top + innerH * (1 - v / yMax);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Worm: runs by over for each innings"
      style={{ width: "100%", height: "auto" }}
    >
      <Axes yMax={yMax} xLabels={overTicks(maxOver, xOf)} />
      {series.map((s, si) => {
        const pts = [{ over: 0, total: 0, wickets: 0 }, ...s.points];
        return (
          <g key={s.team}>
            <polyline
              fill="none"
              stroke={TEAM_COLORS[si]}
              strokeWidth={2.4}
              strokeLinejoin="round"
              points={pts
                .map((p) => `${xOf(p.over)},${yOf(p.total)}`)
                .join(" ")}
            />
            {s.points
              .filter((p) => p.wickets > 0)
              .map((p) => (
                <circle
                  key={p.over}
                  cx={xOf(p.over)}
                  cy={yOf(p.total)}
                  r={3.6}
                  fill={WICKET_COLOR}
                  stroke="#fff"
                  strokeWidth={1}
                >
                  <title>{`${s.team}: ${p.wickets} wicket${p.wickets > 1 ? "s" : ""} in over ${p.over}`}</title>
                </circle>
              ))}
          </g>
        );
      })}
    </svg>
  );
};

const ManhattanChart: React.FC<{
  series: InningsSeries[];
  maxOver: number;
}> = ({ series, maxOver }) => {
  const yMax = niceMax(
    Math.max(6, ...series.flatMap((s) => s.points.map((p) => p.runs))),
  );
  const slot = innerW / Math.max(1, maxOver);
  const barW = Math.max(2, (slot * 0.8) / Math.max(1, series.length));
  const yOf = (v: number) => PAD.top + innerH * (1 - v / yMax);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Manhattan: runs in each over"
      style={{ width: "100%", height: "auto" }}
    >
      <Axes
        yMax={yMax}
        xLabels={overTicks(maxOver, (o) => PAD.left + slot * (o - 0.5))}
      />
      {series.map((s, si) =>
        s.points.map((p) => {
          const x = PAD.left + slot * (p.over - 1) + slot * 0.1 + si * barW;
          const y = yOf(p.runs);
          return (
            <g key={`${s.team}-${p.over}`}>
              <rect
                x={x}
                y={y}
                width={barW - 1}
                height={Math.max(0, PAD.top + innerH - y)}
                rx={1.5}
                fill={TEAM_COLORS[si]}
              >
                <title>{`${s.team} over ${p.over}: ${p.runs} runs${p.wickets ? `, ${p.wickets} wkt` : ""}`}</title>
              </rect>
              {Array.from({ length: p.wickets }, (_, k) => (
                <circle
                  key={k}
                  cx={x + (barW - 1) / 2}
                  cy={y - 5 - k * 7}
                  r={2.8}
                  fill={WICKET_COLOR}
                />
              ))}
            </g>
          );
        }),
      )}
    </svg>
  );
};

const RunRateChart: React.FC<{ series: InningsSeries[]; maxOver: number }> = ({
  series,
  maxOver,
}) => {
  const values = series.flatMap((s) =>
    s.points.flatMap((p) => [p.runRate, p.requiredRate ?? 0]),
  );
  const yMax = Math.max(
    6,
    Math.ceil(Math.min(36, Math.max(...values, 0)) / 3) * 3,
  );
  const xOf = (over: number) =>
    PAD.left + (over / Math.max(1, maxOver)) * innerW;
  const yOf = (v: number) => PAD.top + innerH * (1 - Math.min(v, yMax) / yMax);
  const chase = series[1];
  const req = chase ? chase.points.filter((p) => p.requiredRate !== null) : [];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Run rate by over"
      style={{ width: "100%", height: "auto" }}
    >
      <Axes yMax={yMax} xLabels={overTicks(maxOver, xOf)} />
      {series.map((s, si) => (
        <polyline
          key={s.team}
          fill="none"
          stroke={TEAM_COLORS[si]}
          strokeWidth={2.4}
          points={s.points
            .map((p) => `${xOf(p.over)},${yOf(p.runRate)}`)
            .join(" ")}
        />
      ))}
      {req.length > 1 && (
        <polyline
          fill="none"
          stroke={TEAM_COLORS[1]}
          strokeWidth={1.8}
          strokeDasharray="4 3"
          points={req
            .map((p) => `${xOf(p.over)},${yOf(p.requiredRate ?? 0)}`)
            .join(" ")}
        />
      )}
    </svg>
  );
};

const WinChart: React.FC<{
  points: WinPoint[];
  totalBalls: number;
  ballsPerOver: number;
}> = ({ points, totalBalls, ballsPerOver }) => {
  const maxBall = Math.max(totalBalls, points[points.length - 1]?.ball ?? 1, 1);
  const xOf = (ball: number) => PAD.left + (ball / maxBall) * innerW;
  const yOf = (v: number) => PAD.top + innerH * (1 - v / 100);
  const maxOver = Math.ceil(maxBall / ballsPerOver);
  const line = points.map((p) => `${xOf(p.ball)},${yOf(p.chase)}`).join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Chase win probability by ball"
      style={{ width: "100%", height: "auto" }}
    >
      <Axes
        yMax={100}
        ySuffix="%"
        xLabels={overTicks(maxOver, (o) => xOf(o * ballsPerOver))}
      />
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={yOf(50)}
        y2={yOf(50)}
        stroke="#b8c2cc"
        strokeDasharray="3 3"
      />
      <polygon
        points={`${xOf(points[0]?.ball ?? 0)},${yOf(0)} ${line} ${xOf(points[points.length - 1]?.ball ?? 0)},${yOf(0)}`}
        fill={TEAM_COLORS[1]}
        opacity={0.12}
      />
      <polyline
        fill="none"
        stroke={TEAM_COLORS[1]}
        strokeWidth={2.2}
        points={line}
      />
    </svg>
  );
};

// ------------------------------------------------------------ commentary

const TAG_STYLE: Record<CommentaryTag, { bg: string; color: string }> = {
  dot: { bg: "#eef1f4", color: "#5b6976" },
  run: { bg: "#eef1f4", color: "#1f2d3a" },
  four: { bg: "#2876b8", color: "#fff" },
  six: { bg: "#8e3bc9", color: "#fff" },
  wicket: { bg: WICKET_COLOR, color: "#fff" },
  extra: { bg: "#f7d774", color: "#3a2c00" },
};

const MiniBall: React.FC<{ badge: string }> = ({ badge }) => {
  const style =
    badge === "W"
      ? TAG_STYLE.wicket
      : badge === "6" || badge === "6nb"
        ? TAG_STYLE.six
        : badge === "4" || badge === "4nb"
          ? TAG_STYLE.four
          : /[a-z]/.test(badge)
            ? TAG_STYLE.extra
            : { bg: "rgba(255,255,255,0.16)", color: "#fff" };
  return (
    <Box
      component="span"
      sx={{
        minWidth: 22,
        height: 22,
        px: 0.5,
        borderRadius: 99,
        display: "inline-grid",
        placeItems: "center",
        fontSize: badge.length > 2 ? 9.5 : 11.5,
        fontWeight: 900,
        background: style.bg,
        color: style.color,
      }}
    >
      {badge}
    </Box>
  );
};

export const CommentaryRow: React.FC<{ item: CommentaryItem; lang?: CommentaryLang }> = ({ item, lang = "en" }) => {
  if (item.kind === "event") {
    return (
      <Typography
        sx={{
          py: 0.75,
          textAlign: "center",
          fontSize: 13,
          fontWeight: 700,
          color: "#40505e",
          fontStyle: "italic",
          borderBottom: "1px solid #edf1f4",
        }}
      >
        {item.text}
      </Typography>
    );
  }
  if (item.kind === "overEnd") {
    return (
      <Box
        sx={{
          my: 0.75,
          px: 1.25,
          py: 0.9,
          borderRadius: 2,
          background: LIVE_BOARD.green,
          color: "#fff",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
          }}
        >
          <Typography sx={{ fontWeight: 900, fontSize: 13.5, color: "#fff" }}>
            {wordsOf(lang).overEnd(item.over, item.runs, item.wickets)} ·{" "}
            <Box component="span" sx={{ color: LIVE_BOARD.goldLight }}>
              {item.total}
            </Box>
          </Typography>
          {item.balls.length > 0 && (
            <Box sx={{ display: "flex", gap: 0.4, flexWrap: "wrap" }}>
              {item.balls.map((b, i) => (
                <MiniBall key={i} badge={b} />
              ))}
            </Box>
          )}
        </Box>
        {(item.batters.length > 0 || item.bowler) && (
          <Typography
            sx={{ fontSize: 12.5, fontWeight: 600, color: "rgba(255,255,255,0.88)", mt: 0.4 }}
          >
            {[
              ...item.batters,
              item.bowler ? `${item.bowler} ${item.bowlerFigures}` : "",
            ]
              .filter(Boolean)
              .join("  ·  ")}
          </Typography>
        )}
        {item.chase && (
          <Typography
            sx={{ fontSize: 12.5, fontWeight: 800, color: LIVE_BOARD.goldLight, mt: 0.3 }}
          >
            {item.chase}
          </Typography>
        )}
      </Box>
    );
  }
  const style = TAG_STYLE[item.tag];
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "38px 34px minmax(0, 1fr)",
        gap: 1,
        alignItems: "start",
        py: 0.9,
        borderBottom: "1px solid #edf1f4",
      }}
    >
      <Typography
        sx={{
          fontWeight: 800,
          color: "#5b6976",
          fontSize: 13,
          pt: 0.6,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {item.overBall}
      </Typography>
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          fontWeight: 900,
          fontSize: item.badge.length > 2 ? 10.5 : 14,
          background: style.bg,
          color: style.color,
        }}
      >
        {item.badge}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, color: "#1f2d3a", lineHeight: 1.35 }}>
          {item.who && (
            <Box component="span" sx={{ fontWeight: 800 }}>
              {item.who},{" "}
            </Box>
          )}
          <Box
            component="span"
            sx={{
              fontWeight:
                item.tag === "four" ||
                item.tag === "six" ||
                item.tag === "wicket"
                  ? 900
                  : 500,
            }}
          >
            {item.text}
          </Box>
        </Typography>
        {item.detail && (
          <Typography sx={{ mt: 0.2, fontSize: 14, color: "#40505e", lineHeight: 1.35 }}>
            {item.detail}
          </Typography>
        )}
        {item.extra && (
          <Typography
            sx={{ mt: 0.3, fontSize: 13, fontWeight: 800, color: WICKET_COLOR }}
          >
            {item.extra}
          </Typography>
        )}
        {(item.notes ?? []).map((n) => (
          <Typography
            key={n}
            sx={{ mt: 0.3, fontSize: 13, fontWeight: 800, color: "#7a5600" }}
          >
            {n}
          </Typography>
        ))}
        {item.batterScore && item.tag !== "wicket" && (
          <Typography
            sx={{ mt: 0.2, fontSize: 12, fontWeight: 700, color: "#7a8794" }}
          >
            {item.batterScore}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

// ------------------------------------------------------------- the panel

type GraphKind = "worm" | "manhattan" | "runRate" | "win";

/**
 * Cricbuzz-style match centre: a live chase win bar, auto-written
 * ball-by-ball commentary and match graphs (worm, Manhattan, run rate,
 * win probability). Everything comes from the ball-by-ball log.
 */
const MatchCentre: React.FC<MatchCentreProps> = ({
  teams,
  recentEventsByTeams,
  targetScore = 0,
  totalBalls,
  firstInningsBalls = totalBalls,
  ballsPerOver,
  playerRosterByTeam,
  allOutAt,
  winningTeam,
  defaultTab = "commentary",
  view,
  superOvers,
  wholeMatch,
}) => {
  const { t } = useTranslation();
  const [tabState, setTab] = React.useState<MatchCentreTab>(defaultTab);
  const tab = view && view !== "winbar" ? view : tabState;
  const [graph, setGraph] = React.useState<GraphKind>("worm");
  const [inningsPick, setInningsPick] = React.useState<string | null>(null);
  const [oversShown, setOversShown] = React.useState(OVERS_SHOWN);

  const [team1 = "", team2 = ""] = teams;
  const overs1 = recentEventsByTeams?.[team1];
  const overs2 = recentEventsByTeams?.[team2];
  const has1 = hasEvents(overs1);
  const has2 = hasEvents(overs2);
  const target = targetScore > 0 ? targetScore : has2 ? sumRuns(overs1) + 1 : 0;
  const chaseOn = target > 0 && totalBalls > 0 && (has2 || targetScore > 0);
  const roster2 = playerRosterByTeam?.[team2] ?? [];
  const wicketsAvailable =
    roster2.length >= 2 ? Math.min(10, roster2.length - 1) : allOutAt?.[team2] ?? DEFAULT_ALL_OUT;

  const series = React.useMemo(() => {
    const list: InningsSeries[] = [];
    if (has1) list.push(buildInningsSeries(team1, overs1, ballsPerOver));
    if (has2)
      list.push(
        buildInningsSeries(
          team2,
          overs2,
          ballsPerOver,
          chaseOn ? { target, totalBalls } : null,
        ),
      );
    return list;
  }, [
    has1,
    has2,
    team1,
    team2,
    overs1,
    overs2,
    ballsPerOver,
    chaseOn,
    target,
    totalBalls,
  ]);

  const winSeries = React.useMemo(
    () =>
      chaseOn
        ? buildWinSeries(
            overs2,
            target,
            totalBalls,
            wicketsAvailable,
            ballsPerOver,
          )
        : [],
    [chaseOn, overs2, target, totalBalls, wicketsAvailable, ballsPerOver],
  );

  // Every innings with a ball: the match's two, then each super over's.
  const inningsList = React.useMemo(() => {
    const list: CommentaryInnings[] = [];
    if (has1)
      list.push({
        key: "m0",
        label: team1,
        team: team1,
        opponent: team2,
        overs: overs1,
        inningsBalls: firstInningsBalls,
        ballsPerOver,
        target: 0,
      });
    if (has2)
      list.push({
        key: "m1",
        label: team2,
        team: team2,
        opponent: team1,
        overs: overs2,
        inningsBalls: totalBalls,
        ballsPerOver,
        target: chaseOn ? target : 0,
      });
    (superOvers ?? []).forEach((phase, i) => {
      const [a = "", b = ""] = phase.teams ?? [];
      const bpo = getBallsPerOver(phase.matchLengthMode);
      const balls = phase.totalBalls ?? bpo;
      const firstOvers = phase.recentEventsByTeams?.[a];
      const secondOvers = phase.recentEventsByTeams?.[b];
      const name = superOverLabel(i, superOvers?.length ?? 1);
      if (hasEvents(firstOvers))
        list.push({
          key: `s${i}a`,
          label: `${t(name)} · ${a}`,
          team: a,
          opponent: b,
          overs: firstOvers,
          inningsBalls: balls,
          ballsPerOver: bpo,
          target: 0,
        });
      if (hasEvents(secondOvers)) {
        const soTarget =
          phase.targetScore > 0 ? phase.targetScore : sumRuns(firstOvers) + 1;
        list.push({
          key: `s${i}b`,
          label: `${t(name)} · ${b}`,
          team: b,
          opponent: a,
          overs: secondOvers,
          inningsBalls: balls,
          ballsPerOver: bpo,
          target: soTarget,
        });
      }
    });
    return list;
  }, [
    has1,
    has2,
    team1,
    team2,
    overs1,
    overs2,
    totalBalls,
    firstInningsBalls,
    ballsPerOver,
    chaseOn,
    target,
    superOvers,
    t,
  ]);
  // Innings with at least one tracked shot (shot tracking is optional).
  const wagonInnings = React.useMemo(
    () => inningsList.filter((inn) => hasShotData(inn.overs)),
    [inningsList],
  );
  // Group the wagon wheels: both innings of the match together, then each
  // super over's pair, so the chase shows next to the first innings.
  const wagonGroups = React.useMemo(() => {
    const groups: Array<{ key: string; label: string; innings: CommentaryInnings[] }> = [];
    wagonInnings.forEach((inn) => {
      const key = inn.key.startsWith("m") ? "m" : inn.key.slice(0, -1);
      let group = groups.find((g) => g.key === key);
      if (!group) {
        group = {
          key,
          label: key === "m" ? t("Match") : inn.label.split(" · ")[0],
          innings: [],
        };
        groups.push(group);
      }
      group.innings.push(inn);
    });
    return groups;
  }, [wagonInnings, t]);
  const [wagonPick, setWagonPick] = React.useState<string | null>(null);
  const wagonGroup =
    wagonGroups.find((g) => g.key === wagonPick) ??
    wagonGroups[wagonGroups.length - 1];
  const selectedInnings =
    inningsList.find((i) => i.key === inningsPick) ??
    inningsList[inningsList.length - 1];
  const [lang] = useCommentaryLang();
  const commentary = React.useMemo(
    () =>
      selectedInnings
        ? buildCommentary(
            selectedInnings.team,
            selectedInnings.overs,
            selectedInnings.ballsPerOver,
            {
              inningsBalls: selectedInnings.inningsBalls,
              target: selectedInnings.target,
              lang,
            },
          ).reverse()
        : [],
    [selectedInnings, lang],
  );
  const [highlightsOnly, setHighlightsOnly] = React.useState(false);
  // Newest first; by default only the latest overs (Highlights shows all).
  const latestOver = commentary.length ? commentary[0].overIndex : 0;
  const firstOverShown = Math.max(0, latestOver - oversShown + 1);
  const commentaryShown = React.useMemo(
    () =>
      highlightsOnly
        ? commentary.filter((i) => i.kind === "ball" && i.highlight)
        : commentary.filter((i) => i.overIndex >= firstOverShown),
    [commentary, highlightsOnly, firstOverShown],
  );
  const olderOver = !highlightsOnly && firstOverShown > 0 ? firstOverShown : 0;

  const mvpRows = React.useMemo(
    () =>
      tab === "mvp"
        ? rankMatchMvp(wholeMatch ? { ...wholeMatch, winningTeam } : {
            teams: [team1, team2],
            recentEventsByTeams: { [team1]: overs1, [team2]: overs2 },
            playerRosterByTeam,
            winningTeam,
            matchLengthMode: ballsPerOver === 5 ? "balls" : "overs",
          })
        : [],
    [
      tab,
      team1,
      team2,
      overs1,
      overs2,
      playerRosterByTeam,
      winningTeam,
      ballsPerOver,
      wholeMatch,
    ],
  );
  const hasPlayers = Object.values(playerRosterByTeam ?? {}).some(
    (list) => (list ?? []).length > 0,
  );

  if (!has1) return null;

  const maxOver = Math.max(
    totalBalls > 0 ? Math.ceil(Math.max(totalBalls, firstInningsBalls) / ballsPerOver) : 0,
    ...series.map((s) => s.points.length),
    1,
  );

  // Win bar: the live chance, or the result once decided.
  const decided = Boolean(winningTeam);
  const chaseChance = decided
    ? winningTeam === team2
      ? 100
      : winningTeam === team1
        ? 0
        : 50
    : (winSeries[winSeries.length - 1]?.chase ?? 50);

  const graphs: Array<{ key: GraphKind; label: string }> = [
    { key: "worm", label: t("Worm") },
    { key: "manhattan", label: t("Manhattan") },
    { key: "runRate", label: t("Run rate") },
    ...(chaseOn ? [{ key: "win" as const, label: t("Win %") }] : []),
  ];
  const activeGraph = graphs.some((g) => g.key === graph) ? graph : "worm";

  const winBar = chaseOn ? (
    <Box sx={{ mb: 1.25 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 1,
        }}
      >
        <Typography
          sx={{ fontWeight: 900, fontSize: 13.5, color: TEAM_COLORS[0] }}
        >
          {team1} {100 - chaseChance}%
        </Typography>
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: 11.5,
            color: "#5b6976",
            textTransform: "uppercase",
            letterSpacing: 0.4,
          }}
        >
          {decided ? t("Result") : t("Win probability")}
        </Typography>
        <Typography
          sx={{ fontWeight: 900, fontSize: 13.5, color: TEAM_COLORS[1] }}
        >
          {chaseChance}% {team2}
        </Typography>
      </Box>
      <Box
        sx={{
          display: "flex",
          height: 10,
          borderRadius: 99,
          overflow: "hidden",
          mt: 0.4,
          background: "#e6ecf2",
        }}
        role="img"
        aria-label={`${team2} ${chaseChance}% chance to win`}
      >
        <Box
          sx={{
            width: `${100 - chaseChance}%`,
            background: TEAM_COLORS[0],
            transition: "width 400ms ease",
          }}
        />
        <Box
          sx={{
            width: `${chaseChance}%`,
            background: TEAM_COLORS[1],
            transition: "width 400ms ease",
          }}
        />
      </Box>
    </Box>
  ) : null;
  if (view === "winbar") {
    return winBar ? (
      <Box
        sx={{
          p: { xs: 1, sm: 1.25 },
          borderRadius: 3,
          background: statCardBackground,
          border:
            "1.5px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 35%, transparent 65%)",
          "& > div": { mb: 0 },
        }}
      >
        {winBar}
      </Box>
    ) : null;
  }

  return (
    <Box
      sx={{
        mt: 1.25,
        border:
          "1.5px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 35%, transparent 65%)",
        borderRadius: 3,
        p: { xs: 1, sm: 1.5 },
        background: statCardBackground,
      }}
    >
      {!view && winBar}
      {!view && (
        <SlideTabs
          value={tab}
          onChange={(_e, v) => setTab(v)}
          // Tabs stretch to fill the row when they fit, and scroll when they
          // don't (long labels like "Commentary", "Wagon wheel" on phones).
          fill
          sx={{ mb: 1 }}
        >
          <Tab
            value="commentary"
            label={t("Commentary")}
            data-ga-click="match_centre_commentary"
          />
          <Tab
            value="graphs"
            label={t("Graphs")}
            data-ga-click="match_centre_graphs"
          />
          {hasPlayers && (
            <Tab
              value="mvp"
              label={t("MVP")}
              data-ga-click="match_centre_mvp"
            />
          )}
          {(wagonInnings.length > 0 || tab === "wagon") && (
            <Tab
              value="wagon"
              label={t("Wagon wheel")}
              data-ga-click="match_centre_wagon"
            />
          )}
        </SlideTabs>
      )}

      {tab === "mvp" ? (
        <MvpPanel rows={mvpRows} decided={decided} />
      ) : tab === "wagon" ? (
        <Box>
          {wagonGroups.length > 1 && (
            <Box sx={{ display: "flex", gap: 0.75, mb: 0.75, flexWrap: "wrap" }} data-no-swipe>
              {wagonGroups.map((g) => {
                const on = wagonGroup?.key === g.key;
                return (
                  <Chip
                    key={g.key}
                    size="small"
                    label={g.label}
                    onClick={() => setWagonPick(g.key)}
                    sx={{
                      fontWeight: 800,
                      maxWidth: "100%",
                      background: on ? LIVE_BOARD.green : g.key.startsWith("s") ? "#fbf3dc" : "#eef2f0",
                      color: on ? "#fff" : "#26343f",
                      "&:hover": { background: on ? LIVE_BOARD.green : "#e2e9e5" },
                    }}
                  />
                );
              })}
            </Box>
          )}
          {wagonGroup ? (
            <Box
              sx={{
                display: "grid",
                gap: 1.5,
                gridTemplateColumns: {
                  xs: "1fr",
                  md: wagonGroup.innings.length > 1 ? "1fr 1fr" : "1fr",
                },
              }}
            >
              {wagonGroup.innings.map((inn) => (
                <Box key={inn.key} sx={{ minWidth: 0 }}>
                  {wagonGroup.innings.length > 1 && (
                    <Typography
                      sx={{
                        fontWeight: 800,
                        fontSize: "calc(14px * var(--app-font-scale, 1))",
                        color: "var(--app-accent-text, #185a9d)",
                        mb: 0.5,
                      }}
                    >
                      {inn.team}
                    </Typography>
                  )}
                  <InningsWagonWheel
                    embedded
                    overs={inn.overs}
                    battingTeam={inn.team}
                    bowlingTeam={inn.opponent}
                    ballsPerOver={inn.ballsPerOver}
                  />
                </Box>
              ))}
            </Box>
          ) : (
            <Typography sx={{ color: "#5b6976", fontWeight: 600, fontSize: 14, py: 1 }}>
              {t("No shot directions recorded yet.")}
            </Typography>
          )}
        </Box>
      ) : tab === "commentary" ? (
        <Box>
          <Box
            sx={{
              display: "flex",
              gap: 0.75,
              mb: 0.75,
              flexWrap: "wrap",
              alignItems: "center",
            }}
            data-no-swipe
          >
            {(inningsList.length > 1 ? inningsList : []).map((inn) => {
              const on = selectedInnings?.key === inn.key;
              return (
                <Chip
                  key={inn.key}
                  size="small"
                  label={inn.label}
                  onClick={() => {
                    setInningsPick(inn.key);
                    setOversShown(OVERS_SHOWN);
                  }}
                  sx={{
                    fontWeight: 800,
                    maxWidth: "100%",
                    background: on
                      ? LIVE_BOARD.green
                      : inn.key.startsWith("s")
                        ? "#fbf3dc"
                        : "#eef2f0",
                    color: on ? "#fff" : "#26343f",
                    "&:hover": { background: on ? LIVE_BOARD.green : "#e2e9e5" },
                  }}
                />
              );
            })}
            <Box sx={{ ml: "auto" }}><CommentaryLangToggle /></Box>
            <Chip
              size="small"
              label={t("Highlights")}
              onClick={() => {
                setHighlightsOnly((v) => !v);
                setOversShown(OVERS_SHOWN);
              }}
              data-ga-click={
                highlightsOnly ? "commentary_all" : "commentary_highlights"
              }
              variant={highlightsOnly ? "filled" : "outlined"}
              sx={{
                fontWeight: 800,
                ...(highlightsOnly
                  ? {
                      background: LIVE_BOARD.gold,
                      color: LIVE_BOARD.onGold,
                      "&:hover": { background: "#c79a2a" },
                    }
                  : {}),
              }}
            />
          </Box>
          {commentaryShown.length === 0 ? (
            <Typography
              sx={{ color: "#5b6976", fontWeight: 600, fontSize: 14, py: 1 }}
            >
              {highlightsOnly
                ? t("No boundaries, wickets or milestones yet.")
                : t("No balls bowled yet.")}
            </Typography>
          ) : (
            <>
              {commentaryShown.map((item) => (
                <CommentaryRow key={item.key} item={item} lang={lang} />
              ))}
              {olderOver > 0 && (
                <Box sx={{ textAlign: "center", mt: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setOversShown((n) => n + 1)}
                    data-ga-click="commentary_load_previous_over"
                    sx={{
                      fontWeight: 800,
                      textTransform: "none",
                      borderRadius: 99,
                    }}
                  >
                    {t("Load previous over (over {{n}})", { n: olderOver })}
                  </Button>
                </Box>
              )}
            </>
          )}
        </Box>
      ) : (
        <Box>
          <Box
            sx={{
              display: "flex",
              gap: 0.75,
              flexWrap: "wrap",
              justifyContent: "center",
              mb: 1,
            }}
            data-no-swipe
          >
            {graphs.map((g) => (
              <Chip
                key={g.key}
                size="small"
                label={g.label}
                onClick={() => setGraph(g.key)}
                data-ga-click={`match_graph_${g.key}`}
                sx={{
                  fontWeight: 800,
                  background: activeGraph === g.key ? LIVE_BOARD.green : "#eef2f0",
                  color: activeGraph === g.key ? "#fff" : "#26343f",
                  "&:hover": {
                    background: activeGraph === g.key ? LIVE_BOARD.green : "#e2e9e5",
                  },
                }}
              />
            ))}
          </Box>
          <Box sx={{ maxWidth: 560, mx: "auto" }}>
            {activeGraph === "worm" && (
              <WormChart series={series} maxOver={maxOver} />
            )}
            {activeGraph === "manhattan" && (
              <ManhattanChart series={series} maxOver={maxOver} />
            )}
            {activeGraph === "runRate" && (
              <RunRateChart series={series} maxOver={maxOver} />
            )}
            {activeGraph === "win" && (
              <WinChart
                points={winSeries}
                totalBalls={totalBalls}
                ballsPerOver={ballsPerOver}
              />
            )}
          </Box>
          <Legend
            items={
              activeGraph === "win"
                ? [
                    {
                      label: t("{{team}} chance to win", { team: team2 }),
                      color: TEAM_COLORS[1],
                    },
                  ]
                : [
                    ...series.map((s, i) => ({
                      label: s.team,
                      color: TEAM_COLORS[i],
                    })),
                    ...(activeGraph === "runRate" && chaseOn && has2
                      ? [
                          {
                            label: t("Required rate"),
                            color: TEAM_COLORS[1],
                            dashed: true,
                          },
                        ]
                      : []),
                    ...(activeGraph !== "runRate"
                      ? [{ label: t("Wicket"), color: WICKET_COLOR }]
                      : []),
                  ]
            }
          />
          {activeGraph === "win" && (
            <Typography
              sx={{
                mt: 0.75,
                textAlign: "center",
                fontSize: 11.5,
                color: "#5b6976",
                fontWeight: 600,
              }}
            >
              {t(
                "An estimate from runs needed, balls left and wickets in hand.",
              )}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
};

export default MatchCentre;
