import type React from "react";
import { getBallsPerOver, type ScoreState } from "../../types/cricket";
import { battingLines, bowlingLines, extractInnings, getPlayerPerformance, normalizeName, type PlayerMatchPerformance, type SnapshotLike } from "../../utils/matchStats";
import type { OverlayPlayerPreview } from "./PlayerCard";
import type { Squad } from "./MomentView";
import CardHeader from "./CardHeader";
import Fit from "./Fit";
import { ACCENT, HI as GOLD, HI_BAR as GOLD_BAR, HI_INK as GOLD_INK, ON_HI } from "./look";

/**
 * Extra cards for the TV view (/tv/:code): both squads together, one team's
 * squad with today's figures, and a two-player comparison. Same design
 * pixels and colours as the stream overlay's other cards.
 */

export type TvPlayer = { name: string; team: string };
type Colors = { ink: string; sub: string; strip: string; line: string; accent: string };


/**
 * Everyone in each team: the scorer's roster (else the tournament squad)
 * and anyone who has batted, bowled or fielded, in that order, once each.
 */
export const teamLists = (state: ScoreState, squads: Squad[]): { team: string; players: string[] }[] => {
  const innings = extractInnings(state as unknown as SnapshotLike);
  return (state.teams ?? []).slice(0, 2).filter(Boolean).map((team) => {
    const key = normalizeName(team);
    const seen = new Set<string>();
    const players: string[] = [];
    const add = (name: string | undefined) => {
      const n = (name ?? "").trim();
      if (n && !seen.has(normalizeName(n))) {
        seen.add(normalizeName(n));
        players.push(n);
      }
    };
    const rosterKey = Object.keys(state.playerRosterByTeam ?? {}).find((k) => normalizeName(k) === key);
    const playing = rosterKey ? state.playerRosterByTeam?.[rosterKey] ?? [] : [];
    // The team picked for this match; the whole squad only until that's known.
    if (playing.length) playing.forEach(add);
    else squads.find((s) => normalizeName(s.name) === key)?.players.forEach((p) => add(p.name));
    innings.forEach((inn) => {
      if (normalizeName(inn.battingTeam) === key) [...inn.batting].sort((a, b) => a.position - b.position).forEach((b) => add(b.name));
      if (normalizeName(inn.bowlingTeam) === key) {
        inn.bowling.forEach((b) => add(b.name));
        inn.fielding.forEach((f) => add(f.name));
      }
    });
    return { team, players };
  });
};

const header = (title: string, right: string, colors: Colors, pad: number) => (
  <CardHeader title={title} right={right} background={colors.accent} pad={pad} />
);

/** Both innings of a Test match added up. */
const wholeMatch = (p: PlayerMatchPerformance | null): PlayerMatchPerformance | null => {
  if (!p) return p;
  const { batting: b, batting2: b2, bowling: w, bowling2: w2 } = p;
  return {
    ...p,
    batting: b && b2 ? { ...b, runs: b.runs + b2.runs, balls: b.balls + b2.balls, fours: b.fours + b2.fours, sixes: b.sixes + b2.sixes } : b,
    bowling: w && w2 ? { ...w, wickets: w.wickets + w2.wickets, runs: w.runs + w2.runs, balls: w.balls + w2.balls } : w,
  };
};

type Figures = { bat: string; bowl: string; atCrease: boolean; out: boolean; dnb: boolean };

const figuresFor = (state: ScoreState, team: string, name: string): Figures => {
  const perf = getPlayerPerformance(state as unknown as SnapshotLike, team, name);
  const bpo = getBallsPerOver(state.matchLengthMode);
  const batting = state.targetScore > 0 ? state.teams?.[1] : state.teams?.[0];
  const atCrease =
    !state.winningTeam &&
    normalizeName(batting) === normalizeName(team) &&
    [state.activePlayers?.striker, state.activePlayers?.nonStriker].some((n) => normalizeName(n) === normalizeName(name));
  // Test match: out or not in the innings being played.
  const bat = perf?.batting2 ?? perf?.batting;
  return {
    bat: perf ? battingLines(perf).map((b) => `${b.runs}${b.out ? "" : "*"} (${b.balls})`).join(" & ") : "",
    bowl: perf ? bowlingLines(perf).map((b) => `${b.wickets}-${b.runs} (${Math.floor(b.balls / bpo)}.${b.balls % bpo})`).join(" & ") : "",
    atCrease,
    out: Boolean(bat?.out),
    dnb: !perf?.batting,
  };
};

const creaseDot = <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: "50%", background: GOLD, marginRight: 10, flex: "none" }} />;

// --- Both squads, side by side -----------------------------------------------

export const SquadsCard: React.FC<{ state: ScoreState; squads: Squad[]; stacked: boolean; tournamentName: string; colors: Colors }> = ({
  state,
  squads,
  stacked,
  tournamentName,
  colors,
}) => {
  const { ink, sub, line, strip } = colors;
  const pad = stacked ? 20 : 30;
  const lists = teamLists(state, squads);
  // Side by side on a wide screen; one above the other on an upright one,
  // with bigger rows.
  const rows = stacked ? 0 : Math.max(...lists.map((l) => l.players.length), 1);
  const rowH = stacked ? 44 : 38;
  const font = stacked ? 23 : 19;
  return (
    <div>
      {header("Squads", tournamentName || "cricket-score-counter.com", colors, pad)}
      <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", gap: stacked ? 18 : 30, padding: `12px ${pad}px 16px` }}>
        {lists.map(({ team, players }) => (
          <div key={team} style={{ flex: 1, minWidth: 0 }}>
            <Fit as="div" style={{ height: 44, lineHeight: "44px", fontSize: stacked ? 26 : 24, fontWeight: 900, color: GOLD_INK, textTransform: "uppercase", borderBottom: `2px solid ${GOLD}` }}>
              {team}
            </Fit>
            {Array.from({ length: rows || players.length }, (_, i) => {
              const name = players[i];
              const f = name ? figuresFor(state, team, name) : null;
              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    height: rowH,
                    borderBottom: `1px solid ${line}`,
                    fontSize: font,
                    fontWeight: f?.atCrease ? 900 : 700,
                    color: f?.out ? sub : ink,
                    background: f?.atCrease ? strip : undefined,
                  }}
                >
                  <span style={{ width: 28, flex: "none", color: sub, fontSize: 14, fontWeight: 800, textAlign: "right" }}>{name ? i + 1 : ""}</span>
                  {f?.atCrease && creaseDot}
                  <Fit style={{ flex: 1 }}>{name ?? ""}</Fit>
                  {f && (f.bat || f.bowl) && (
                    <Fit style={{ flex: "none", maxWidth: "45%", fontSize: stacked ? 19 : 16, fontWeight: 800, color: f.atCrease ? GOLD_INK : sub }}>
                      {[f.bat, f.bowl].filter(Boolean).join(" · ")}
                    </Fit>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

// --- One team's squad ---------------------------------------------------------

export const TeamSquadCard: React.FC<{ state: ScoreState; squads: Squad[]; team: string; stacked: boolean; colors: Colors }> = ({
  state,
  squads,
  team,
  stacked,
  colors,
}) => {
  const { ink, sub, line, strip } = colors;
  const pad = stacked ? 22 : 30;
  const players = teamLists(state, squads).find((l) => normalizeName(l.team) === normalizeName(team))?.players ?? [];
  const opponent = (state.teams ?? []).find((t) => normalizeName(t) !== normalizeName(team)) ?? "";
  const widths = stacked ? [120, 130] : [190, 200];
  return (
    <div>
      {header(`${team} · Squad`, opponent ? `v ${opponent}` : "", colors, pad)}
      <div style={{ padding: `8px ${pad}px 14px` }}>
        <div style={{ display: "flex", height: 34, alignItems: "center", fontSize: 15, fontWeight: 800, letterSpacing: "0.06em", color: sub, textTransform: "uppercase" }}>
          <Fit style={{ flex: 1 }}>Player</Fit>
          <span style={{ width: widths[0], textAlign: "right" }}>Batting</span>
          <span style={{ width: widths[1], textAlign: "right" }}>Bowling</span>
        </div>
        {players.length === 0 && (
          <div style={{ height: 44, lineHeight: "44px", borderTop: `1px solid ${line}`, fontSize: 20, fontWeight: 700, color: sub }}>No players listed for this team</div>
        )}
        {players.map((name, i) => {
          const f = figuresFor(state, team, name);
          return (
            <div
              key={name}
              style={{
                display: "flex",
                alignItems: "center",
                height: stacked ? 40 : 42,
                borderTop: `1px solid ${line}`,
                fontSize: stacked ? 19 : 21,
                fontWeight: f.atCrease ? 900 : 700,
                color: f.out ? sub : ink,
                background: f.atCrease ? strip : undefined,
              }}
            >
              <span style={{ width: 32, flex: "none", color: sub, fontSize: 15, fontWeight: 800 }}>{i + 1}</span>
              {f.atCrease && creaseDot}
              <Fit style={{ flex: 1 }}>{name}</Fit>
              <Fit style={{ width: widths[0], textAlign: "right", color: f.atCrease ? GOLD_INK : f.dnb ? sub : ink }}>{f.bat || "–"}</Fit>
              <Fit style={{ width: widths[1], textAlign: "right", color: f.bowl ? ink : sub }}>{f.bowl || "–"}</Fit>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- Player comparison --------------------------------------------------------

type Row = { label: string; a: number | null; b: number | null; show: (v: number | null) => string; better?: "high" | "low" };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export const CompareCard: React.FC<{
  state: ScoreState;
  a: TvPlayer;
  b: TvPlayer;
  previewOf: (p: TvPlayer) => OverlayPlayerPreview | undefined;
  photoOf: (p: TvPlayer) => string | undefined;
  /** Only the names and figures. */
  hidePhoto?: boolean;
  stacked: boolean;
  tournamentName: string;
  colors: Colors;
}> = ({ state, a, b, previewOf, photoOf, hidePhoto, stacked, tournamentName, colors }) => {
  const { ink, sub, line, strip } = colors;
  const pad = stacked ? 20 : 30;
  const bpo = getBallsPerOver(state.matchLengthMode);
  const pa = wholeMatch(getPlayerPerformance(state as unknown as SnapshotLike, a.team, a.name));
  const pb = wholeMatch(getPlayerPerformance(state as unknown as SnapshotLike, b.team, b.name));
  const ca = previewOf(a);
  const cb = previewOf(b);
  const int = (v: number | null) => (v === null ? "–" : String(v));
  const dec = (d: number) => (v: number | null) => (v === null ? "–" : v.toFixed(d));
  const sr = (p: typeof pa) => (p?.batting && p.batting.balls > 0 ? (p.batting.runs * 100) / p.batting.balls : null);
  const econ = (p: typeof pa) => (p?.bowling && p.bowling.balls > 0 ? (p.bowling.runs * bpo) / p.bowling.balls : null);

  const today = ([
    { label: "Runs", a: pa?.batting?.runs ?? null, b: pb?.batting?.runs ?? null, show: int, better: "high" },
    { label: "Balls faced", a: pa?.batting?.balls ?? null, b: pb?.batting?.balls ?? null, show: int },
    { label: "Strike rate", a: sr(pa), b: sr(pb), show: dec(1), better: "high" },
    { label: "4s", a: pa?.batting?.fours ?? null, b: pb?.batting?.fours ?? null, show: int, better: "high" },
    { label: "6s", a: pa?.batting?.sixes ?? null, b: pb?.batting?.sixes ?? null, show: int, better: "high" },
    { label: "Wickets", a: pa?.bowling?.wickets ?? null, b: pb?.bowling?.wickets ?? null, show: int, better: "high" },
    { label: "Economy", a: econ(pa), b: econ(pb), show: dec(2), better: "low" },
  ] as Row[]).filter((r) => r.a !== null || r.b !== null);
  const career = ([
    { label: "Matches", a: ca?.matches ?? null, b: cb?.matches ?? null, show: int, better: "high" },
    { label: "Career runs", a: ca?.batting?.runs ?? null, b: cb?.batting?.runs ?? null, show: int, better: "high" },
    { label: "Bat average", a: ca?.batting?.average ?? null, b: cb?.batting?.average ?? null, show: dec(1), better: "high" },
    { label: "Bat strike rate", a: ca?.batting?.strikeRate ?? null, b: cb?.batting?.strikeRate ?? null, show: dec(1), better: "high" },
    { label: "Career wickets", a: ca?.bowling?.wickets ?? null, b: cb?.bowling?.wickets ?? null, show: int, better: "high" },
    { label: "Bowl economy", a: ca?.bowling?.economy ?? null, b: cb?.bowling?.economy ?? null, show: dec(2), better: "low" },
  ] as Row[]).filter((r) => r.a !== null || r.b !== null);

  const photo = stacked ? 84 : 104;
  const face = (p: TvPlayer, align: "left" | "right") => {
    const url = photoOf(p);
    return (
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: align === "left" ? "row" : "row-reverse", alignItems: "center", gap: stacked ? 12 : 18 }}>
        {!hidePhoto && <div style={{ flex: "none", width: photo + 6, height: photo + 6, borderRadius: "50%", background: GOLD_BAR, display: "grid", placeItems: "center" }}>
          <div
            style={{
              width: photo,
              height: photo,
              borderRadius: "50%",
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              background: ACCENT,
              color: GOLD,
              fontSize: photo * 0.36,
              fontWeight: 900,
            }}
          >
            {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(p.name) || "?"}
          </div>
        </div>}
        <div style={{ minWidth: 0, textAlign: align }}>
          <Fit as="div" lines={2} style={{ fontSize: stacked ? 24 : 32, fontWeight: 900, color: ink, textTransform: "uppercase", lineHeight: 1.05 }}>{p.name}</Fit>
          <Fit as="div" style={{ fontSize: stacked ? 15 : 18, fontWeight: 800, color: GOLD_INK }}>{p.team}</Fit>
        </div>
      </div>
    );
  };

  const block = (title: string, rows: Row[]) =>
    rows.length === 0 ? null : (
      <div style={{ padding: `4px ${pad}px 8px` }}>
        <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD_INK, textAlign: "center", margin: "10px 0 6px" }}>{title}</div>
        {rows.map((r) => {
          const both = r.a !== null && r.b !== null && Boolean(r.better) && r.a !== r.b;
          const aWins = both && (r.better === "high" ? (r.a as number) > (r.b as number) : (r.a as number) < (r.b as number));
          const bWins = both && !aWins;
          const value = (v: number | null, win: boolean, align: "left" | "right") => (
            <span style={{ flex: 1, display: "flex", justifyContent: align === "left" ? "flex-start" : "flex-end" }}>
              <span
                style={{
                  minWidth: 64,
                  padding: "2px 12px",
                  borderRadius: 99,
                  textAlign: "center",
                  fontWeight: 900,
                  fontVariantNumeric: "tabular-nums",
                  background: win ? GOLD_BAR : "transparent",
                  color: win ? ON_HI : v === null ? sub : ink,
                }}
              >
                {r.show(v)}
              </span>
            </span>
          );
          return (
            <div key={r.label} style={{ display: "flex", alignItems: "center", height: stacked ? 36 : 40, borderTop: `1px solid ${line}`, fontSize: stacked ? 19 : 22 }}>
              {value(r.a, aWins, "left")}
              <Fit style={{ flex: "none", width: stacked ? 160 : 220, textAlign: "center", fontSize: stacked ? 14 : 16, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: sub }}>
                {r.label}
              </Fit>
              {value(r.b, bWins, "right")}
            </div>
          );
        })}
      </div>
    );

  return (
    <div>
      {header("Head to head", tournamentName || "cricket-score-counter.com", colors, pad)}
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: `${stacked ? 16 : 20}px ${pad}px 8px` }}>
        {face(a, "left")}
        <span style={{ flex: "none", width: stacked ? 46 : 58, height: stacked ? 46 : 58, borderRadius: "50%", display: "grid", placeItems: "center", background: strip, color: GOLD_INK, fontSize: stacked ? 17 : 21, fontWeight: 900 }}>
          VS
        </span>
        {face(b, "right")}
      </div>
      {block("Today", today)}
      {block("Career", career)}
      {today.length === 0 && career.length === 0 && (
        <div style={{ padding: `10px ${pad}px 20px`, textAlign: "center", fontSize: 19, fontWeight: 700, color: sub }}>Neither player has batted or bowled yet</div>
      )}
    </div>
  );
};
