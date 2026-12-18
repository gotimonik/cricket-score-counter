import type React from "react";
import { useState } from "react";
import type { TvPlayer } from "./TvCards";

/**
 * TV view: what the viewer wants on screen. "auto" plays it like a broadcast
 * (score bar, then a card, then the bar again...); anything else stays until
 * they pick again. Cards the scorer pushes still come first.
 */
export type TvPick =
  | { kind: "auto" }
  | { kind: "bar" }
  | { kind: "summary" }
  | { kind: "batting"; team: string }
  | { kind: "bowling"; team: string }
  | { kind: "partnership" }
  | { kind: "squads" }
  | { kind: "squad"; team: string }
  | { kind: "compare"; a: TvPlayer; b: TvPlayer };

export const samePick = (x: TvPick, y: TvPick) => {
  if (x.kind !== y.kind) return false;
  if ("team" in x && "team" in y) return x.team === y.team;
  if (x.kind === "compare" && y.kind === "compare")
    return x.a.name === y.a.name && x.a.team === y.a.team && x.b.name === y.b.name && x.b.team === y.b.team;
  return true;
};

type Props = {
  open: boolean;
  pick: TvPick;
  teams: string[];
  /** Team lists, for squads and the comparison (empty when the match has no players). */
  lists: { team: string; players: string[] }[];
  /** Ready-made pairs, e.g. the batters at the crease. */
  pairs: { label: string; a: TvPlayer; b: TvPlayer }[];
  hasBalls: boolean;
  rotated: boolean;
  onPick: (pick: TvPick) => void;
  onClose: () => void;
};

const FONT = "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const chip = (active: boolean): React.CSSProperties => ({
  display: "inline-flex",
  alignItems: "center",
  maxWidth: "100%",
  height: 34,
  padding: "0 14px",
  borderRadius: 99,
  border: `1px solid ${active ? "#D9B45A" : "rgba(255,255,255,0.18)"}`,
  background: active ? "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)" : "rgba(255,255,255,0.06)",
  color: active ? "#0F2E25" : "#fff",
  font: `800 13.5px/1 ${FONT}`,
  cursor: "pointer",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

const section = (title: string, children: React.ReactNode) => (
  <div role="group" aria-label={title} style={{ marginTop: 14 }}>
    <div aria-hidden style={{ font: `900 11px/1 ${FONT}`, letterSpacing: "0.16em", textTransform: "uppercase", color: "#D9B45A", marginBottom: 8 }}>{title}</div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div>
  </div>
);

const select: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  height: 36,
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.2)",
  background: "#10291f",
  color: "#fff",
  font: `700 13.5px ${FONT}`,
  padding: "0 8px",
};

const keyOf = (p: TvPlayer) => `${p.team}\u0000${p.name}`;
const fromKey = (k: string): TvPlayer | null => {
  const [team, name] = k.split("\u0000");
  return team && name ? { team, name } : null;
};

const TvMenu: React.FC<Props> = ({ open, pick, teams, lists, pairs, hasBalls, rotated, onPick, onClose }) => {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  if (!open) return null;
  const choose = (p: TvPick) => {
    onPick(p);
    onClose();
  };
  const hasPlayers = lists.some((l) => l.players.length > 0);
  const a = fromKey(first);
  const b = fromKey(second);
  const options = lists.map((l) => (
    <optgroup key={l.team} label={l.team}>
      {l.players.map((name) => (
        <option key={name} value={keyOf({ team: l.team, name })}>
          {name}
        </option>
      ))}
    </optgroup>
  ));

  return (
    <div
      role="dialog"
      aria-label="Choose what to show"
      style={{
        position: "fixed",
        top: rotated ? 60 : "calc(max(env(safe-area-inset-top), 12px) + 48px)",
        right: rotated ? 14 : "max(env(safe-area-inset-right), 14px)",
        width: "min(420px, calc(100% - 28px))",
        maxHeight: rotated ? "calc(100% - 76px)" : "calc(100% - max(env(safe-area-inset-top), 12px) - 64px)",
        overflowY: "auto",
        boxSizing: "border-box",
        padding: "14px 16px 18px",
        borderRadius: 16,
        background: "rgba(8,24,19,0.96)",
        border: "1px solid rgba(217,180,90,0.35)",
        boxShadow: "0 18px 40px rgba(0,0,0,0.5)",
        color: "#fff",
        fontFamily: FONT,
        pointerEvents: "auto",
        zIndex: 5,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ font: `900 16px/1 ${FONT}` }}>Show on screen</span>
        <button type="button" aria-label="Close" onClick={onClose} style={{ ...chip(false), width: 34, padding: 0, justifyContent: "center", fontSize: 18 }}>
          ×
        </button>
      </div>

      {section(
        "Mode",
        <>
          <button type="button" data-ga-click="tv_card_auto" style={chip(pick.kind === "auto")} onClick={() => choose({ kind: "auto" })}>
            Auto (broadcast)
          </button>
          <button type="button" data-ga-click="tv_card_bar" style={chip(pick.kind === "bar")} onClick={() => choose({ kind: "bar" })}>
            Score bar only
          </button>
        </>,
      )}

      {section(
        "Match",
        <>
          <button type="button" data-ga-click="tv_card_summary" style={chip(pick.kind === "summary")} onClick={() => choose({ kind: "summary" })}>
            Match summary
          </button>
          {hasBalls && (
            <button type="button" data-ga-click="tv_card_partnership" style={chip(pick.kind === "partnership")} onClick={() => choose({ kind: "partnership" })}>
              Partnership
            </button>
          )}
        </>,
      )}

      {section(
        "Batting",
        teams.map((team) => {
          const p: TvPick = { kind: "batting", team };
          return (
            <button key={team} type="button" data-ga-click="tv_card_batting" style={chip(samePick(pick, p))} onClick={() => choose(p)}>
              {team}
            </button>
          );
        }),
      )}
      {section(
        "Bowling",
        teams.map((team) => {
          // The bowling card of the innings this team bowled in.
          const p: TvPick = { kind: "bowling", team };
          return (
            <button key={team} type="button" data-ga-click="tv_card_bowling" style={chip(samePick(pick, p))} onClick={() => choose(p)}>
              {team}
            </button>
          );
        }),
      )}

      {hasPlayers &&
        section(
          "Squads",
          <>
            <button type="button" data-ga-click="tv_card_squads" style={chip(pick.kind === "squads")} onClick={() => choose({ kind: "squads" })}>
              Both teams
            </button>
            {lists.map((l) => {
              const p: TvPick = { kind: "squad", team: l.team };
              return (
                <button key={l.team} type="button" data-ga-click="tv_card_squad" style={chip(samePick(pick, p))} onClick={() => choose(p)}>
                  {l.team}
                </button>
              );
            })}
          </>,
        )}

      {hasPlayers &&
        section(
          "Compare players",
          <>
            {pairs.map((pair) => {
              const p: TvPick = { kind: "compare", a: pair.a, b: pair.b };
              return (
                <button key={pair.label} type="button" data-ga-click="tv_card_compare_pair" style={chip(samePick(pick, p))} onClick={() => choose(p)}>
                  {pair.label}
                </button>
              );
            })}
            <div style={{ display: "flex", gap: 8, width: "100%", alignItems: "center" }}>
              <select aria-label="First player" value={first} onChange={(e) => setFirst(e.target.value)} style={select}>
                <option value="">Player 1</option>
                {options}
              </select>
              <span style={{ font: `900 12px ${FONT}`, color: "#D9B45A" }}>VS</span>
              <select aria-label="Second player" value={second} onChange={(e) => setSecond(e.target.value)} style={select}>
                <option value="">Player 2</option>
                {options}
              </select>
            </div>
            <button
              type="button"
              data-ga-click="tv_card_compare"
              disabled={!a || !b || first === second}
              onClick={() => a && b && choose({ kind: "compare", a, b })}
              style={{ ...chip(true), opacity: !a || !b || first === second ? 0.45 : 1, cursor: !a || !b || first === second ? "default" : "pointer" }}
            >
              Compare
            </button>
          </>,
        )}
    </div>
  );
};

export default TvMenu;
