import React from "react";
import { Box } from "@mui/material";
import { BOARD } from "../../utils/brand";
import { Shoe } from "./tossKinds";

type Team = 1 | 2;
const COLORS = { 1: BOARD.goldLight, 2: "#ffffff" } as const;

/** Steps take turns, so who goes first and who wins fix the number: odd when the first one wins. */
export const stepCount = (first: Team, winner: Team) => (first === winner ? 7 : 8);
/** When each foot comes down (ms). The last one makes you wait. */
export const stepTimes = (count: number) =>
  Array.from({ length: count }, (_, i) => 350 + i * 380 + (i === count - 1 ? 600 : 0));

interface StepsWalkProps {
  team1: string;
  team2: string;
  first: Team;
  winner: Team;
  phase: "call" | "flying" | "landed";
  calm: boolean;
}

/** Two captains walk heel to toe towards each other; the last foot lands on the other's and wins. */
const StepsWalk: React.FC<StepsWalkProps> = ({ team1, team2, first, winner, phase, calm }) => {
  const count = stepCount(first, winner);
  const slots = count - 1;
  const times = stepTimes(count);
  const other: Team = first === 1 ? 2 : 1;
  const steps = Array.from({ length: count }, (_, i) => {
    const team = i % 2 === 0 ? first : other;
    const nth = Math.floor(i / 2);
    const last = i === count - 1;
    // The last foot goes on top of the other captain's latest one.
    const row = last ? Math.floor((i - 1) / 2) : nth;
    return { team, last, delay: times[i], row, slot: team === 1 ? nth : slots - 1 - nth };
  });

  return (
    <Box sx={{ width: "min(420px, calc(100% - 24px))", position: "relative", zIndex: 2, perspective: "700px" }}>
      <Box
        sx={{
          position: "relative",
          height: 150,
          borderRadius: 2,
          transform: "rotateX(38deg)",
          transformStyle: "preserve-3d",
          background: "linear-gradient(180deg, #d9be87 0%, #c3a266 100%)",
          boxShadow: "0 18px 40px rgba(0,0,0,0.45), inset 0 0 0 2px rgba(255,255,255,0.18)",
          // The two creases
          "&::before, &::after": { content: '""', position: "absolute", top: 0, bottom: 0, width: 4, background: "#fff" },
          "&::before": { left: 8 },
          "&::after": { right: 8 },
        }}
      >
        <Box sx={{ position: "absolute", top: 0, bottom: 0, left: 16, right: 16, transformStyle: "preserve-3d" }}>
          {phase === "call"
            ? ([1, 2] as const).map((team) => (
                <Box
                  key={team}
                  sx={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    width: "19%",
                    [team === 1 ? "left" : "right"]: 0,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    gap: 1.25,
                    transform: team === 2 ? "scaleX(-1)" : "none",
                    // The one who starts taps a foot.
                    "& > :first-of-type": {
                      animation: team === first && !calm ? "tossTap 0.7s ease-in-out infinite" : "none",
                      transformOrigin: "left center",
                    },
                    "@keyframes tossTap": { "0%, 100%": { transform: "scale(1)" }, "50%": { transform: "scale(1.14) rotate(-7deg)" } },
                  }}
                >
                  <Box><Shoe color={COLORS[team]} /></Box>
                  <Box><Shoe color={COLORS[team]} /></Box>
                </Box>
              ))
            : steps.map(({ team, last, delay, row, slot }, i) => (
                <Box
                  key={i}
                  sx={{
                    position: "absolute",
                    left: `${(slot * 100) / slots}%`,
                    width: `${100 / slots}%`,
                    top: `calc(50% ${row % 2 ? "+" : "-"} 28px - 14px)`,
                    zIndex: last ? 2 : 1,
                    // Its heel stays on its own side, so both feet can be seen.
                    ml: last ? `${team === 1 ? -4 : 4}%` : 0,
                  }}
                >
                  <Box
                    sx={{
                      animation: calm ? "none" : `${last ? "tossStomp" : "tossStep"} ${last ? 420 : 260}ms ${delay - (last ? 420 : 260)}ms ease-in both`,
                      "@keyframes tossStep": {
                        "0%": { transform: "translateY(-46px) scale(1.7)", opacity: 0 },
                        "40%": { opacity: 1 },
                        "100%": { transform: "translateY(0) scale(1)", opacity: 1 },
                      },
                      "@keyframes tossStomp": {
                        "0%": { transform: "translateY(-150px) scale(5) rotate(-14deg)", opacity: 0 },
                        "30%": { opacity: 1 },
                        "100%": { transform: "translateY(0) scale(1.2)", opacity: 1 },
                      },
                      transform: last ? "scale(1.2)" : "none",
                      filter: last ? `drop-shadow(0 0 8px ${BOARD.gold})` : "none",
                    }}
                  >
                    <Box sx={{ transform: team === 2 ? "scaleX(-1)" : "none" }}>
                      <Shoe color={COLORS[team]} />
                    </Box>
                  </Box>
                </Box>
              ))}
        </Box>
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, mt: 0.5, fontWeight: 800, fontSize: 14, lineHeight: 1.3 }}>
        <Box sx={{ flex: 1, minWidth: 0, color: COLORS[1], overflowWrap: "anywhere" }}>{team1}</Box>
        <Box sx={{ flex: 1, minWidth: 0, color: COLORS[2], textAlign: "right", overflowWrap: "anywhere" }}>{team2}</Box>
      </Box>
    </Box>
  );
};

export default StepsWalk;
