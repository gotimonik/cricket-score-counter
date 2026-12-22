import type React from "react";
import { getBallsPerOver, type ScoreState } from "../../types/cricket";
import { getPlayerPerformance, type SnapshotLike } from "../../utils/matchStats";

/** Career preview from /players/squad-previews (same shape as the app's PlayerPreview). */
export interface OverlayPlayerPreview {
  playerId: string;
  name: string;
  avatarUrl?: string;
  battingStyle: string;
  bowlingStyle: string;
  matches: number;
  batting: {
    innings: number;
    runs: number;
    average: number | null;
    strikeRate: number | null;
    highest: string;
    last: string | null;
    usualDismissal: { type: string; pct: number } | null;
    favouriteZone: { zone: string; pct: number } | null;
  } | null;
  bowling: { innings: number; wickets: number; economy: number | null; best: string; last: string | null } | null;
}

interface Props {
  name: string;
  team: string;
  state: ScoreState;
  preview?: OverlayPlayerPreview;
  /** Absolute URL of the photo, when there is one. */
  photoUrl?: string;
  stacked: boolean;
  tournamentName: string;
  colors: { ink: string; sub: string; strip: string; line: string; accent: string };
}

const GOLD = "#D9B45A";
const GOLD_BAR = "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)";
const n1 = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toFixed(1));
const cell: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/**
 * Player graphic, pushed by the scorer, laid out like a sports channel's: the
 * photo fills the left end, the name is on a gold tab, today's figures are big
 * and the career runs along the bottom (only for players linked to a profile).
 */
const PlayerCard: React.FC<Props> = ({ name, team, state, preview, photoUrl, stacked, tournamentName, colors }) => {
  const { ink, sub, strip, line, accent } = colors;
  const bpo = getBallsPerOver(state.matchLengthMode);
  const perf = getPlayerPerformance(state as unknown as SnapshotLike, team, name);
  const bat = perf?.batting;
  const bowl = perf?.bowling;
  const field = perf?.fielding;
  const photo = stacked ? 190 : 250;

  const figure = (label: string, value: string, big = false) => (
    <div key={label} style={{ flex: "none", padding: stacked ? "0 13px" : "0 15px", borderLeft: `1px solid ${line}` }}>
      <div style={{ ...cell, fontSize: big ? (stacked ? 40 : 50) : stacked ? 27 : 31, lineHeight: 1.05, fontWeight: 900, color: big ? "#F1D68A" : ink }}>{value}</div>
      <div style={{ ...cell, marginTop: 3, fontSize: 13, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: sub }}>{label}</div>
    </div>
  );
  const row = (label: string, body: React.ReactNode, dark = false) => (
    <div style={{ display: "flex", alignItems: "center", minHeight: stacked ? 78 : 86, background: dark ? strip : undefined, borderTop: `1px solid ${line}` }}>
      <span style={{ flex: "none", width: stacked ? 92 : 112, boxSizing: "border-box", paddingLeft: stacked ? 18 : 24, fontSize: 14, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase", color: GOLD }}>{label}</span>
      {body}
    </div>
  );

  const today: Array<[string, string, boolean?]> = [];
  if (bat) {
    today.push([bat.out ? "Runs (balls)" : "Not out", `${bat.runs}${bat.out ? "" : "*"} (${bat.balls})`, true]);
    today.push(["4s / 6s", `${bat.fours} / ${bat.sixes}`]);
    if (bat.balls > 0) today.push(["Strike rate", ((bat.runs * 100) / bat.balls).toFixed(1)]);
  }
  if (bowl) {
    today.push(["Wickets / runs", `${bowl.wickets}/${bowl.runs}`, true]);
    today.push(["Overs", `${Math.floor(bowl.balls / bpo)}.${bowl.balls % bpo}`]);
    if (!bat && bowl.balls > 0) today.push(["Economy", ((bowl.runs * bpo) / bowl.balls).toFixed(2)]);
  }
  if (field && field.catches + field.runOuts > 0) today.push(["Fielding", `${field.catches} ct${field.runOuts ? ` · ${field.runOuts} ro` : ""}`]);

  const career: Array<[string, string]> = [];
  if (preview) {
    career.push(["Mat", String(preview.matches)]);
    if (preview.batting) {
      career.push(["Runs", String(preview.batting.runs)], ["Avg", n1(preview.batting.average)], ["SR", n1(preview.batting.strikeRate)]);
      if (!stacked) career.push(["HS", preview.batting.highest]);
    }
    if (preview.bowling && preview.bowling.wickets > 0) {
      career.push(["Wkts", String(preview.bowling.wickets)], ["Econ", preview.bowling.economy === null ? "–" : preview.bowling.economy.toFixed(2)]);
      if (!stacked) career.push(["Best", preview.bowling.best]);
    }
  }
  const careerShown = career.slice(0, stacked ? 5 : 8);
  const notes = preview?.batting
    ? [
        preview.batting.last ? `Last innings ${preview.batting.last}` : "",
        preview.batting.usualDismissal ? `Usually out ${preview.batting.usualDismissal.type.replace(/-/g, " ")} (${preview.batting.usualDismissal.pct}%)` : "",
        preview.batting.favouriteZone ? `Scores most to ${preview.batting.favouriteZone.zone.toLowerCase()} (${preview.batting.favouriteZone.pct}%)` : "",
      ].filter(Boolean)
    : [];
  const styles = [preview?.battingStyle, preview?.bowlingStyle].filter(Boolean).join(" · ");

  const face = (
    <div
      style={{
        position: "relative",
        flex: "none",
        width: photo,
        minHeight: photo,
        overflow: "hidden",
        display: "grid",
        placeItems: "center",
        background: "radial-gradient(circle at 50% 30%, #2f7a62 0%, #123a2b 60%, #0a2318 100%)",
        borderRight: `5px solid ${GOLD}`,
        color: "#F1D68A",
        fontSize: photo * 0.42,
        fontWeight: 900,
      }}
    >
      {photoUrl ? (
        <img src={photoUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 20%" }} />
      ) : (
        initials(name) || "?"
      )}
    </div>
  );
  const nameTab = (
    <div
      style={{
        ...cell,
        flex: "0 1 auto",
        boxSizing: "border-box",
        padding: stacked ? "0 34px 0 18px" : "0 54px 0 24px",
        height: 66,
        lineHeight: "66px",
        fontSize: name.length > 18 ? 32 : 40,
        fontWeight: 900,
        textTransform: "uppercase",
        background: GOLD_BAR,
        color: "#0F2E25",
        clipPath: "polygon(0 0, 100% 0, calc(100% - 26px) 100%, 0 100%)",
      }}
    >
      {name}
    </div>
  );
  const about = (
    <div style={{ flex: 1, minWidth: 0, padding: stacked ? "10px 18px" : "0 24px 0 16px", textAlign: stacked ? "left" : "right" }}>
      <div style={{ ...cell, fontSize: 21, fontWeight: 900, textTransform: "uppercase", color: "#fff" }}>{team}</div>
      <div style={{ ...cell, fontSize: 15, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>{styles || tournamentName || "cricket-score-counter.com"}</div>
    </div>
  );
  const todayRow = row(
    "Today",
    today.length ? (
      today.slice(0, stacked ? 4 : 6).map(([l, v, h]) => figure(l, v, h))
    ) : (
      <span style={{ fontSize: 22, fontWeight: 700, color: ink }}>Yet to bat or bowl</span>
    ),
  );
  const careerRow = careerShown.length > 0 && row("Career", careerShown.map(([l, v]) => figure(l, v)), true);
  const noteRow = notes.length > 0 && (
    <div style={{ ...cell, height: 40, lineHeight: "40px", padding: `0 ${stacked ? 18 : 24}px`, borderTop: `1px solid ${line}`, fontSize: 17, fontWeight: 700, color: ink }}>
      {notes.slice(0, stacked ? 1 : 3).join("  ·  ")}
    </div>
  );

  if (stacked) {
    return (
      <div>
        <div style={{ display: "flex", background: accent }}>
          {face}
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div style={{ display: "flex" }}>{nameTab}</div>
            {about}
          </div>
        </div>
        {todayRow}
        {careerRow}
        {noteRow}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "stretch" }}>
      {face}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", height: 66, background: accent }}>
          {nameTab}
          {about}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>{todayRow}</div>
        {careerRow}
        {noteRow}
      </div>
    </div>
  );
};

export default PlayerCard;
