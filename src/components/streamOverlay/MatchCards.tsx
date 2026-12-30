import { testSituation } from "../../utils/testMatch";
import { testHeader } from "../../utils/testView";
import { methodSuffix, revisedTargetText } from "../../utils/rain";
import type React from "react";
import type { ScoreState } from "../../types/cricket";
import { getBallsPerOver, type BallEvent } from "../../types/cricket";
import {
  batterRunsOf,
  computeInnings,
  isLegalBall,
  normalizeName,
  SHOT_ZONE_LABELS,
  SHOT_ZONES,
  summarizeShots,
  type InningsStats,
  type OversMap,
  type SnapshotLike,
  type WagonShot,
} from "../../utils/matchStats";
import { rankMatchMvp } from "../../utils/mvpPoints";
import type { OverlayMessage, OverlayPlayerPick, OverlaySceneKind, OverlayTournamentStats } from "../../utils/streamOverlay";
import CardHeader from "./CardHeader";
import Fit from "./Fit";
import { HI as GOLD, HI_BAR as GOLD_BAR, HI_INK, ON_HI, SECOND } from "./look";

/**
 * Match analysis and tournament cards the scorer can put on screen. All are
 * drawn from the live score itself, except the tournament ones (points table,
 * leaders, toss), whose figures come from the server.
 *
 * Mind the counting: innings.overs[].over starts at 1, the ball log at 0.
 */

type Colors = { ink: string; sub: string; strip: string; line: string; accent: string };
export const MATCH_CARD_KINDS = [
  "partnership", "fow", "overs", "manhattan", "worm", "runrate", "wagon", "teams", "equation", "mvp", "crease",
  "points", "topRuns", "topWickets", "topSixes", "toss", "message",
] as const;
export type MatchCardKind = (typeof MATCH_CARD_KINDS)[number];
export const isMatchCard = (kind: string): kind is MatchCardKind => (MATCH_CARD_KINDS as readonly string[]).includes(kind);
/** Cards that need the tournament's figures from the server. */
export const needsTournamentStats = (kind: OverlaySceneKind | undefined): boolean =>
  kind === "points" || kind === "topRuns" || kind === "topWickets" || kind === "topSixes" || kind === "toss";

/** First and second innings in charts: the theme's highlight, then its second colour. */
const SIDE = [HI_INK, SECOND];
const WICKET = "#ff5a52";
const caps: React.CSSProperties = { fontSize: 14, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase" };

type Props = {
  kind: MatchCardKind;
  state: ScoreState;
  /** The batting side whose innings to show; default: the one being played. */
  team?: string;
  player?: OverlayPlayerPick;
  message?: OverlayMessage;
  tournament: OverlayTournamentStats | null;
  tournamentName: string;
  stacked: boolean;
  colors: Colors;
};

const ballText = (e: BallEvent) =>
  e.type === "wicket" ? "W" : e.type === "wide" ? "wd" : e.type === "no-ball" || e.extra_type === "no-ball-extra" ? "nb" : String(e.value);
const ballColor = (e: BallEvent) =>
  e.type === "wicket" ? "#d32f2f" : e.type !== "run" ? "#b7791f" : e.value === 6 ? "#7b3fe4" : e.value === 4 ? "#1e88e5" : "";

/** Fours, sixes and dot balls of an innings, also when it was scored without player names. */
export const inningsCounts = (inn: InningsStats, log: unknown): { fours: number; sixes: number; dots: number } => {
  const sum = (get: (b: InningsStats["batting"][number]) => number) => inn.batting.reduce((n, b) => n + get(b), 0);
  if (inn.batting.length) return { fours: sum((b) => b.fours), sixes: sum((b) => b.sixes), dots: sum((b) => b.dots) };
  const balls = Object.values((log ?? {}) as Record<string, BallEvent[] | undefined>).flatMap((over) => over ?? []);
  const hits = (runs: number) => balls.filter((e) => e.type === "run" && Number(e.value) === runs).length;
  return { fours: hits(4), sixes: hits(6), dots: balls.filter((e) => isLegalBall(e) && batterRunsOf(e) === 0).length };
};

const MatchCard: React.FC<Props> = ({ kind, state, team, player, message, tournament, tournamentName, stacked, colors }) => {
  const { ink, sub, strip, line, accent } = colors;
  const pad = stacked ? 24 : 30;
  const bpo = getBallsPerOver(state.matchLengthMode);
  const [team1 = "", team2 = ""] = state.teams ?? [];
  const chasing = state.targetScore > 0;
  // In a Test match the target counts more than the innings on the chart.
  const targetLine = chasing && !state.test;
  const test = testHeader(state);
  const innings = (bat: string, bowl: string): InningsStats =>
    computeInnings((state.recentEventsByTeams?.[bat] ?? {}) as unknown as OversMap, bat, bowl, bpo);
  const first = innings(team1, team2);
  const second = chasing ? innings(team2, team1) : null;
  const secondStarted = Boolean(second?.overs.length);
  const both = second && secondStarted ? [first, second] : [first];
  const picked = team === team2 ? second ?? innings(team2, team1) : team === team1 ? first : null;
  const inn = picked ?? (second && secondStarted ? second : first);
  const overs = (balls: number) => `${Math.floor(balls / bpo)}.${balls % bpo}`;
  const total = (i: InningsStats) => `${i.runs}/${i.wickets}`;
  const rate = (i: InningsStats) => (i.legalBalls ? (i.runs * bpo) / i.legalBalls : 0);

  const card = (title: string, body: React.ReactNode, foot = "") => (
    <div>
      <CardHeader title={title} right={tournamentName || "cricket-score-counter.com"} background={accent} pad={pad} />
      <div style={{ padding: `16px ${pad}px 18px` }}>{body}</div>
      {foot && (
        <Fit as="div" style={{ height: 40, lineHeight: "40px", padding: `0 ${pad}px`, background: strip, fontSize: 18, fontWeight: 800, color: ink }}>{foot}</Fit>
      )}
    </div>
  );
  const empty = (text: string) => <div style={{ padding: "14px 0", fontSize: 21, fontWeight: 700, color: sub, textAlign: "center" }}>{text}</div>;
  const scoreLine = `${inn.battingTeam} ${total(inn)} (${overs(inn.legalBalls)} ov)`;
  const legend = (
    <Fit as="div" row style={{ textAlign: "center", marginBottom: 8 }}>
      {both.map((i, n) => (
        <span key={i.battingTeam} style={{ display: "flex", alignItems: "center", gap: 10, marginLeft: n ? 28 : 0, fontSize: 18, fontWeight: 800, color: ink }}>
          <span style={{ width: 18, height: 10, borderRadius: 3, background: SIDE[n], flex: "none" }} />
          {i.battingTeam} {total(i)}
        </span>
      ))}
    </Fit>
  );

  // --- Every stand of the innings ---------------------------------------------
  if (kind === "partnership") {
    const stands = inn.partnerships.filter((p) => p.balls > 0 || p.runs > 0);
    const best = Math.max(...stands.map((p) => p.runs), 1);
    const tight = stands.length > 6;
    return card(
      `${inn.battingTeam} · Partnerships`,
      stands.length === 0
        ? empty("No partnership yet")
        : stands.map((p) => {
            const share = (runs: number) => `${p.runs > 0 ? (runs / p.runs) * 100 : 0}%`;
            return (
              <div
                key={p.number}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  height: tight ? 42 : 52,
                  margin: "0 -10px",
                  padding: "0 10px",
                  borderTop: `1px solid ${line}`,
                  background: p.unbroken ? strip : undefined,
                  boxShadow: p.unbroken ? `inset 4px 0 0 ${GOLD}` : undefined,
                }}
              >
                <span style={{ width: 34, flex: "none", fontSize: 16, fontWeight: 900, color: sub }}>{p.number}</span>
                <Fit style={{ flex: 1, textAlign: "right", fontSize: 19, fontWeight: 700, color: ink }}>
                  {p.batter1} <span style={{ color: sub, fontSize: 16 }}>{`${p.batter1Runs} (${p.batter1Balls})`}</span>
                </Fit>
                <span style={{ width: stacked ? 110 : 260, flex: "none" }}>
                  <span style={{ display: "block", textAlign: "center", fontSize: 19, lineHeight: "22px", fontWeight: 900, color: p.unbroken ? HI_INK : ink }}>
                    {`${p.runs}${p.unbroken ? "*" : ""} `}
                    <span style={{ fontSize: 14, fontWeight: 700, color: sub }}>({p.balls})</span>
                  </span>
                  {/* Bar length: this stand against the best one. */}
                  <span style={{ display: "flex", height: 8, width: `${Math.max((p.runs / best) * 100, 3)}%`, margin: "2px auto 0", borderRadius: 4, overflow: "hidden", background: strip }}>
                    <span style={{ width: share(p.batter1Runs), background: SIDE[0] }} />
                    <span style={{ width: share(p.extras), background: "#8fa39b" }} />
                    <span style={{ width: share(p.batter2Runs), background: SIDE[1] }} />
                  </span>
                </span>
                <Fit style={{ flex: 1, fontSize: 19, fontWeight: 700, color: ink }}>
                  {p.batter2} <span style={{ color: sub, fontSize: 16 }}>{`${p.batter2Runs} (${p.batter2Balls})`}</span>
                </Fit>
              </div>
            );
          }),
      `${scoreLine} · Extras ${inn.extras}`,
    );
  }

  if (kind === "fow") {
    return card(
      `${inn.battingTeam} · Fall of wickets`,
      inn.fallOfWickets.length === 0 ? (
        empty("No wicket has fallen")
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: stacked || inn.fallOfWickets.length < 4 ? "1fr" : "1fr 1fr", columnGap: 36 }}>
          {inn.fallOfWickets.map((f) => (
            <div key={f.wicket} style={{ display: "flex", alignItems: "center", gap: 14, height: 44, borderTop: `1px solid ${line}`, fontSize: 20, fontWeight: 700, color: ink }}>
              <span style={{ width: 74, flex: "none", fontSize: 23, fontWeight: 900, color: HI_INK }}>{`${f.score}/${f.wicket}`}</span>
              <Fit style={{ flex: 1 }}>{f.batter}</Fit>
              <span style={{ flex: "none", fontSize: 17, color: sub }}>{f.overs} ov</span>
            </div>
          ))}
        </div>
      ),
      scoreLine,
    );
  }

  // --- Last overs, ball by ball -------------------------------------------------
  if (kind === "overs") {
    const log = (state.recentEventsByTeams?.[inn.battingTeam] ?? {}) as Record<string, BallEvent[] | undefined>;
    const rows = inn.overs.slice(-5).reverse();
    return card(
      `${inn.battingTeam} · Last ${rows.length > 1 ? `${rows.length} overs` : "over"}`,
      rows.length === 0
        ? empty("No balls bowled yet")
        : rows.map((o) => {
            const balls = log[o.over - 1] ?? [];
            return (
              <div key={o.over} style={{ display: "flex", alignItems: "center", gap: 14, height: 48, borderTop: `1px solid ${line}` }}>
                <span style={{ width: 80, flex: "none", fontSize: 17, fontWeight: 900, color: sub }}>Over {o.over}</span>
                {inn.bowling.length > 0 && (
                  <Fit style={{ width: stacked ? 200 : 230, flex: "none", fontSize: 18, fontWeight: 700, color: ink }}>{balls[balls.length - 1]?.bowler ?? ""}</Fit>
                )}
                <Fit row style={{ flex: 1 }}>
                  {balls.map((e, i) => (
                    <span
                      key={i}
                      style={{ minWidth: 32, height: 32, flex: "none", marginRight: 6, borderRadius: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, background: ballColor(e) || strip, color: ballColor(e) ? "#fff" : ink }}
                    >
                      {ballText(e)}
                    </span>
                  ))}
                </Fit>
                <span style={{ width: 90, flex: "none", textAlign: "right", fontSize: 19, fontWeight: 900, color: ink }}>
                  {o.runs} run{o.runs === 1 ? "" : "s"}
                </span>
              </div>
            );
          }),
      `${scoreLine} · CRR ${rate(inn).toFixed(2)}`,
    );
  }

  // --- Charts -------------------------------------------------------------------
  if (kind === "manhattan" || kind === "worm" || kind === "runrate") {
    const W = stacked ? 712 : 1060;
    const H = stacked ? 380 : 330;
    const left = 46;
    const bottom = 34;
    const planned = Math.ceil((Math.max(state.totalBalls || 0, state.rain?.firstBalls || 0) || (state.targetOvers || 0) * bpo) / bpo);
    const count = Math.max(planned && planned <= 50 ? planned : 0, ...both.map((i) => i.overs.length), 1);
    const plotW = W - left - 8;
    const plotH = H - bottom - 12;
    const point = (o: InningsStats["overs"][number], i: InningsStats) => {
      if (kind === "manhattan") return o.runs;
      if (kind === "worm") return o.cumulativeRuns;
      // Run rate at the end of the over (the last one may be unfinished).
      const isLast = o === i.overs[i.overs.length - 1];
      const balls = isLast ? i.legalBalls : o.over * bpo;
      return balls ? (o.cumulativeRuns * bpo) / balls : 0;
    };
    const values = both.flatMap((i) => i.overs.map((o) => point(o, i)));
    const rawMax = Math.max(...values, kind === "worm" && targetLine ? state.targetScore : 0, 6);
    const step = [2, 5, 10, 20, 25, 50, 100].find((s) => rawMax / s <= 5) ?? 200;
    const max = Math.ceil(rawMax / step) * step;
    const x = (over: number) => left + (over / count) * plotW;
    const y = (v: number) => 12 + plotH - (v / max) * plotH;
    const labelEvery = count > 25 ? 5 : count > 12 ? 2 : 1;
    const barW = (plotW / count) * (both.length > 1 ? 0.4 : 0.66);
    const title = kind === "manhattan" ? "Manhattan · runs per over" : kind === "worm" ? "Worm · runs so far" : "Run rate";
    return card(
      title,
      values.length === 0 ? (
        empty("No overs bowled yet")
      ) : (
        <>
          {legend}
          <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ display: "block", maxWidth: "100%", overflow: "visible" }}>
            {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((v) => (
              <g key={v}>
                <line x1={left} x2={W - 8} y1={y(v)} y2={y(v)} stroke={line} />
                <text x={left - 10} y={y(v) + 5} textAnchor="end" fontSize="16" fontWeight="700" fill={sub}>{v}</text>
              </g>
            ))}
            {Array.from({ length: count }, (_, i) => i + 1)
              .filter((o) => o % labelEvery === 0)
              .map((o) => (
                <text key={o} x={kind === "manhattan" ? x(o - 0.5) : x(o)} y={H - 10} textAnchor="middle" fontSize="16" fontWeight="700" fill={sub}>{o}</text>
              ))}
            {kind === "worm" && targetLine && !state.winningTeam && (
              <line x1={left} x2={W - 8} y1={y(state.targetScore)} y2={y(state.targetScore)} stroke={ink} strokeWidth="2" strokeDasharray="8 6" />
            )}
            {both.map((i, n) =>
              kind === "manhattan" ? (
                <g key={i.battingTeam}>
                  {i.overs.map((o) => {
                    const cx = x(o.over - 0.5) + (both.length > 1 ? (n ? barW / 2 + 1 : -barW / 2 - 1) : 0);
                    return (
                      <g key={o.over}>
                        <rect x={cx - barW / 2} y={y(o.runs)} width={barW} height={Math.max(y(0) - y(o.runs), 1)} rx="2" fill={SIDE[n]} />
                        {Array.from({ length: o.wickets }, (_, w) => (
                          <circle key={w} cx={cx} cy={y(o.runs) - 10 - w * 15} r="6" fill={WICKET} stroke="#fff" strokeWidth="1.5" />
                        ))}
                      </g>
                    );
                  })}
                </g>
              ) : (
                <g key={i.battingTeam}>
                  <polyline
                    points={[
                      ...(kind === "worm" ? [`${x(0)},${y(0)}`] : []),
                      ...i.overs.map((o) => {
                        const isLast = o === i.overs[i.overs.length - 1];
                        return `${x(isLast ? i.legalBalls / bpo : o.over)},${y(point(o, i))}`;
                      }),
                    ].join(" ")}
                    fill="none"
                    stroke={SIDE[n]}
                    strokeWidth="5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {i.overs
                    .filter((o) => o.wickets > 0)
                    .map((o) => {
                      const isLast = o === i.overs[i.overs.length - 1];
                      return <circle key={o.over} cx={x(isLast ? i.legalBalls / bpo : o.over)} cy={y(point(o, i))} r="7" fill={WICKET} stroke="#fff" strokeWidth="2" />;
                    })}
                </g>
              ),
            )}
          </svg>
        </>
      ),
      `Red dots: wickets${kind === "worm" && targetLine && !state.winningTeam ? ` · Dashed line: target ${state.targetScore}${methodSuffix(state)}` : ""}`,
    );
  }

  // --- Wagon wheel ----------------------------------------------------------------
  if (kind === "wagon") {
    const batter = player ? both.flatMap((i) => i.batting).find((b) => normalizeName(b.name) === normalizeName(player.name)) : undefined;
    const shots: WagonShot[] = player ? batter?.shots ?? [] : inn.batting.flatMap((b) => b.shots ?? []);
    const wagon = summarizeShots(shots);
    const zones = SHOT_ZONES.filter((z) => wagon.zones[z].runs > 0)
      .sort((a, b) => wagon.zones[b].runs - wagon.zones[a].runs)
      .slice(0, 5);
    const color = (runs: number) => (runs >= 6 ? "#b388ff" : runs === 4 ? "#4fb3ff" : "#F1D68A");
    const S = stacked ? 420 : 380;
    return card(
      `${player ? player.name : inn.battingTeam} · Wagon wheel`,
      wagon.shots === 0 ? (
        empty("No shot directions recorded. Turn on shot tracking on the scoring screen.")
      ) : (
        <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", alignItems: "center", gap: stacked ? 14 : 44 }}>
          <svg role="img" aria-label="Wagon wheel" viewBox="-1.08 -1.08 2.16 2.16" width={S} height={S} style={{ flex: "none" }}>
            <circle r="1.04" fill="#2f7a3f" stroke="#fff" strokeWidth="0.02" />
            <circle r="0.5" fill="#3a8c4b" stroke="rgba(255,255,255,0.6)" strokeWidth="0.01" strokeDasharray="0.05 0.04" />
            <rect x="-0.05" y="-0.24" width="0.1" height="0.3" fill="#d8bf8a" />
            {wagon.points.map((s, i) => {
              // Fours and sixes are drawn to the rope whatever was tapped.
              const len = Math.hypot(s.x, s.y) || 1;
              const k = s.runs >= 4 ? 1.02 / len : Math.min(1, 0.95 / len);
              return <line key={i} x1="0" y1="0" x2={s.x * k} y2={-s.y * k} stroke={color(s.runs)} strokeWidth={s.runs >= 4 ? 0.022 : 0.013} strokeLinecap="round" />;
            })}
          </svg>
          <div style={{ flex: 1, minWidth: 0, width: stacked ? "100%" : undefined }}>
            {zones.map((z) => (
              <div key={z} style={{ display: "flex", alignItems: "center", gap: 14, height: 40, fontSize: 19, fontWeight: 800, color: ink }}>
                <span style={{ width: 130, flex: "none" }}>{SHOT_ZONE_LABELS[z]}</span>
                <span style={{ flex: 1, height: 12, borderRadius: 6, background: strip, overflow: "hidden" }}>
                  <span style={{ display: "block", height: "100%", width: `${(wagon.zones[z].runs / wagon.runs) * 100}%`, background: GOLD_BAR }} />
                </span>
                <span style={{ width: 44, flex: "none", textAlign: "right", fontWeight: 900 }}>{wagon.zones[z].runs}</span>
              </div>
            ))}
            <div style={{ display: "flex", gap: 20, marginTop: 12, fontSize: 16, fontWeight: 800, color: sub }}>
              {([["1-3 runs", 1], ["Four", 4], ["Six", 6]] as const).map(([label, runs]) => (
                <span key={label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 22, height: 4, borderRadius: 2, background: color(runs) }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      ),
      wagon.runs ? `Off side ${Math.round((wagon.offSideRuns * 100) / wagon.runs)}% · Leg side ${Math.round((wagon.legSideRuns * 100) / wagon.runs)}%` : "",
    );
  }

  // --- The two teams side by side -----------------------------------------------------
  if (kind === "teams") {
    const count1 = inningsCounts(first, state.recentEventsByTeams?.[team1]);
    const count2 = second && secondStarted ? inningsCounts(second, state.recentEventsByTeams?.[team2]) : null;
    const upto = second && secondStarted ? second.legalBalls : 0;
    // The first innings at the same point: whole overs only, as the log has it by over.
    const stage = Math.floor(upto / bpo);
    const at = stage ? first.overs.filter((o) => o.over <= stage) : [];
    const rows: [string, string, string][] = [
      ["Score", total(first), second && secondStarted ? total(second) : "–"],
      ["Overs", overs(first.legalBalls), second && secondStarted ? overs(second.legalBalls) : "–"],
      ["Run rate", rate(first).toFixed(2), second && secondStarted ? rate(second).toFixed(2) : "–"],
      ...(second && at.length && !state.winningTeam
        ? ([[
            `After ${stage} over${stage === 1 ? "" : "s"}`,
            `${at.reduce((n, o) => n + o.runs, 0)}/${at.reduce((n, o) => n + o.wickets, 0)}`,
            `${second.overs.filter((o) => o.over <= stage).reduce((n, o) => n + o.runs, 0)}/${second.overs.filter((o) => o.over <= stage).reduce((n, o) => n + o.wickets, 0)}`,
          ]] as [string, string, string][])
        : []),
      ["Fours", String(count1.fours), count2 ? String(count2.fours) : "–"],
      ["Sixes", String(count1.sixes), count2 ? String(count2.sixes) : "–"],
      ["Dot balls", String(count1.dots), count2 ? String(count2.dots) : "–"],
      ["Extras", String(first.extras), second && secondStarted ? String(second.extras) : "–"],
    ];
    const name = (text: string, n: number, align: "left" | "right") => (
      <Fit style={{ flex: 1, textAlign: align, fontSize: 26, fontWeight: 900, textTransform: "uppercase", color: SIDE[n] }}>{text}</Fit>
    );
    return card(
      "Team comparison",
      <>
        <div style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 10 }}>
          {name(team1, 0, "left")}
          <span style={{ ...caps, flex: "none", color: sub }}>vs</span>
          {name(team2, 1, "right")}
        </div>
        {rows.map(([label, a, b]) => (
          <div key={label} style={{ display: "flex", alignItems: "center", height: 40, borderTop: `1px solid ${line}`, fontSize: 22, fontWeight: 900, color: ink }}>
            <span style={{ flex: 1 }}>{a}</span>
            <span style={{ ...caps, flex: "none", width: 200, textAlign: "center", color: sub }}>{label}</span>
            <span style={{ flex: 1, textAlign: "right" }}>{b}</span>
          </div>
        ))}
      </>,
    );
  }

  // --- What's needed / where this is heading -----------------------------------------
  if (kind === "equation" && test) {
    const where = testSituation(state);
    const words = { need: "Runs needed", trail: "Behind by", lead: "Ahead by", level: "Scores level" };
    return card(
      where ? where.team : "First innings",
      where ? (
        <div style={{ padding: "10px 0 14px", textAlign: "center" }}>
          <div style={{ fontSize: 60, lineHeight: 1.05, fontWeight: 900, color: HI_INK }}>{where.kind === "level" ? "=" : where.runs}</div>
          <div style={{ ...caps, marginTop: 6, color: sub }}>{words[where.kind]}</div>
        </div>
      ) : (
        empty("The first innings is being played")
      ),
      [test.day, test.scores].filter(Boolean).join(" · "),
    );
  }
  if (kind === "equation") {
    const plannedBalls = state.totalBalls || Math.round((state.targetOvers || 0) * bpo);
    const bowled = (state.currentOver ?? 0) * bpo + (state.currentBallOfOver ?? 0);
    const left = Math.max(plannedBalls - bowled, 0);
    const need = Math.max(state.targetScore - (state.score ?? 0), 0);
    const crr = bowled ? ((state.score ?? 0) * bpo) / bowled : 0;
    const box = (label: string, value: string, strong = false) => (
      <div key={label} style={{ flex: 1, minWidth: 0, padding: "14px 10px", textAlign: "center", background: strong ? GOLD_BAR : strip, color: strong ? ON_HI : ink, borderRadius: 4 }}>
        <Fit as="div" style={{ fontSize: 42, lineHeight: 1.05, fontWeight: 900 }}>{value}</Fit>
        <Fit as="div" style={{ ...caps, opacity: 0.8 }}>{label}</Fit>
      </div>
    );
    if (chasing) {
      return card(
        state.winningTeam ? "The chase" : `${team2} need`,
        <div style={{ display: "flex", gap: 12 }}>
          {[
            box("Runs", String(need), true),
            ...(plannedBalls ? [box("Balls", String(left)), box("Required rate", left ? ((need * bpo) / left).toFixed(2) : "–")] : []),
            box("Current rate", crr.toFixed(2)),
          ]}
        </div>,
        `${revisedTargetText(state) || `Target ${state.targetScore}`} · ${team2} ${state.score ?? 0}/${state.wickets ?? 0} (${overs(bowled)} ov)`,
      );
    }
    // Projections: at the current rate, and a few whole-number rates above it.
    const projected = (rpo: number) => String(Math.round((state.score ?? 0) + (rpo * left) / bpo));
    const from = Math.max(Math.ceil(crr), 4);
    return card(
      "Projected score",
      !bowled || !plannedBalls ? (
        empty(plannedBalls ? "Innings about to start" : "This match has no overs limit")
      ) : (
        <div style={{ display: "flex", gap: 12 }}>
          {[box(`At ${crr.toFixed(2)} an over`, projected(crr), true), ...[from + 1, from + 3, from + 5].slice(0, stacked ? 2 : 3).map((r) => box(`At ${r} an over`, projected(r)))]}
        </div>
      ),
      `${team1} ${state.score ?? 0}/${state.wickets ?? 0} (${overs(bowled)} ov)${left ? ` · ${left} balls left` : ""}`,
    );
  }

  const ranking = (rows: { name: string; team: string; detail: string; value: string }[], unit: string) =>
    rows.map((r, i) => (
      <div key={`${r.team}-${r.name}`} style={{ display: "flex", alignItems: "center", gap: 16, height: 58, margin: "0 -10px", padding: "0 10px", borderTop: `1px solid ${line}`, background: i === 0 ? strip : undefined, boxShadow: i === 0 ? `inset 4px 0 0 ${GOLD}` : undefined }}>
        <span style={{ width: 30, flex: "none", fontSize: 22, fontWeight: 900, color: i === 0 ? HI_INK : sub }}>{i + 1}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <Fit style={{ display: "block", fontSize: 22, lineHeight: "26px", fontWeight: 900, color: ink }}>{r.name}</Fit>
          <Fit style={{ display: "block", fontSize: 15, fontWeight: 700, color: sub }}>{[r.team, r.detail].filter(Boolean).join(" · ")}</Fit>
        </span>
        <span style={{ flex: "none", fontSize: 30, fontWeight: 900, color: i === 0 ? HI_INK : ink }}>
          {r.value} <span style={{ ...caps, fontSize: 13, color: sub }}>{unit}</span>
        </span>
      </div>
    ));

  // --- Who is batting and bowling right now ------------------------------------------
  if (kind === "crease") {
    const on = state.activePlayers;
    const same = (a: string, b?: string) => normalizeName(a) === normalizeName(b ?? "");
    const batters = [on?.striker, on?.nonStriker].filter((n): n is string => Boolean(n));
    const bowler = on?.bowler ? inn.bowling.find((b) => same(b.name, on.bowler)) : undefined;
    const stand = inn.partnerships[inn.partnerships.length - 1];
    const player = (key: string, name: string, tag: string, big: string, small: string, detail: string, first = false) => (
      <div key={key} style={{ display: "flex", alignItems: "center", gap: 16, height: 74, margin: "0 -10px", padding: "0 10px", borderTop: `1px solid ${line}`, background: first ? strip : undefined, boxShadow: first ? `inset 4px 0 0 ${GOLD}` : undefined }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <Fit style={{ display: "block", fontSize: 27, lineHeight: "32px", fontWeight: 900, color: ink }}>{name}</Fit>
          <Fit style={{ display: "block", fontSize: 16, fontWeight: 700, color: sub }}>{[tag, detail].filter(Boolean).join(" · ")}</Fit>
        </span>
        <span style={{ flex: "none", fontSize: 40, fontWeight: 900, color: HI_INK }}>
          {big} <span style={{ fontSize: 21, fontWeight: 800, color: sub }}>{small}</span>
        </span>
      </div>
    );
    return card(
      "At the crease",
      !batters.length && !on?.bowler ? (
        empty("No player names in this match")
      ) : (
        <>
          {batters.map((name, i) => {
            const b = inn.batting.find((x) => same(x.name, name));
            const detail = b?.balls ? `4s ${b.fours} · 6s ${b.sixes} · SR ${((b.runs / b.balls) * 100).toFixed(1)}` : "";
            return player(`bat${i}`, name, i === 0 && on?.striker ? "On strike" : "Batting", String(b?.runs ?? 0), `(${b?.balls ?? 0})`, detail, i === 0);
          })}
          {on?.bowler &&
            player("bowl", on.bowler, "Bowling", `${bowler?.wickets ?? 0}-${bowler?.runs ?? 0}`, `(${overs(bowler?.balls ?? 0)})`, bowler?.balls ? `Econ ${((bowler.runs * bpo) / bowler.balls).toFixed(2)}` : "")}
        </>
      ),
      `${scoreLine}${stand?.unbroken && stand.balls > 0 ? ` · Partnership ${stand.runs} (${stand.balls})` : ""}`,
    );
  }

  if (kind === "mvp") {
    const rows = rankMatchMvp(state as unknown as SnapshotLike).slice(0, 5);
    return card(
      state.winningTeam ? "Best players of the match" : "Top performers so far",
      rows.length ? ranking(rows.map((r) => ({ name: r.name, team: r.team, detail: r.summary, value: r.points.total.toFixed(1) })), "pts") : empty("Nobody has batted or bowled yet"),
    );
  }

  // --- Tournament ---------------------------------------------------------------------
  if (kind === "points") {
    const all = tournament?.points ?? [];
    const widths = stacked ? [50, 50, 50, 64, 96] : [80, 80, 80, 90, 130];
    const playing = [normalizeName(team1), normalizeName(team2)];
    // With groups: the table of the teams playing (both, when they come from different groups).
    const groupsHere = Array.from(new Set(all.filter((r) => r.group && playing.includes(normalizeName(r.team))).map((r) => r.group)));
    const rows = all
      .map((r) => ({ ...r, rank: all.filter((x) => (x.group ?? "") === (r.group ?? "")).indexOf(r) + 1 }))
      .filter((r) => !groupsHere.length || groupsHere.includes(r.group))
      .slice(0, 10);
    return card(
      groupsHere.length ? `Points table · ${groupsHere.join(" and ")}` : "Points table",
      rows.length === 0 ? (
        empty("No teams yet")
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", height: 30, color: sub, ...caps }}>
            <span style={{ flex: 1 }}>Team</span>
            {["P", "W", "L", "Pts", tournament?.test ? "R/W" : "NRR"].map((h, i) => (
              <span key={h} style={{ width: widths[i], textAlign: "right" }}>{h}</span>
            ))}
          </div>
          {rows.map((r) => {
            const here = playing.includes(normalizeName(r.team));
            return (
              <div key={r.team} style={{ display: "flex", alignItems: "center", height: rows.length > 7 ? 38 : 44, margin: "0 -10px", padding: "0 10px", borderTop: `1px solid ${line}`, background: here ? strip : undefined, boxShadow: here ? `inset 4px 0 0 ${GOLD}` : undefined, fontSize: 21, fontWeight: here ? 900 : 700, color: ink }}>
                <span style={{ width: 36, flex: "none", fontSize: 17, color: sub }}>{r.rank}</span>
                <Fit style={{ flex: 1 }}>{r.team}</Fit>
                {[r.played, r.won, r.lost, r.points, `${r.netRunRate > 0 ? "+" : ""}${r.netRunRate.toFixed(3)}`].map((v, n) => (
                  <span key={n} style={{ width: widths[n], textAlign: "right", color: n === 3 ? HI_INK : undefined, fontWeight: n === 3 ? 900 : undefined }}>{v}</span>
                ))}
              </div>
            );
          })}
        </>
      ),
    );
  }
  if (kind === "topRuns" || kind === "topWickets" || kind === "topSixes") {
    const [title, unit] = { topRuns: ["Most runs", "runs"], topWickets: ["Most wickets", "wkts"], topSixes: ["Most sixes", "sixes"] }[kind];
    const rows = tournament?.[kind] ?? [];
    return card(
      title,
      rows.length ? ranking(rows.map((r) => ({ ...r, value: String(r.value) })), unit) : empty("No finished matches yet"),
      rows.length ? "From finished matches in this tournament" : "",
    );
  }
  const big = (title: string, detail: string) => (
    <div style={{ padding: "10px 0 14px", textAlign: "center" }}>
      <div style={{ fontSize: title.length > 24 ? 34 : 46, lineHeight: 1.1, fontWeight: 900, textTransform: "uppercase", color: ink }}>{title}</div>
      {detail && <div style={{ marginTop: 8, fontSize: 24, fontWeight: 700, color: HI_INK }}>{detail}</div>}
    </div>
  );
  if (kind === "toss") {
    return card("Toss", tournament?.toss ? big(`${tournament.toss.winner} won the toss`, `and chose to ${tournament.toss.decision === "bat" ? "bat" : "bowl"} first`) : empty("The toss wasn't recorded for this match"));
  }
  return card(`${team1} v ${team2}`, big(message?.title ?? "", message?.detail ?? ""));
};

export default MatchCard;
