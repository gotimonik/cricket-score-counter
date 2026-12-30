import React from "react";
import { Box, Typography } from "@mui/material";
import type { PlayoffMatchLike, PlayoffSlotPlan, PlayoffStage, PlayoffTeamLike } from "../../utils/playoffs";
import { INK, SOFT, softCardSx } from "./softCard";
import TeamName from "./TeamName";

type Plan = PlayoffSlotPlan<PlayoffTeamLike, PlayoffMatchLike & { resultText?: string }>;

const ROUNDS: Array<[PlayoffStage, string]> = [
  ["quarter_final", "Quarter-finals"],
  ["semi_final", "Semi-finals"],
  ["final", "Final"],
];

/** One semi-final only: the 1st waits in the final. */
const roundTitle = (title: string, matches: number) => (matches === 1 ? title.replace(/s$/, "") : title);

/** The knockouts round by round: columns side by side, one under the other on a phone. */
const KnockoutBracket: React.FC<{ plan: Plan[] }> = ({ plan }) => {
  const rounds = ROUNDS.map(([stage, title]) => ({ title, matches: plan.filter((p) => p.stage === stage) })).filter((r) => r.matches.length);
  if (!rounds.length) return null;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: `repeat(${rounds.length}, minmax(0, 1fr))` }, gap: { xs: 2, md: 2.5 } }}>
      {rounds.map(({ title, matches }) => (
        <Box component="section" key={title} aria-label={roundTitle(title, matches.length)} sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <Typography component="h3" sx={{ mb: 1, fontSize: 14.5, fontWeight: 700, color: SOFT }}>{roundTitle(title, matches.length)}</Typography>
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-around", gap: 1.25 }}>
            {matches.map((p) => {
              const done = p.match?.status === "completed";
              return (
                <Box key={p.slot} sx={{ ...softCardSx, px: 1.75, py: 1.25 }}>
                  {matches.length > 1 && (
                    <Typography sx={{ fontSize: 12.5, color: SOFT }}>
                      {p.label}
                      {p.match?.status === "in_progress" && <Box component="span" sx={{ ml: 1, fontWeight: 700, color: "#b3261e" }}>Live</Box>}
                    </Typography>
                  )}
                  {[{ team: p.team1, seed: p.seed1 }, { team: p.team2, seed: p.seed2 }].map(({ team, seed }) => {
                    // Tied or no result: the organizer chose who plays the next round.
                    const chosen = done && !p.match?.winnerTeamId && Boolean(team) && plan.some((n) => Boolean(n.match) && ((n.seed1 === `Winner ${p.slot}` && n.team1?.id === team?.id) || (n.seed2 === `Winner ${p.slot}` && n.team2?.id === team?.id)));
                    const won = done && Boolean(team) && p.match?.winnerTeamId === team?.id;
                    return (
                      <Typography key={seed} sx={{ py: 0.25, fontSize: 15.5, lineHeight: 1.35, overflowWrap: "anywhere", fontWeight: won || chosen ? 800 : team ? 600 : 400, color: team && (won || chosen || !done) ? INK : SOFT }}>
                        {team ? <TeamName id={team.id} name={team.name} size={22} /> : seed}
                        {chosen && <Box component="span" sx={{ ml: 0.75, fontSize: 13, fontWeight: 700, color: "#0b6f55" }}>Went through</Box>}
                        {won && <Box component="span" sx={{ ml: 0.75, fontSize: 13, fontWeight: 700, color: "#0b6f55" }}>{p.slot === "F" ? "Champions" : "Won"}</Box>}
                      </Typography>
                    );
                  })}
                  {done && p.match?.resultText && <Typography sx={{ mt: 0.25, fontSize: 13.5, lineHeight: 1.4, color: SOFT, overflowWrap: "anywhere" }}>{p.match.resultText}</Typography>}
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default KnockoutBracket;
