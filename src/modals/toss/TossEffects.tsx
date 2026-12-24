import React, { useMemo } from "react";
import { Box } from "@mui/material";
import { BOARD } from "../../utils/brand";
import { OBJECT_SIZE } from "./tossKinds";

const between = (from: number, to: number) => from + Math.random() * (to - from);

/** Floodlights sweeping the ground and dust in their light. */
export const StageLights = () => {
  const dust = useMemo(
    () => Array.from({ length: 18 }, () => ({ left: between(4, 96), size: between(2, 5), ms: between(5000, 11000), delay: between(-11000, 0) })),
    [],
  );
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {[0, 1, 2, 3].map((i) => (
        <Box
          key={i}
          sx={{
            position: "absolute",
            top: -30,
            left: ["-10%", "18%", "52%", "80%"][i],
            width: "30%",
            minWidth: 130,
            height: "95%",
            clipPath: "polygon(47% 0, 53% 0, 100% 100%, 0 100%)",
            background: "linear-gradient(180deg, rgba(255,250,225,0.3) 0%, rgba(255,250,225,0.05) 60%, transparent 100%)",
            transformOrigin: "50% 0",
            animation: `tossBeam${i % 2} ${5 + i}s ease-in-out infinite alternate`,
            "@keyframes tossBeam0": { from: { transform: "rotate(-24deg)" }, to: { transform: "rotate(12deg)" } },
            "@keyframes tossBeam1": { from: { transform: "rotate(22deg)" }, to: { transform: "rotate(-14deg)" } },
          }}
        />
      ))}
      {dust.map((mote, i) => (
        <Box
          key={i}
          style={{ left: `${mote.left}%`, width: mote.size, height: mote.size, animationDuration: `${mote.ms}ms`, animationDelay: `${mote.delay}ms` }}
          sx={{
            position: "absolute",
            bottom: 0,
            borderRadius: "50%",
            background: BOARD.goldLight,
            animationName: "tossDust",
            animationIterationCount: "infinite",
            animationTimingFunction: "linear",
            "@keyframes tossDust": {
              "0%": { transform: "translate(0, 0)", opacity: 0 },
              "20%, 70%": { opacity: 0.6 },
              "100%": { transform: "translate(30px, -85vh)", opacity: 0 },
            },
          }}
        />
      ))}
    </Box>
  );
};

/** Air rushing past: down while the thing goes up, up while it falls. */
export const SpeedLines = ({ ms }: { ms: number }) => {
  const lines = useMemo(
    () => Array.from({ length: 16 }, () => ({ left: between(2, 98), height: between(60, 170), delay: between(-400, 0) })),
    [],
  );
  return (
    <>
      {(["Up", "Down"] as const).map((way) => (
        <Box
          key={way}
          aria-hidden
          sx={{
            position: "absolute",
            inset: "-20vh 0",
            pointerEvents: "none",
            animation: `tossRush${way} ${ms}ms both`,
            "@keyframes tossRushUp": { "0%, 8%": { opacity: 0 }, "16%, 34%": { opacity: 1 }, "46%, 100%": { opacity: 0 } },
            "@keyframes tossRushDown": { "0%, 54%": { opacity: 0 }, "66%, 80%": { opacity: 1 }, "82%, 100%": { opacity: 0 } },
          }}
        >
          {lines.map((line, i) => (
            <Box
              key={i}
              style={{ left: `${line.left}%`, height: line.height, animationDelay: `${line.delay}ms` }}
              sx={{
                position: "absolute",
                top: 0,
                width: 3,
                borderRadius: 2,
                background: "linear-gradient(180deg, transparent, rgba(255,255,255,0.55), transparent)",
                animation: `tossLine 0.38s linear infinite ${way === "Down" ? "reverse" : "normal"}`,
                "@keyframes tossLine": { from: { transform: "translateY(-30vh)" }, to: { transform: "translateY(120vh)" } },
              }}
            />
          ))}
        </Box>
      ))}
    </>
  );
};

/** Everything that goes off when it lands. */
export const Boom = () => {
  const sparks = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => {
        const angle = (i / 44) * Math.PI * 2 + between(0, 0.2);
        const reach = between(130, 330);
        return {
          x: Math.cos(angle) * reach,
          y: Math.sin(angle) * reach,
          size: between(4, 11),
          ms: between(650, 1300),
          color: ["#fff6cf", BOARD.goldLight, BOARD.gold, "#ffffff"][i % 4],
        };
      }),
    [],
  );
  return (
    <>
      <Box
        sx={{
          position: "absolute",
          width: 900,
          height: 900,
          left: "calc(50% - 450px)",
          top: "calc(50% - 450px)",
          borderRadius: "50%",
          background: `repeating-conic-gradient(${BOARD.goldLight}55 0deg 9deg, transparent 9deg 24deg)`,
          maskImage: "radial-gradient(circle, #000 12%, transparent 62%)",
          WebkitMaskImage: "radial-gradient(circle, #000 12%, transparent 62%)",
          animation: "tossRays 26s linear infinite, tossAppear 0.5s ease-out",
          "@keyframes tossRays": { to: { transform: "rotate(360deg)" } },
          "@keyframes tossAppear": { from: { opacity: 0 }, to: { opacity: 1 } },
        }}
      />
      {[0, 110, 240].map((delay) => (
        <Box
          key={delay}
          sx={{
            position: "absolute",
            width: OBJECT_SIZE,
            height: OBJECT_SIZE,
            borderRadius: "50%",
            border: `10px solid ${BOARD.goldLight}`,
            opacity: 0,
            animation: `tossRing 0.9s ${delay}ms cubic-bezier(0.1, 0.7, 0.3, 1)`,
            "@keyframes tossRing": {
              "0%": { transform: "scale(0.8)", opacity: 0.95, borderWidth: "16px" },
              "100%": { transform: "scale(5)", opacity: 0, borderWidth: "1px" },
            },
          }}
        />
      ))}
      {sparks.map((spark, i) => (
        <Box
          key={i}
          style={{
            width: spark.size,
            height: spark.size,
            background: spark.color,
            animationDuration: `${spark.ms}ms`,
            ["--dx" as string]: `${spark.x}px`,
            ["--dy" as string]: `${spark.y}px`,
          }}
          sx={{
            position: "absolute",
            borderRadius: "50%",
            opacity: 0,
            boxShadow: `0 0 10px ${BOARD.gold}`,
            animationName: "tossSpark",
            animationTimingFunction: "cubic-bezier(0.1, 0.8, 0.4, 1)",
            "@keyframes tossSpark": {
              "0%": { transform: "translate(0, 0) scale(1.4)", opacity: 1 },
              "70%": { opacity: 1 },
              "100%": { transform: "translate(var(--dx), calc(var(--dy) + 60px)) scale(0.2)", opacity: 0 },
            },
          }}
        />
      ))}
    </>
  );
};

/** Paper falling over the whole screen after the bang. */
export const Confetti = () => {
  const papers = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: between(0, 100),
        width: between(6, 11),
        height: between(9, 17),
        drift: between(-70, 70),
        ms: between(2200, 4200),
        delay: between(0, 700),
        color: [BOARD.goldLight, "#ffffff", "#4fb58f", BOARD.gold, "#e2674f"][i % 5],
      })),
    [],
  );
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, zIndex: 2, overflow: "hidden", pointerEvents: "none" }}>
      {papers.map((paper, i) => (
        <Box
          key={i}
          style={{
            left: `${paper.left}%`,
            width: paper.width,
            height: paper.height,
            background: paper.color,
            animationDuration: `${paper.ms}ms`,
            animationDelay: `${paper.delay}ms`,
            ["--drift" as string]: `${paper.drift}px`,
          }}
          sx={{
            position: "absolute",
            top: -24,
            borderRadius: "2px",
            animationName: "tossPaper",
            animationTimingFunction: "cubic-bezier(0.3, 0.2, 0.7, 0.8)",
            animationFillMode: "both",
            "@keyframes tossPaper": {
              "0%": { transform: "translate3d(0, 0, 0) rotate3d(1, 0.6, 0.2, 0deg)" },
              "100%": { transform: "translate3d(var(--drift), 110vh, 0) rotate3d(1, 0.6, 0.2, 1400deg)" },
            },
          }}
        />
      ))}
    </Box>
  );
};
