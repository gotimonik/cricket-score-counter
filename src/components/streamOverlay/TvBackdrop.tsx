import type React from "react";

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
  /** Web only: the browser's full-screen API. */
  canFullscreen: boolean;
  onClose: () => void;
  onRotate: () => void;
  onFullscreen: () => void;
  /** A card is on screen: hide the title so it doesn't show around it. */
  quiet?: boolean;
  cardsOpen?: boolean;
  /** Opens the "Show on screen" menu. */
  onCards?: () => void;
  /** Narrow screen (upright phone): Rotate and Full screen show icons only. */
  compact?: boolean;
};

const iconButton: React.CSSProperties = {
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

const TvBackdrop: React.FC<Props> = ({ title, subtitle, state, rotated, canFullscreen, onClose, onRotate, onFullscreen, quiet, cardsOpen, onCards, compact }) => (
  <div
    data-testid="tv-backdrop"
    style={{
      position: "fixed",
      inset: 0,
      background: TV_STAGE,
      overflow: "hidden",
      fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      color: "#fff",
    }}
  >
    {/* pitch strip */}
    <div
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
    />
    {/* gold rule */}
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: "linear-gradient(90deg, transparent, #D9B45A, transparent)" }} />

    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: "max(env(safe-area-inset-top), 12px)",
        padding: "0 max(env(safe-area-inset-left), 14px) 0 max(env(safe-area-inset-right), 14px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
      }}
    >
      <button type="button" aria-label="Back to live score" data-ga-click="tv_view_close" onClick={onClose} style={iconButton}>
        <span aria-hidden style={{ fontSize: 18, lineHeight: 1 }}>‹</span> Live score
      </button>
      <div style={{ display: "flex", gap: 8 }}>
        {onCards && (
          <button
            type="button"
            data-ga-click="tv_view_cards"
            aria-expanded={Boolean(cardsOpen)}
            onClick={onCards}
            style={{ ...iconButton, ...(cardsOpen ? { background: "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)", color: "#0F2E25" } : {}) }}
          >
            <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>▦</span> Cards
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
        left: 0,
        right: 0,
        top: "14%",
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
          // Up to two lines (long team names on an upright phone).
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div style={{ marginTop: "1vmin", fontSize: "clamp(12px, 2.2vmin, 22px)", fontWeight: 700, color: "rgba(255,255,255,0.72)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {subtitle}
        </div>
      )}
    </div>
    <style>{"@keyframes cscTvPulse{0%,100%{opacity:1}50%{opacity:0.25}}"}</style>
  </div>
);

export default TvBackdrop;
