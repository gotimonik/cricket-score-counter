import React from "react";
import { Box, ButtonBase } from "@mui/material";
import { INK, softCardSx } from "./softCard";

export type MatchesView = "play" | "knockouts" | "schedule" | "results" | "practice";

/** The parts of the Matches tab, one on screen at a time, so nobody scrolls past one to reach another. */
const MatchesViews: React.FC<{ views: Array<{ value: MatchesView; label: string; count?: number }>; value: MatchesView; onChange: (view: MatchesView) => void }> = ({ views, value, onChange }) => (
  <Box role="group" aria-label="What to show" sx={{ ...softCardSx, mt: 2, p: 0.5, borderRadius: { xs: views.length > 4 ? 6 : 99, sm: 99 }, display: "grid", gridTemplateColumns: { xs: `repeat(${views.length > 4 ? 3 : views.length}, minmax(0, auto))`, sm: `repeat(${views.length}, minmax(0, auto))` }, gap: 0.25 }}>
    {views.map(({ value: v, label, count }) => {
      const on = v === value;
      return (
        <ButtonBase
          key={v}
          aria-pressed={on}
          onClick={() => onChange(v)}
          sx={{ minHeight: 42, px: { xs: 0.5, sm: 2 }, borderRadius: 99, fontFamily: "inherit", fontWeight: 700, fontSize: { xs: 13, sm: 15 }, whiteSpace: "nowrap", color: INK, background: on ? "#dcebe4" : "transparent", "&:hover": { background: on ? "#dcebe4" : "#eff5f2" }, "&.Mui-focusVisible": { outline: "3px solid #D9B45A" } }}
        >
          {label}{count ? ` (${count})` : ""}
        </ButtonBase>
      );
    })}
  </Box>
);

/** Where to start: what there is to do now. */
export const firstMatchesView = ({ toPlay, knockoutsLeft, leagueComplete, played }: { toPlay: number; knockoutsLeft: number; leagueComplete: boolean; played: number }): MatchesView =>
  toPlay > 0 ? "play" : knockoutsLeft > 0 && leagueComplete && played > 0 ? "knockouts" : played > 0 && knockoutsLeft === 0 ? "results" : "play";

export default MatchesViews;
