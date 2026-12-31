import React from "react";
import { iconButton, useIdle } from "./TvBackdrop";

interface Props {
  /** Missing: no sponsor has anything to play. */
  onPlay?: () => void;
  playing: boolean;
  onStop: () => void;
  scoreOff: boolean;
  /** Missing: an older server, which can't keep it. */
  onScore?: () => void;
  top: number;
  left: number;
}

/** On the big screen itself, for whoever is at that computer. They go away while nobody moves the mouse. */
const BigScreenButtons: React.FC<Props> = ({ onPlay, playing, onStop, scoreOff, onScore, top, left }) => {
  const idle = useIdle(true);
  const button: React.CSSProperties = { ...iconButton, background: "rgba(0,0,0,0.6)", pointerEvents: idle ? "none" : "auto" };
  return (
    <div data-testid="big-screen-buttons" style={{ position: "fixed", top, left, zIndex: 2, display: "flex", gap: 8, opacity: idle ? 0 : 1, transition: "opacity 400ms ease", pointerEvents: "none" }}>
      {(onPlay || playing) && (
        <button type="button" data-ga-click="big_screen_play_sponsor" onClick={playing ? onStop : onPlay} style={{ ...button, background: "#F1D68A", color: "#0F2E25" }}>
          <span aria-hidden>{playing ? "■" : "▶"}</span> {playing ? "Stop sponsor" : "Play sponsor"}
        </button>
      )}
      {onScore && (
        <button type="button" data-ga-click="big_screen_score" onClick={onScore} style={button}>
          {scoreOff ? "Show score" : "Hide score"}
        </button>
      )}
    </div>
  );
};

export default BigScreenButtons;
