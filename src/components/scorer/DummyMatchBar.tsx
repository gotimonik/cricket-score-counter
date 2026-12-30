import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { dummyRuns } from "../../utils/dummyMatch";

export interface DummyMeter {
  /** Characters sent to the live server / that would have been saved, before compression. */
  live: number;
  liveLast: number;
  saves: number;
  saveLast: number;
}

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

/** On top of a dummy match (admins only, English only): plays by itself and shows what it costs. */
const DummyMatchBar: React.FC<{
  balls: number;
  /** A ball can be scored right now. */
  ready: boolean;
  /** Waiting for the next bowler. */
  needsBowler: boolean;
  /** While it plays, the next bowler is picked here instead of in the pop-up. */
  onPlaying: (on: boolean) => void;
  onRuns: (runs: number) => void;
  onBowler: () => void;
  meter: React.MutableRefObject<DummyMeter>;
}> = ({ balls, ready, needsBowler, onPlaying, onRuns, onBowler, meter }) => {
  const [pace, setPace] = useState<0 | 700 | 120>(0);
  const [played, setPlayed] = useState(0);
  const times = useRef<number[]>([]);
  const latest = useRef({ onRuns, onBowler });
  latest.current = { onRuns, onBowler };

  useEffect(() => {
    if (!pace || !(ready || needsBowler)) return undefined;
    const timer = window.setTimeout(() => {
      if (needsBowler) {
        latest.current.onBowler();
        return;
      }
      const start = performance.now();
      latest.current.onRuns(dummyRuns());
      setPlayed((n) => n + 1);
      // Until the new score is on the screen.
      requestAnimationFrame(() =>
        window.setTimeout(() => {
          times.current = [...times.current.slice(-19), performance.now() - start];
        }),
      );
    }, pace);
    return () => window.clearTimeout(timer);
  }, [pace, ready, needsBowler, balls]);

  useEffect(() => onPlaying(pace > 0), [pace, onPlaying]);

  // An innings or the match ended, or a question is open: the scorer goes on by hand.
  const stopped = Boolean(pace) && !ready && !needsBowler;
  const average = times.current.length ? Math.round(times.current.reduce((a, b) => a + b, 0) / times.current.length) : 0;
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
  const m = meter.current;
  const button = (label: string, value: 0 | 700 | 120) => (
    <Button
      type="button"
      size="small"
      aria-pressed={pace === value}
      onClick={() => setPace(value)}
      sx={{ minHeight: { xs: 36, sm: 40 }, px: 1.5, borderRadius: 2, textTransform: "none", fontWeight: 800, color: pace === value ? "#fff" : "#7a4b00", background: pace === value ? "#7a4b00" : "#fff", border: "1px solid #7a4b00", "&:hover": { background: pace === value ? "#7a4b00" : "#fff6df" } }}
    >
      {label}
    </Button>
  );
  return (
    <Box role="region" aria-label="Dummy match" sx={{ mx: "auto", my: 1, p: 1.25, width: "calc(100% - 16px)", maxWidth: 600, boxSizing: "border-box", borderRadius: 3, background: "#fff1cc", border: "1px dashed #7a4b00", color: "#4a2e00" }}>
      <Typography sx={{ fontWeight: 900, fontSize: 15 }}>Dummy match: nothing is saved</Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, my: 1 }}>
        {button("Play for me", 700)}
        {button("Play fast", 120)}
        {button("Stop", 0)}
      </Box>
      {stopped && <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>Waiting for you: answer the question on the screen to go on.</Typography>}
      <Typography sx={{ fontSize: 13.5, lineHeight: 1.5 }}>
        Balls played for you: {played}
        {average ? ` · a ball takes ${average} ms on this phone` : ""}
        <br />
        Live updates: last {size(m.liveLast)}, in all {size(m.live)} (before compression)
        <br />
        Saves, not sent: last {size(m.saveLast)}, in all {size(m.saves)}
        {memory ? (
          <>
            <br />
            Memory used by the page: {size(memory)}
          </>
        ) : null}
      </Typography>
    </Box>
  );
};

export default DummyMatchBar;
