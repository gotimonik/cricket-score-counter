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
 * Stream card for one player, pushed by the scorer: photo, today's figures
 * and career stats (career only for players linked to a profile).
 */
const PlayerCard: React.FC<Props> = ({ name, team, state, preview, photoUrl, stacked, tournamentName, colors }) => {
  const { ink, sub, strip, line, accent } = colors;
  const bpo = getBallsPerOver(state.matchLengthMode);
  const perf = getPlayerPerformance(state as unknown as SnapshotLike, team, name);
  const bat = perf?.batting;
  const bowl = perf?.bowling;
  const field = perf?.fielding;
  const pad = stacked ? 24 : 30;
  const photo = stacked ? 132 : 168;

  const tile = (label: string, value: string, highlight = false) => (
    <div
      key={label}
      style={{
        flex: 1,
        minWidth: 0,
        padding: "10px 8px",
        borderRadius: 12,
        textAlign: "center",
        background: highlight ? GOLD_BAR : strip,
        color: highlight ? "#0F2E25" : ink,
      }}
    >
      <div style={{ ...cell, fontSize: stacked ? 26 : 30, fontWeight: 900, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ ...cell, fontSize: 13, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.75 }}>{label}</div>
    </div>
  );
  const rowLabel = (text: string) => (
    <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, margin: "14px 0 8px" }}>{text}</div>
  );

  const today: Array<[string, string, boolean?]> = [];
  if (bat) {
    today.push(["Batting", `${bat.runs}${bat.out ? "" : "*"} (${bat.balls})`, true]);
    today.push(["4s / 6s", `${bat.fours} / ${bat.sixes}`]);
    if (bat.balls > 0) today.push(["SR", ((bat.runs * 100) / bat.balls).toFixed(1)]);
  }
  if (bowl) {
    today.push(["Bowling", `${bowl.wickets}/${bowl.runs}`, !bat]);
    today.push(["Overs", `${Math.floor(bowl.balls / bpo)}.${bowl.balls % bpo}`]);
  }
  if (field && field.catches + field.runOuts > 0) today.push(["Fielding", `${field.catches} ct${field.runOuts ? ` · ${field.runOuts} ro` : ""}`]);

  const career: Array<[string, string]> = [];
  if (preview) {
    career.push(["Matches", String(preview.matches)]);
    if (preview.batting) {
      career.push(["Runs", String(preview.batting.runs)], ["Avg", n1(preview.batting.average)], ["SR", n1(preview.batting.strikeRate)]);
      if (!stacked) career.push(["HS", preview.batting.highest]);
    }
    if (preview.bowling && preview.bowling.wickets > 0) {
      career.push(["Wkts", String(preview.bowling.wickets)], ["Econ", preview.bowling.economy === null ? "–" : preview.bowling.economy.toFixed(2)]);
      if (!stacked) career.push(["Best bowl", preview.bowling.best]);
    }
  }
  const careerShown = career.slice(0, stacked ? 4 : 7);
  const notes = preview?.batting
    ? [
        preview.batting.last ? `Last innings ${preview.batting.last}` : "",
        preview.batting.usualDismissal ? `Usually out ${preview.batting.usualDismissal.type.replace(/-/g, " ")} (${preview.batting.usualDismissal.pct}%)` : "",
        preview.batting.favouriteZone ? `Scores most to ${preview.batting.favouriteZone.zone.toLowerCase()} (${preview.batting.favouriteZone.pct}%)` : "",
      ].filter(Boolean)
    : [];
  const styles = [preview?.battingStyle, preview?.bowlingStyle].filter(Boolean).join(" · ");

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, height: 58, padding: `0 ${pad}px`, background: accent, color: "#fff" }}>
        <span style={{ ...cell, flex: 1, fontSize: 24, fontWeight: 900, letterSpacing: "0.06em", textTransform: "uppercase" }}>Player profile</span>
        <span style={{ ...cell, flex: "none", maxWidth: "45%", fontSize: 17, fontWeight: 700, opacity: 0.9 }}>
          {tournamentName || "cricket-score-counter.com"}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", gap: stacked ? 14 : 30, padding: `${stacked ? 22 : 28}px ${pad}px`, alignItems: stacked ? "center" : "flex-start" }}>
        <div style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <div style={{ width: photo + 8, height: photo + 8, borderRadius: "50%", background: GOLD_BAR, display: "grid", placeItems: "center", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
            <div
              style={{
                width: photo,
                height: photo,
                borderRadius: "50%",
                overflow: "hidden",
                display: "grid",
                placeItems: "center",
                background: "linear-gradient(135deg, #1f5443 0%, #0F2E25 100%)",
                color: "#F1D68A",
                fontSize: photo * 0.36,
                fontWeight: 900,
              }}
            >
              {photoUrl ? (
                <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                initials(name) || "?"
              )}
            </div>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0, width: stacked ? "100%" : undefined, textAlign: stacked ? "center" : "left" }}>
          <div style={{ ...cell, fontSize: stacked ? 40 : 48, fontWeight: 900, lineHeight: 1.05, color: ink, textTransform: "uppercase", letterSpacing: "0.01em" }}>{name}</div>
          <div style={{ ...cell, fontSize: 19, fontWeight: 800, color: GOLD, marginTop: 4 }}>{[team, styles].filter(Boolean).join(" · ")}</div>

          {rowLabel("Today")}
          {today.length ? (
            <div style={{ display: "flex", gap: 10 }}>{today.slice(0, stacked ? 3 : 5).map(([l, v, h]) => tile(l, v, h))}</div>
          ) : (
            <div style={{ fontSize: 19, fontWeight: 700, color: sub }}>Yet to bat or bowl</div>
          )}

          {careerShown.length > 0 && (
            <>
              {rowLabel("Career")}
              <div style={{ display: "flex", gap: 10 }}>{careerShown.map(([l, v]) => tile(l, v))}</div>
            </>
          )}
          {notes.length > 0 && (
            <div style={{ ...cell, whiteSpace: stacked ? "normal" : "nowrap", marginTop: 14, paddingTop: 12, borderTop: `1px solid ${line}`, fontSize: 17, fontWeight: 700, color: sub }}>
              {notes.join("  ·  ")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlayerCard;
