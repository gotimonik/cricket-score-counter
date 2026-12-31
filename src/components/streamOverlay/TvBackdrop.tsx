import React from "react";
import { Beams, SCENE_KEYFRAMES, Specks } from "./BigMoment";

/**
 * Full-screen stage behind the score bar in TV view (/tv/:code): a floodlit
 * pitch in the Pavilion colours, the match title, and a few controls.
 *
 * It is never transparent and never a flat colour, so the public TV view
 * can't be chroma-keyed onto someone else's stream; that is what the
 * scorer's private /overlay link is for.
 */

export const TV_BASE = "#07170f";

const TV_STAGE =
  "radial-gradient(ellipse 70% 55% at 50% 38%, rgba(217,180,90,0.16) 0%, rgba(217,180,90,0) 60%)," +
  "radial-gradient(ellipse 120% 90% at 50% 110%, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 55%)," +
  "repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 7%, rgba(0,0,0,0.035) 7% 14%)," +
  "linear-gradient(180deg, #0b2a1e 0%, #123a2b 45%, #0a2318 100%)";

type Props = {
  title: string;
  subtitle: string;
  state: "live" | "result" | "waiting";
  rotated: boolean;
  /** Room for the island and the home bar, as the stage lies. */
  insets: { top: number; right: number; bottom: number; left: number };
  /** Web only: the browser's full-screen API. */
  canFullscreen: boolean;
  /** Missing on a ground's big screen: there is nowhere to go back to. */
  onClose?: () => void;
  /** The buttons go away while nobody moves the mouse. */
  fadeButtons?: boolean;
  /** Something fills the screen in front: nothing has to move behind it. */
  covered?: boolean;
  /** Sound of the sponsors' videos and jingles. */
  sponsorSound?: { on: boolean; toggle: () => void };
  onRotate: () => void;
  onFullscreen: () => void;
  /** The spoken commentary; missing = this device has no voice. */
  /** Language of the commentary. */
  lang?: { hindi: boolean; toggle: () => void };
  listen?: { on: boolean; toggle: () => void };
  /** A card is on screen: hide the title so it doesn't show around it. */
  quiet?: boolean;
  /** Narrow screen (upright phone): Rotate and Full screen show icons only. */
  compact?: boolean;
  /** A live video fills the middle: plain stage, no pitch strip. */
  hasVideo?: boolean;
};

export const iconButton: React.CSSProperties = {
  pointerEvents: "auto",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 38,
  padding: "0 14px",
  borderRadius: 99,
  border: "1px solid rgba(241,214,138,0.35)",
  background: "rgba(0,0,0,0.35)",
  color: "#F1D68A",
  font: "800 13px/1 'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  letterSpacing: 0.3,
  cursor: "pointer",
  backdropFilter: "blur(6px)",
  whiteSpace: "nowrap",
  flex: "none",
};

const IDLE_MS = 4000;
export const useIdle = (on: boolean): boolean => {
  const [idle, setIdle] = React.useState(false);
  React.useEffect(() => {
    if (!on) return undefined;
    let timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    const events = ["pointermove", "pointerdown", "keydown"];
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [on]);
  return on && idle;
};

const TvBackdrop: React.FC<Props> = ({ title, subtitle, state, rotated, insets, canFullscreen, onClose, onRotate, onFullscreen, lang, listen, quiet, compact, hasVideo, fadeButtons = false, covered = false, sponsorSound }) => {
  const idle = useIdle(fadeButtons);
  return (
  <div
    data-testid="tv-backdrop"
    style={{
      position: "fixed",
      inset: 0,
      background: TV_STAGE,
      overflow: "hidden",
      fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      color: "#fff",
      cursor: idle ? "none" : undefined,
    }}
  >
    {/* pitch strip */}
    {!hasVideo && <div
      style={{
        position: "absolute",
        left: "50%",
        top: "34%",
        width: "min(9vw, 9vh)",
        height: "34%",
        transform: "translateX(-50%) perspective(400px) rotateX(38deg)",
        borderRadius: 6,
        background: "linear-gradient(180deg, rgba(201,169,107,0.55) 0%, rgba(201,169,107,0.25) 100%)",
        boxShadow: "0 0 60px rgba(217,180,90,0.18)",
      }}
    />}
    {/* The big screen at the ground stays alive between the balls. */}
    {fadeButtons && !hasVideo && !covered && (
      <div className="cscFx">
        <style>{SCENE_KEYFRAMES}</style>
        <Beams strength={0.12} />
        <Specks size={14} count={12} />
      </div>
    )}
    {/* gold rule */}
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: "linear-gradient(90deg, transparent, #D9B45A, transparent)" }} />

    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: Math.max(insets.top, 12),
        padding: `0 ${Math.max(insets.right, 14)}px 0 ${Math.max(insets.left, 14)}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        opacity: idle ? 0 : 1,
        transition: "opacity 400ms ease",
      }}
    >
      {!onClose && <span />}
      {onClose && <button type="button" aria-label="Back to live score" data-ga-click="tv_view_close" onClick={onClose} style={iconButton}>
        <span aria-hidden style={{ fontSize: 18, lineHeight: 1 }}>‹</span> Live score
      </button>}
      <div style={{ display: "flex", gap: compact ? 6 : 8 }}>
        {sponsorSound && (
          <button
            type="button"
            data-ga-click="tv_view_sponsor_sound"
            aria-label={sponsorSound.on ? "Turn off sponsor sound" : "Turn on sponsor sound"}
            aria-pressed={sponsorSound.on}
            onClick={sponsorSound.toggle}
            style={{ ...iconButton, ...(compact ? { width: 38, padding: 0, justifyContent: "center" } : {}), ...(sponsorSound.on ? { background: "#F1D68A", color: "#0F2E25" } : {}) }}
          >
            <span aria-hidden style={{ fontSize: 16, lineHeight: 1 }}>♪</span>
            {!compact && " Sponsor sound"}
          </button>
        )}
        {lang && (
          // Shows the language it switches to.
          <button
            type="button"
            data-ga-click="tv_view_commentary_lang"
            aria-label={lang.hindi ? "Commentary in English" : "Commentary in Hindi"}
            onClick={lang.toggle}
            style={compact ? { ...iconButton, width: 38, padding: 0, justifyContent: "center" } : iconButton}
          >
            {lang.hindi ? (compact ? "EN" : "English") : compact ? "हि" : "हिन्दी"}
          </button>
        )}
        {listen && (
          <button
            type="button"
            data-ga-click="tv_view_listen"
            aria-label={listen.on ? "Stop commentary" : "Listen to commentary"}
            aria-pressed={listen.on}
            onClick={listen.toggle}
            style={{
              ...iconButton,
              ...(compact ? { width: 38, padding: 0, justifyContent: "center" } : {}),
              ...(listen.on ? { background: "#F1D68A", color: "#0F2E25" } : {}),
            }}
          >
            <svg aria-hidden viewBox="0 0 24 24" width={18} height={18} fill="currentColor">
              <path d="M3 9v6h4l5 5V4L7 9H3z" />
              {listen.on ? (
                <path d="M14 7.8v2.1a2.4 2.4 0 0 1 0 4.2v2.1a4.4 4.4 0 0 0 0-8.4zm0-4.3v2.1a6.6 6.6 0 0 1 0 12.8v2.1a8.7 8.7 0 0 0 0-17z" />
              ) : (
                <path d="M21 9.4 19.6 8 17 10.6 14.4 8 13 9.4l2.6 2.6L13 14.6l1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z" />
              )}
            </svg>
            {!compact && (listen.on ? " Commentary on" : " Listen")}
          </button>
        )}
        <button
          type="button"
          data-ga-click="tv_view_rotate"
          aria-label="Rotate"
          aria-pressed={rotated}
          onClick={onRotate}
          style={compact ? { ...iconButton, width: 38, padding: 0, justifyContent: "center" } : iconButton}
        >
          <span aria-hidden style={{ fontSize: 16, lineHeight: 1 }}>⟳</span>
          {!compact && " Rotate"}
        </button>
        {canFullscreen && (
          <button
            type="button"
            data-ga-click="tv_view_fullscreen"
            aria-label="Full screen"
            onClick={onFullscreen}
            style={compact ? { ...iconButton, width: 38, padding: 0, justifyContent: "center" } : iconButton}
          >
            <span aria-hidden style={{ fontSize: 14, lineHeight: 1 }}>⛶</span>
            {!compact && " Full screen"}
          </button>
        )}
      </div>
    </div>

    <div
      style={{
        position: "absolute",
        left: insets.left,
        right: insets.right,
        // Always under the buttons (38px), also on small phones.
        top: `max(14%, ${Math.max(insets.top, 12) + 38 + 20}px)`,
        padding: "0 6%",
        textAlign: "center",
        opacity: quiet ? 0 : 1,
        transition: "opacity 300ms ease",
      }}
    >
      <div style={{ fontSize: "clamp(10px, 1.4vmin, 15px)", fontWeight: 900, letterSpacing: "0.32em", color: "#D9B45A" }}>
        CRICKET SCORE COUNTER
      </div>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          marginTop: "1.6vmin",
          padding: "5px 12px",
          borderRadius: 99,
          fontSize: "clamp(10px, 1.5vmin, 14px)",
          fontWeight: 900,
          letterSpacing: "0.14em",
          background: state === "live" ? "#d32f2f" : "rgba(255,255,255,0.14)",
        }}
      >
        {state === "live" && <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff", animation: "cscTvPulse 1.4s ease-in-out infinite" }} />}
        {state === "live" ? "LIVE" : state === "result" ? "RESULT" : "STARTING SOON"}
      </div>
      <div
        style={{
          marginTop: "2vmin",
          fontSize: "clamp(20px, 5.4vmin, 56px)",
          fontWeight: 900,
          lineHeight: 1.08,
          textShadow: "0 4px 24px rgba(0,0,0,0.5)",
          overflowWrap: "anywhere",
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div style={{ marginTop: "1vmin", fontSize: "clamp(12px, 2.2vmin, 22px)", fontWeight: 700, color: "rgba(255,255,255,0.72)", overflowWrap: "anywhere" }}>
          {subtitle}
        </div>
      )}
    </div>
    <style>{"@keyframes cscTvPulse{0%,100%{opacity:1}50%{opacity:0.25}}"}</style>
  </div>
  );
};

export default TvBackdrop;
