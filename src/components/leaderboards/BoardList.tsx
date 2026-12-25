import React from "react";
import { Box, Typography } from "@mui/material";
import { EmojiEventsRounded } from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import { scoreboardBackground } from "../home/sporty";
import InlineAd from "../InlineAd";
import PlayerAvatar from "../player/PlayerAvatar";

export interface BoardEntry {
  id: string;
  rank: number;
  name: string;
  avatarUrl?: string;
  detail: string;
  display: string;
  /** 0 to 1, next to the best one; leave out when a longer bar would mislead (economy, best bowling). */
  share?: number;
  onOpen?: () => void;
}

const MEDALS = [
  { light: "#F8E4A6", dark: "#D9B45A", step: 76 },
  { light: "#eef2f5", dark: "#aab6c0", step: 52 },
  { light: "#ecb98f", dark: "#b9743f", step: 36 },
];
const plain = { font: "inherit", color: "inherit", border: 0, m: 0 } as const;
const opens = (entry: BoardEntry) =>
  entry.onOpen ? ({ component: "button", type: "button", onClick: entry.onOpen, "data-ga-click": "leaderboard_player" } as const) : {};

/** The best three on a winners' podium: second, first, third. */
const Podium: React.FC<{ entries: BoardEntry[]; unit: string }> = ({ entries, unit }) => {
  // Read out in order of rank; only drawn as 2, 1, 3.
  const place = ["2 / 3", "1 / 2", "3 / 4"];
  return (
    <Box
      component="ol"
      aria-label="Top three"
      sx={{
        listStyle: "none",
        m: 0,
        mb: 1.5,
        p: 0,
        pt: 2.5,
        px: { xs: 0.75, sm: 3 },
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        alignItems: "end",
        gap: { xs: 0.75, sm: 2 },
        overflow: "hidden",
        borderRadius: { xs: 4, sm: 5 },
        border: "1px solid rgba(217,180,90,0.45)",
        background: `radial-gradient(60% 70% at 50% 0%, rgba(241,214,138,0.28) 0%, transparent 70%), ${scoreboardBackground}`,
      }}
    >
      {entries.map((entry, i) => {
        const medal = MEDALS[i];
        const first = i === 0;
        return (
          <Box component="li" key={entry.id} sx={{ minWidth: 0, gridColumn: place[i], gridRow: 1 }}>
            <Box {...opens(entry)} sx={{ ...plain, width: "100%", p: 0, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", background: "none", cursor: entry.onOpen ? "pointer" : "default", "&:focus-visible": { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: -3 } }}>
              {first && <EmojiEventsRounded aria-hidden sx={{ fontSize: 34, color: BOARD.goldLight }} />}
              <Box sx={{ p: "3px", borderRadius: "50%", background: `linear-gradient(160deg, ${medal.light}, ${medal.dark})`, boxShadow: first ? "0 0 26px rgba(241,214,138,0.5)" : "0 4px 12px rgba(0,0,0,0.4)" }}>
                <PlayerAvatar name={entry.name} avatarUrl={entry.avatarUrl} size={first ? 78 : 60} />
              </Box>
              <Typography component="span" sx={{ mt: 1, px: 0.25, maxWidth: "100%", overflowWrap: "anywhere", fontWeight: 900, fontStyle: "italic", lineHeight: 1.2, color: "#fff !important", fontSize: { xs: first ? 17 : 15, sm: first ? 21 : 18 } }}>{entry.name}</Typography>
              <Typography component="span" sx={{ mt: 0.4, maxWidth: "100%", overflowWrap: "anywhere", fontWeight: 900, fontStyle: "italic", lineHeight: 1.05, fontVariantNumeric: "tabular-nums", color: `${medal.light} !important`, fontSize: { xs: first ? 29 : 23, sm: first ? 38 : 30 } }}>{entry.display}</Typography>
              <Typography component="span" sx={{ fontWeight: 700, fontSize: 13, color: "#fff !important" }}>{unit}</Typography>
              <Typography component="span" sx={{ mt: 0.5, mb: 1, px: 0.25, maxWidth: "100%", overflowWrap: "break-word", fontWeight: 500, lineHeight: 1.35, color: "rgba(255,255,255,0.85) !important", fontSize: { xs: 12, sm: 13.5 } }}>{entry.detail}</Typography>
              <Box sx={{ width: "100%", height: medal.step, display: "grid", placeItems: "center", borderRadius: "10px 10px 0 0", fontWeight: 900, fontStyle: "italic", fontSize: first ? 40 : 28, lineHeight: 1, color: "rgba(20,14,2,0.75)", background: `linear-gradient(180deg, ${medal.light} 0%, ${medal.dark} 100%)` }}>{entry.rank}</Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

/** From fourth place on: rank, face, name, and a bar that shows how close they are to the best. */
const Row: React.FC<{ entry: BoardEntry; unit: string }> = ({ entry, unit }) => (
  <Box component="li">
    <Box
      {...opens(entry)}
      sx={{
        ...plain,
        width: "100%",
        boxSizing: "border-box",
        display: "grid",
        gridTemplateColumns: { xs: "26px 44px minmax(0, 1fr) auto", sm: "34px 44px minmax(0, 1fr) auto" },
        alignItems: "center",
        gap: { xs: 1, sm: 1.5 },
        px: { xs: 1.25, sm: 2 },
        py: 1.1,
        borderRadius: 3,
        textAlign: "left",
        color: BOARD.green,
        background: "#fff",
        cursor: entry.onOpen ? "pointer" : "default",
        transition: "transform 150ms ease",
        ...(entry.onOpen ? { "&:hover": { transform: "translateX(3px)" } } : {}),
        "&:focus-visible": { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: 2 },
      }}
    >
      <Box component="span" sx={{ textAlign: "center", fontWeight: 900, fontStyle: "italic", fontSize: 21, color: "#8a6a22" }}>{entry.rank}</Box>
      <PlayerAvatar name={entry.name} avatarUrl={entry.avatarUrl} size={44} />
      <Box component="span" sx={{ display: "block", minWidth: 0 }}>
        <Typography component="span" sx={{ display: "block", overflowWrap: "anywhere", fontWeight: 800, fontSize: 16, lineHeight: 1.25, color: `${BOARD.green} !important` }}>{entry.name}</Typography>
        <Typography component="span" sx={{ display: "block", overflowWrap: "break-word", fontWeight: 500, fontSize: 13.5, lineHeight: 1.4, color: "#56665f !important" }}>{entry.detail}</Typography>
        {entry.share !== undefined && (
          <Box component="span" aria-hidden sx={{ display: "block", mt: 0.6, height: 5, borderRadius: 99, background: "#e6eeea", overflow: "hidden" }}>
            <Box component="span" sx={{ display: "block", height: "100%", width: `${Math.round(Math.min(Math.max(entry.share, 0), 1) * 100)}%`, borderRadius: 99, background: "linear-gradient(90deg, #2e8534, #D9B45A)" }} />
          </Box>
        )}
      </Box>
      <Box component="span" sx={{ display: "block", textAlign: "right" }}>
        <Typography component="span" sx={{ display: "block", fontWeight: 900, fontStyle: "italic", fontSize: 23, lineHeight: 1.1, fontVariantNumeric: "tabular-nums", color: `${BOARD.green} !important` }}>{entry.display}</Typography>
        <Typography component="span" sx={{ display: "block", fontWeight: 700, fontSize: 12.5, color: "#56665f !important" }}>{unit}</Typography>
      </Box>
    </Box>
  </Box>
);

/** A whole board: the podium when there are at least three, then the rest. */
const BoardList: React.FC<{ entries: BoardEntry[]; unit: string }> = ({ entries, unit }) => {
  const podium = entries.length >= 3;
  const rest = podium ? entries.slice(3) : entries;
  return (
    <>
      {podium && <Podium entries={entries.slice(0, 3)} unit={unit} />}
      {rest.length > 0 && (
        <Box component="ol" aria-label={podium ? "Fourth place and below" : "Ranking"} sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 0.75 }}>
          {rest.map((entry, i) => (
            <React.Fragment key={entry.id}>
              <Row entry={entry} unit={unit} />
              <InlineAd as="li" index={i} count={rest.length} />
            </React.Fragment>
          ))}
        </Box>
      )}
    </>
  );
};

export default BoardList;
