import type React from "react";
import { getBallsPerOver, type ScoreState } from "../../types/cricket";
import Fit from "./Fit";
import { cutRight, HI as GOLD, HI_BAR as GOLD_BAR, HI_INK, ON_HI } from "./look";
import { fieldingText, getPlayerPerformance, type SnapshotLike } from "../../utils/matchStats";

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
  /** Only the details. */
  hidePhoto?: boolean;
  stacked: boolean;
  tournamentName: string;
  colors: { ink: string; sub: string; strip: string; line: string; accent: string };
}

const n1 = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toFixed(1));

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/**
 * Player graphic, pushed by the scorer, laid out like a sports channel's: the
 * photo in a ring at the left end (or left out), the name is on a gold tab, today's figures are big
 * and the career runs along the bottom (only for players linked to a profile).
 */
const PlayerCard: React.FC<Props> = ({ name, team, state, preview, photoUrl, hidePhoto, stacked, tournamentName, colors }) => {
  const { ink, sub, strip, line, accent } = colors;
  const bpo = getBallsPerOver(state.matchLengthMode);
  const perf = getPlayerPerformance(state as unknown as SnapshotLike, team, name);
  const bat = perf?.batting2 ?? perf?.batting;
  const bowl = perf?.bowling2 ?? perf?.bowling;
  // Test match: the latest innings in full, the first one as a figure.
  const firstBat = perf?.batting2 ? perf.batting : undefined;
  const firstBowl = perf?.bowling2 ? perf.bowling : undefined;
  const field = perf?.fielding;
  const photo = stacked ? 96 : 116;

  const figure = (label: string, value: string, big = false) => (
    <div key={label} style={{ flex: "none", padding: stacked ? "0 13px" : "0 15px", borderLeft: `1px solid ${line}` }}>
      <div style={{ fontSize: big ? (stacked ? 40 : 50) : stacked ? 27 : 31, lineHeight: 1.05, fontWeight: 900, color: big ? HI_INK : ink }}>{value}</div>
      <div style={{ marginTop: 3, fontSize: 13, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: sub }}>{label}</div>
    </div>
  );
  const row = (label: string, body: React.ReactNode, dark = false) => (
    <div style={{ display: "flex", alignItems: "center", minHeight: stacked ? 78 : 86, background: dark ? strip : undefined, borderTop: `1px solid ${line}` }}>
      <span style={{ flex: "none", width: stacked ? 92 : 112, boxSizing: "border-box", paddingLeft: stacked ? 18 : 24, fontSize: 14, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase", color: HI_INK }}>{label}</span>
      {/* As many figures as there are: the row gets smaller, nothing is left out. */}
      <Fit as="div" row style={{ flex: 1, paddingRight: 12 }}>
        {body}
      </Fit>
    </div>
  );

  const today: Array<[string, string, boolean?]> = [];
  if (bat) {
    today.push([bat.out ? "Runs (balls)" : "Not out", `${bat.runs}${bat.out ? "" : "*"} (${bat.balls})`, true]);
    today.push(["4s / 6s", `${bat.fours} / ${bat.sixes}`]);
    if (bat.balls > 0) today.push(["Strike rate", ((bat.runs * 100) / bat.balls).toFixed(1)]);
  }
  if (firstBat) today.push(["1st innings", `${firstBat.runs}${firstBat.out ? "" : "*"} (${firstBat.balls})`]);
  if (bowl) {
    today.push(["Wickets / runs", `${bowl.wickets}/${bowl.runs}`, true]);
    today.push(["Overs", `${Math.floor(bowl.balls / bpo)}.${bowl.balls % bpo}`]);
    if (!bat && bowl.balls > 0) today.push(["Economy", ((bowl.runs * bpo) / bowl.balls).toFixed(2)]);
  }
  if (firstBowl) today.push(["1st innings", `${firstBowl.wickets}/${firstBowl.runs}`]);
  if (fieldingText(field)) today.push(["Fielding", fieldingText(field)]);

  const career: Array<[string, string]> = [];
  if (preview) {
    career.push(["Mat", String(preview.matches)]);
    if (preview.batting) {
      career.push(["Runs", String(preview.batting.runs)], ["Avg", n1(preview.batting.average)], ["SR", n1(preview.batting.strikeRate)]);
      career.push(["HS", preview.batting.highest]);
    }
    if (preview.bowling && preview.bowling.wickets > 0) {
      career.push(["Wkts", String(preview.bowling.wickets)], ["Econ", preview.bowling.economy === null ? "–" : preview.bowling.economy.toFixed(2)]);
      career.push(["Best", preview.bowling.best]);
    }
  }
  const careerShown = career;
  const notes = preview?.batting
    ? [
        preview.batting.last ? `Last innings ${preview.batting.last}` : "",
        preview.batting.usualDismissal ? `Usually out ${preview.batting.usualDismissal.type.replace(/-/g, " ")} (${preview.batting.usualDismissal.pct}%)` : "",
        preview.batting.favouriteZone ? `Scores most to ${preview.batting.favouriteZone.zone.toLowerCase()} (${preview.batting.favouriteZone.pct}%)` : "",
      ].filter(Boolean)
    : [];
  const styles = [preview?.battingStyle, preview?.bowlingStyle].filter(Boolean).join(" · ");

  // Round and small: the saved photos are 256 px, bigger they look blurred.
  const face = !hidePhoto && (
    <div style={{ flex: "none", display: "grid", placeItems: "center", padding: stacked ? "12px 0 12px 16px" : "0 20px", ...(stacked ? {} : { background: strip, borderRight: `5px solid ${GOLD}` }) }}>
      <div style={{ width: photo + 6, height: photo + 6, borderRadius: "50%", background: GOLD_BAR, display: "grid", placeItems: "center" }}>
        <div
          style={{
            width: photo,
            height: photo,
            borderRadius: "50%",
            overflow: "hidden",
            display: "grid",
            placeItems: "center",
            background: `radial-gradient(circle at 50% 30%, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.2) 75%), ${accent}`,
            color: "rgba(255,255,255,0.92)",
            fontSize: photo * 0.36,
            fontWeight: 900,
          }}
        >
          {photoUrl ? <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(name) || "?"}
        </div>
      </div>
    </div>
  );
  const nameTab = (
    <Fit as="div"
      style={{
        flex: "0 1 auto",
        boxSizing: "border-box",
        padding: stacked ? "0 34px 0 18px" : "0 54px 0 24px",
        height: 66,
        lineHeight: "66px",
        fontSize: name.length > 18 ? 32 : 40,
        fontWeight: 900,
        textTransform: "uppercase",
        background: GOLD_BAR,
        color: ON_HI,
        clipPath: cutRight(26),
      }}
    >
      {name}
    </Fit>
  );
  const about = (
    <div style={{ flex: 1, minWidth: stacked ? 0 : 250, boxSizing: "border-box", padding: stacked ? "10px 18px" : "0 24px 0 16px", textAlign: stacked ? "left" : "right" }}>
      <Fit as="div" style={{ fontSize: 21, fontWeight: 900, textTransform: "uppercase", color: "#fff" }}>{team}</Fit>
      <Fit as="div" style={{ fontSize: 15, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>{styles || tournamentName || "cricket-score-counter.com"}</Fit>
    </div>
  );
  const todayRow = row(
    "Today",
    today.length ? (
      today.map(([l, v, h]) => figure(l, v, h))
    ) : (
      <span style={{ fontSize: 22, fontWeight: 700, color: ink }}>Yet to bat or bowl</span>
    ),
  );
  const careerRow = careerShown.length > 0 && row("Career", careerShown.map(([l, v]) => figure(l, v)), true);
  const noteRow = notes.length > 0 && (
    <Fit as="div" style={{ height: 40, lineHeight: "40px", padding: `0 ${stacked ? 18 : 24}px`, borderTop: `1px solid ${line}`, fontSize: 17, fontWeight: 700, color: ink }}>
      {notes.join("  ·  ")}
    </Fit>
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
