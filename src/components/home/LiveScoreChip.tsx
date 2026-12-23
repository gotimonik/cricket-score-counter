import React from "react";
import { Box } from "@mui/material";
import { BOARD } from "../../utils/brand";

/**
 * The rolling score under the home page's heading. "Team 87/4 (9.0) • note":
 * the score on its own line, the note under it (beside it on wide screens).
 *
 * All the texts sit on top of each other and only one is visible, so the box
 * is always as tall as the longest: long names fit, and nothing below moves
 * when the score changes.
 */
const LiveScoreChip: React.FC<{ updates: string[]; index: number }> = ({ updates, index }) => (
  <Box
    sx={{
      width: "100%",
      maxWidth: 620,
      mb: 1.8,
      px: { xs: 2, sm: 2.5 },
      py: 1,
      minHeight: { xs: 58, sm: 46 },
      flexShrink: 0,
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      gap: 1.25,
      borderRadius: 4,
      background: "rgba(4, 18, 14, 0.5)",
      border: "1px solid rgba(241,214,138,0.35)",
    }}
  >
    <Box
      aria-hidden
      sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: "50%", bgcolor: "#ff4d4f", animation: "homePing 1.4s ease-out infinite" }}
    />
    <Box sx={{ flex: 1, minWidth: 0, display: "grid", alignItems: "center" }}>
      {updates.map((update, i) => {
        const [score, ...note] = update.split(/\s*•\s*/);
        return (
          <Box
            key={`${i}-${update}`}
            data-testid={i === index ? "live-score" : undefined}
            sx={{
              gridArea: "1 / 1",
              visibility: i === index ? "visible" : "hidden",
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: "center",
              justifyContent: "center",
              columnGap: 1.25,
              minWidth: 0,
              textAlign: "center",
              lineHeight: 1.3,
              "& > span": { minWidth: 0, maxWidth: "100%", overflowWrap: "anywhere" },
            }}
          >
            <Box component="span" sx={{ color: "#fff", fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))" }}>
              {score}
            </Box>
            {note.length > 0 && (
              <Box component="span" sx={{ color: BOARD.goldLight, fontWeight: 700, fontSize: "calc(13px * var(--app-font-scale, 1))" }}>
                {note.join(" • ")}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
    {/* Balances the dot, so the text is in the middle. */}
    <Box aria-hidden sx={{ width: 10, flexShrink: 0 }} />
  </Box>
);

export default LiveScoreChip;
