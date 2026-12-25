import type React from "react";
import { useEffect, useState } from "react";
import { API_ROOT_URL } from "../../services/AuthService";
import { normalizeName, type CareerStats } from "../../utils/matchStats";
import Fit from "./Fit";
import { ACCENT, CARD_IN, FLASH_IN, HI, HI_BAR, HI_INK, ON_HI } from "./look";
import type { Moment } from "./moments";

/**
 * How each moment looks: a big animated ribbon for FOUR / SIX / WICKET and
 * milestones, and panels for the dismissed batter, the new batter and the
 * bowler. Drawn above (or below, for a bar at the top) the score bar, at
 * the bar's design width; the whole overlay is scaled as one piece.
 */

export type SquadPlayer = { name: string; playerId?: string; avatarVersion?: number };
export type Squad = { name: string; players: SquadPlayer[] };

type Colors = { ink: string; sub: string; panel: string; strip: string; line: string; accent: string };

const KEYFRAMES = `
@keyframes cscShine{0%{opacity:0;transform:translateX(-120%)}15%{opacity:1}100%{opacity:0;transform:translateX(360%)}}
@keyframes cscAccent{from{width:0}to{width:100%}}
`;

/** The dismissal red runs into the theme's own colours: a wicket is always recognised. */
const redInto = (background: string) => `linear-gradient(100deg, #b71c1c 0%, #b71c1c 22%, rgba(183,28,28,0) 62%), ${background}`;

type Flash = { bg: string; word: string; wordInk: string; ink: string; rule: string };
/** Ribbons in the theme's colours: the bigger the moment, the brighter the ribbon. */
const flashLook = (kind: string, colors: Colors): Flash => {
  if (kind === "four") return { bg: ACCENT, word: "FOUR", wordInk: "#fff", ink: "#fff", rule: HI };
  if (kind === "wicket") return { bg: redInto(colors.panel), word: "WICKET", wordInk: "#fff", ink: colors.ink, rule: HI };
  if (kind === "noBall") return { bg: redInto(ACCENT), word: "NO BALL", wordInk: "#fff", ink: "#fff", rule: HI };
  if (kind === "replay") return { bg: HI_BAR, word: "REPLAY", wordInk: ON_HI, ink: ON_HI, rule: ON_HI };
  if (kind === "freeHit") return { bg: colors.panel, word: "FREE HIT", wordInk: HI_INK, ink: colors.ink, rule: HI };
  return { bg: HI_BAR, word: kind === "six" ? "SIX" : "", wordInk: ON_HI, ink: ON_HI, rule: ON_HI };
};

// ---- Career stats for tournament squads (profile privacy is applied by the API) ----

type Career = { stats: CareerStats; playerId: string; avatarVersion: number };
const careerCache = new Map<string, Promise<CareerStats | null>>();

const fetchCareer = (playerId: string) => {
  if (!careerCache.has(playerId)) {
    careerCache.set(
      playerId,
      fetch(`${API_ROOT_URL}/api/v1/players/${encodeURIComponent(playerId)}/stats`)
        .then(async (res) => (res.ok ? (((await res.json()) as { overall?: CareerStats }).overall ?? null) : null))
        .catch(() => null),
    );
  }
  return careerCache.get(playerId)!;
};

export const findSquadPlayer = (squads: Squad[], team: string, name: string): SquadPlayer | undefined => {
  const teamKey = normalizeName(team);
  const playerKey = normalizeName(name);
  const squad = squads.find((s) => normalizeName(s.name) === teamKey);
  const inSquad = squad?.players.find((p) => normalizeName(p.name) === playerKey);
  if (inSquad || squad) return inSquad;
  // Team renamed in the scorer: fall back to a name match in either squad.
  return squads.flatMap((s) => s.players).find((p) => normalizeName(p.name) === playerKey);
};

const useCareer = (squads: Squad[], team: string, name: string): Career | null => {
  const player = findSquadPlayer(squads, team, name);
  const [career, setCareer] = useState<Career | null>(null);
  useEffect(() => {
    setCareer(null);
    if (!player?.playerId) return undefined;
    let cancelled = false;
    fetchCareer(player.playerId).then((stats) => {
      if (!cancelled && stats && stats.matches > 0) {
        setCareer({ stats, playerId: player.playerId!, avatarVersion: player.avatarVersion ?? 0 });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [player?.playerId, player?.avatarVersion]);
  return career;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const Avatar: React.FC<{ name: string; career: Career | null; size: number; accent: string }> = ({ name, career, size, accent }) => {
  const [failed, setFailed] = useState(false);
  const src =
    career && career.avatarVersion > 0 && !failed
      ? `${API_ROOT_URL}/api/v1/players/${encodeURIComponent(career.playerId)}/avatar?v=${career.avatarVersion}`
      : "";
  return (
    <div
      style={{
        width: size,
        height: size,
        flex: "none",
        borderRadius: "50%",
        overflow: "hidden",
        display: "grid",
        placeItems: "center",
        background: accent,
        color: "#fff",
        fontSize: size * 0.38,
        fontWeight: 900,
        border: "3px solid rgba(255,255,255,0.85)",
        boxSizing: "border-box",
      }}
    >
      {src ? (
        <img src={src} alt="" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        initials(name)
      )}
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string | number; colors: Colors; strong?: boolean }> = ({ label, value, colors, strong }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 64 }}>
    <span style={{ fontSize: strong ? 34 : 28, fontWeight: 900, color: colors.ink, lineHeight: 1.1 }}>{value}</span>
    <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: colors.sub }}>{label}</span>
  </div>
);

const fmt = (n: number | null | undefined, digits = 1) => (n === null || n === undefined ? "-" : n.toFixed(digits));

export const MomentView: React.FC<{ moment: Moment; colors: Colors; squads: Squad[]; stacked: boolean }> = ({
  moment,
  colors,
  squads,
  stacked,
}) => {
  // Hooks run for every moment kind (the hook rules); only the player cards use them.
  const careerName = moment.kind === "newBatter" || moment.kind === "bowler" ? moment.name : "";
  const careerTeam = moment.kind === "newBatter" || moment.kind === "bowler" ? moment.team : "";
  const career = useCareer(squads, careerTeam, careerName);

  const panel: React.CSSProperties = {
    borderRadius: 6,
    overflow: "hidden",
    background: colors.panel,
    boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
    animation: CARD_IN,
    color: colors.ink,
  };
  const header = (label: string, bg: string, right?: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: 16, height: 44, padding: "0 22px", background: bg, color: "#fff" }}>
      <span style={{ fontSize: 17, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase" }}>{label}</span>
      {right && <Fit style={{ marginLeft: "auto", fontSize: 16, fontWeight: 700, opacity: 0.9 }}>{right}</Fit>}
    </div>
  );

  // --- Flash ribbons ---------------------------------------------------------
  if (
    moment.kind === "four" ||
    moment.kind === "six" ||
    moment.kind === "wicket" ||
    moment.kind === "milestone" ||
    moment.kind === "noBall" ||
    moment.kind === "replay" ||
    moment.kind === "freeHit"
  ) {
    const look = flashLook(moment.kind, colors);
    const word = moment.kind === "milestone" ? moment.title : moment.kind === "wicket" && moment.runOut ? "RUN OUT" : look.word;
    const name = moment.kind === "milestone" ? moment.name : moment.kind === "replay" ? "Watch it again" : moment.kind === "noBall" ? `Bowler ${moment.bowler}`.trim() : moment.batter;
    const detail =
      moment.kind === "milestone"
        ? moment.detail
        : moment.kind === "wicket"
          ? moment.how
          : moment.kind === "replay"
            ? ""
            : moment.kind === "noBall"
              ? moment.detail
          : moment.kind === "freeHit"
            ? "Next ball"
            : [moment.batterLine, moment.noBall ? "off a no-ball" : "", moment.bowler ? `bowler ${moment.bowler}` : ""]
                .filter(Boolean)
                .join(" · ");
    const longWord = word.length > 8;
    // Slanted ends are a clip shape, not a skew: the text is never
    // transformed, and the entry animation finishes on "transform: none", so
    // the browser draws the resting ribbon as plain, sharp text (skewed or
    // still-animating text gets rasterised soft, worse when scaled down).
    const slant = 22;
    const cut = `calc(${slant}px * var(--csc-cut, 1))`;
    const shape = `polygon(${cut} 0, 100% 0, calc(100% - ${cut}) 100%, 0 100%)`;
    // Only white text on a dark ribbon gets a shadow; it blurs dark text.
    const shadow = (px: number) => (look.wordInk === "#fff" && look.ink !== "#0c2a1f" ? `0 ${px}px 0 rgba(0,0,0,0.28)` : "none");
    const height = stacked ? 96 : 104;
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: "6px 0 8px" }}>
        <style>{KEYFRAMES}</style>
        <div
          style={{
            position: "relative",
            width: stacked ? "100%" : "86%",
            height,
            animation: FLASH_IN,
          }}
        >
          {/* Hard drop shadow in the same shape (a blurred box-shadow would be clipped) */}
          <div style={{ position: "absolute", inset: 0, top: 6, left: 4, clipPath: shape, background: "rgba(0,0,0,0.35)" }} />
          <div
            style={{
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              clipPath: shape,
              background: look.bg,
              boxShadow: `inset 0 4px 0 ${look.rule}`,
              color: look.ink,
              display: "flex",
              alignItems: "center",
              gap: 26,
              padding: `0 ${slant + 26}px`,
              boxSizing: "border-box",
            }}
          >
            <div style={{ flex: "none", position: "relative" }}>
              <span
                style={{
                  display: "block",
                  fontSize: longWord ? 46 : stacked ? 60 : 72,
                  lineHeight: 1,
                  fontWeight: 900,
                  fontStyle: "italic",
                  letterSpacing: "0.02em",
                  textTransform: "uppercase",
                  color: look.wordInk,
                  textShadow: shadow(3),
                }}
              >
                {word}
                {moment.kind !== "milestone" && moment.kind !== "freeHit" && moment.kind !== "replay" && "!"}
              </span>
              <span
                style={{
                  position: "absolute",
                  left: 0,
                  bottom: -8,
                  height: 4,
                  borderRadius: 2,
                  background: look.rule,
                  animation: "cscAccent 520ms ease-out 260ms both",
                }}
              />
            </div>
            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              <Fit style={{ fontSize: 31, fontWeight: 900, textShadow: shadow(2) }}>{name}</Fit>
              {detail && <Fit style={{ fontSize: 20, fontWeight: 700, opacity: 0.92 }}>{detail}</Fit>}
            </div>
            <span
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: "22%",
                background: "linear-gradient(100deg,transparent,rgba(255,255,255,0.38),transparent)",
                animation: "cscShine 900ms ease-out 360ms both",
                pointerEvents: "none",
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // --- Dismissed batter ------------------------------------------------------
  if (moment.kind === "out") {
    const b = moment.batter;
    const sr = b.balls ? ((b.runs * 100) / b.balls).toFixed(1) : "-";
    return (
      <div style={{ ...panel, margin: "6px 0" }}>
        <style>{KEYFRAMES}</style>
        {header(moment.duck ? `Out · ${moment.duck}` : "Out", redInto(colors.accent), moment.team)}
        <div style={{ display: "flex", alignItems: "center", gap: 24, padding: "16px 24px" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <Fit as="div" style={{ fontSize: 32, fontWeight: 900 }}>{b.name}</Fit>
            <Fit as="div" style={{ fontSize: 19, fontWeight: 700, color: colors.sub }}>{b.dismissal}</Fit>
          </div>
          <StatBox label="Runs" value={b.runs} colors={colors} strong />
          <StatBox label="Balls" value={b.balls} colors={colors} />
          {!stacked && <StatBox label="4s" value={b.fours} colors={colors} />}
          {!stacked && <StatBox label="6s" value={b.sixes} colors={colors} />}
          <StatBox label="SR" value={sr} colors={colors} />
        </div>
        <Fit as="div" style={{ padding: "0 24px", height: 38, lineHeight: "38px", background: colors.strip, fontSize: 17, fontWeight: 700, color: colors.sub }}>
          {`Fall of wicket ${moment.fallScore}${moment.partnership ? ` · Partnership ${moment.partnership}` : ""}`}
        </Fit>
      </div>
    );
  }

  // --- New batter / bowler (career stats for linked tournament profiles) ----
  const isBatter = moment.kind === "newBatter";
  const c = career?.stats;
  const careerStats = c
    ? isBatter
      ? [
          { label: "Inns", value: c.batting.innings },
          { label: "Runs", value: c.batting.runs },
          { label: "Avg", value: fmt(c.batting.average) },
          { label: "SR", value: fmt(c.batting.strikeRate) },
          { label: "Best", value: `${c.batting.highest}${c.batting.highestNotOut ? "*" : ""}` },
          ...(stacked ? [] : [{ label: "50s", value: c.batting.fifties + c.batting.hundreds }]),
        ]
      : [
          { label: "Wkts", value: c.bowling.wickets },
          { label: "Econ", value: fmt(c.bowling.economy, 2) },
          { label: "Avg", value: fmt(c.bowling.average) },
          { label: "Best", value: c.bowling.innings ? `${c.bowling.bestWickets}/${c.bowling.bestRuns}` : "-" },
          ...(stacked ? [] : [{ label: "Inns", value: c.bowling.innings }]),
        ]
    : null;

  if (isBatter) {
    const label = `New batter · No. ${moment.position}`;
    return (
      <div style={{ ...panel, margin: "6px 0" }}>
        <style>{KEYFRAMES}</style>
        {header(label, colors.accent, moment.team)}
        <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "14px 24px" }}>
          <Avatar name={moment.name} career={career} size={76} accent={colors.accent} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <Fit as="div" style={{ fontSize: 32, fontWeight: 900 }}>{moment.name}</Fit>
            <Fit as="div" style={{ fontSize: 18, fontWeight: 700, color: colors.sub }}>
              {careerStats ? (stacked ? `${c!.matches} matches` : `Career · ${c!.matches} matches`) : `Walks in at ${moment.teamScore}`}
            </Fit>
          </div>
          {careerStats?.map((s) => <StatBox key={s.label} label={s.label} value={s.value} colors={colors} />)}
        </div>
        <Fit as="div" style={{ padding: "0 24px", height: 38, lineHeight: "38px", background: colors.strip, fontSize: 17, fontWeight: 700, color: colors.sub }}>
          {[careerStats ? `Walks in at ${moment.teamScore}` : "", moment.context].filter(Boolean).join(" · ") || moment.teamScore}
        </Fit>
      </div>
    );
  }

  // Bowler starting an over: a compact panel.
  const bowler = moment as Extract<Moment, { kind: "bowler" }>;
  return (
    <div style={{ display: "flex", justifyContent: "center", margin: "6px 0" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ ...panel, width: stacked ? "100%" : "78%", display: "flex", alignItems: "center", gap: 18, padding: "12px 22px", boxSizing: "border-box" }}>
        <Avatar name={bowler.name} career={career} size={58} accent={colors.accent} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: colors.sub }}>
            {bowler.firstOver ? "Into the attack" : "Bowling"}
          </div>
          <Fit as="div" style={{ fontSize: 28, fontWeight: 900 }}>{bowler.name}</Fit>
          <Fit as="div" style={{ fontSize: 17, fontWeight: 700, color: colors.sub }}>
            {bowler.firstOver ? "First over" : `This match ${bowler.figures} · Econ ${bowler.economy}`}
          </Fit>
        </div>
        {careerStats?.slice(0, stacked ? 3 : 4).map((s) => <StatBox key={s.label} label={s.label} value={s.value} colors={colors} />)}
      </div>
    </div>
  );
};

export default MomentView;
