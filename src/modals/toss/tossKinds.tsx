import React from "react";
import { Box } from "@mui/material";
import { SportsCricket } from "@mui/icons-material";

/** What the toss is done with. Labels are translation keys. */
export type TossKindId = "gold" | "silver" | "bronze" | "bat" | "stone" | "steps";

export interface TossKind {
  id: TossKindId;
  label: string;
  /** The two sides that can be called; null for steps, where nobody calls. */
  sides: [string, string] | null;
  called: [string, string];
  results: [string, string];
  sound: "metal" | "wood" | "stone";
}

const coin = (id: TossKindId, label: string): TossKind => ({
  id,
  label,
  sides: ["Heads", "Tails"],
  called: ["{{caller}} called heads", "{{caller}} called tails"],
  results: ["It's heads", "It's tails"],
  sound: "metal",
});

export const TOSS_KINDS: TossKind[] = [
  coin("gold", "Gold coin"),
  coin("silver", "Silver coin"),
  coin("bronze", "Bronze coin"),
  {
    id: "bat",
    label: "Bat",
    sides: ["Flat", "Round"],
    called: ["{{caller}} called flat", "{{caller}} called round"],
    results: ["Flat side up", "Round side up"],
    sound: "wood",
  },
  {
    id: "stone",
    label: "Wet or dry",
    sides: ["Wet", "Dry"],
    called: ["{{caller}} called wet", "{{caller}} called dry"],
    results: ["It's wet", "It's dry"],
    sound: "stone",
  },
  { id: "steps", label: "Steps", sides: null, called: ["", ""], results: ["", ""], sound: "stone" },
];

const KIND_KEY = "csc-toss-with";

export const savedTossKind = (): TossKindId => {
  try {
    const saved = localStorage.getItem(KIND_KEY);
    return TOSS_KINDS.find((kind) => kind.id === saved)?.id ?? "gold";
  } catch {
    return "gold";
  }
};

export const saveTossKind = (id: TossKindId): void => {
  try {
    localStorage.setItem(KIND_KEY, id);
  } catch {
    // ignore storage failures
  }
};

export const OBJECT_SIZE = 176;

const METAL = {
  gold: { face: "#fffbe3 0%, #fbe7a6 16%, #D9B45A 52%, #a97c1f 86%, #7d5710 100%", rim: "#c4983a", ink: "#6b4a0c", dark: "#8a6417", light: "#e3bd5f" },
  silver: { face: "#ffffff 0%, #eef2f5 16%, #b9c3cb 52%, #7f8b95 86%, #5b6670 100%", rim: "#a3aeb7", ink: "#3c474f", dark: "#66727c", light: "#d5dde3" },
  bronze: { face: "#fff0e2 0%, #f2c09a 16%, #c07a46 52%, #8a4c22 86%, #653414 100%", rim: "#a9653a", ink: "#4f260c", dark: "#6e3a18", light: "#d9935f" },
} as const;

const Stumps = ({ size }: { size: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
    <rect x="5" y="6" width="2.6" height="16" rx="1.2" />
    <rect x="10.7" y="6" width="2.6" height="16" rx="1.2" />
    <rect x="16.4" y="6" width="2.6" height="16" rx="1.2" />
    <rect x="4.6" y="3" width="7" height="2" rx="1" />
    <rect x="12.4" y="3" width="7" height="2" rx="1" />
  </svg>
);

const BLADE = "M24 80 Q24 64 43 59 H57 Q76 64 76 80 V194 Q76 208 62 208 H38 Q24 208 24 194Z";

const Bat = ({ side, label, height = 214 }: { side: 0 | 1 | "edge"; label?: string; height?: number }) => (
  <svg viewBox="0 0 100 210" height={height} width={height * (100 / 210)} aria-hidden style={{ display: "block" }}>
    <defs>
      <linearGradient id="tossBatFlat" x1="0" x2="1">
        <stop offset="0" stopColor="#d8ac66" />
        <stop offset="0.25" stopColor="#f7e0ae" />
        <stop offset="1" stopColor="#dfb571" />
      </linearGradient>
      <linearGradient id="tossBatRound" x1="0" x2="1">
        <stop offset="0" stopColor="#b98540" />
        <stop offset="0.48" stopColor="#f6dca6" />
        <stop offset="0.52" stopColor="#c08c48" />
        <stop offset="1" stopColor="#8f6227" />
      </linearGradient>
    </defs>
    <rect x="42" y="1" width="16" height="70" rx="7" fill={side === "edge" ? "#0b211b" : "#1c5a46"} />
    <path d={BLADE} fill={side === "edge" ? "#a87637" : side === 0 ? "url(#tossBatFlat)" : "url(#tossBatRound)"} />
    {side !== "edge" && (
      <>
        {[10, 20, 30, 40, 50].map((y) => (
          <path key={y} d={`M42 ${y + 4} L58 ${y}`} stroke="#0F2E25" strokeWidth="1.6" />
        ))}
        {side === 0 ? (
          <g stroke="#c4975044" strokeWidth="1.4">
            <path d="M34 78V200M42 70V204M50 66V204M58 70V204M66 78V200" />
          </g>
        ) : (
          <path d="M50 66 V204" stroke="#fff1cf" strokeWidth="2" opacity="0.8" />
        )}
        <rect x="24" y="112" width="52" height="24" fill="#0F2E25" />
        <rect x="24" y="109" width="52" height="3" fill="#D9B45A" />
        <rect x="24" y="136" width="52" height="3" fill="#D9B45A" />
        {label && (
          <text x="50" y="129" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="900" fontFamily="inherit">
            {label}
          </text>
        )}
      </>
    )}
  </svg>
);

// Same shape upside down, so both faces fit the stone's edge.
const STONE_SHAPE = "56% 44% 44% 56% / 50%";

/** The thing in the air: two faces with real thickness between them. */
export const FlipObject = ({ kind, labels }: { kind: TossKind; labels: [string, string] }) => {
  if (kind.id === "bat") {
    const center = { position: "absolute", inset: 0, display: "grid", placeItems: "center" } as const;
    return (
      <>
        {[-6, -4, -2, 0, 2, 4, 6].map((z) => (
          <Box key={z} sx={{ ...center, transform: `translateZ(${z}px)` }}>
            <Bat side="edge" />
          </Box>
        ))}
        {/* Closes the gaps between the slices when it is seen from its edge */}
        <Box sx={{ ...center, transform: "rotateY(90deg)" }}>
          <Box sx={{ width: 13, height: 214, background: "linear-gradient(180deg, #0b211b 29%, #a87637 29%)" }} />
        </Box>
        <Box sx={{ ...center, backfaceVisibility: "hidden", transform: "translateZ(7px)" }}>
          <Bat side={0} label={labels[0]} />
        </Box>
        <Box sx={{ ...center, backfaceVisibility: "hidden", transform: "rotateY(180deg) translateZ(7px)" }}>
          <Bat side={1} label={labels[1]} />
        </Box>
      </>
    );
  }

  const isStone = kind.id === "stone";
  const metal = METAL[kind.id as keyof typeof METAL] ?? METAL.gold;
  const radius = isStone ? STONE_SHAPE : "50%";
  const inset = isStone ? "16px 0" : 0;
  const faceSx = (side: 0 | 1) => {
    const base = {
      position: "absolute",
      inset,
      borderRadius: radius,
      overflow: "hidden",
      display: "grid",
      placeItems: "center",
      alignContent: "center",
      gap: 0.25,
      backfaceVisibility: "hidden",
      transform: side === 0 ? "translateZ(8px)" : "rotateX(180deg) translateZ(8px)",
      // A glint that runs across every few seconds.
      "&::after": {
        content: '""',
        position: "absolute",
        inset: "-20%",
        background: "linear-gradient(105deg, transparent 42%, rgba(255,255,255,0.65) 50%, transparent 58%)",
        transform: "translateX(-90%)",
        animation: isStone && side === 1 ? "none" : "tossGlint 3.4s ease-in-out infinite",
        "@keyframes tossGlint": { "0%, 45%": { transform: "translateX(-90%)" }, "85%, 100%": { transform: "translateX(90%)" } },
      },
    } as const;
    if (isStone) {
      return side === 0
        ? { ...base, color: "#fff", background: "radial-gradient(circle at 30% 24%, #b9dcea 0%, #5d8194 14%, #39525f 48%, #1d2d36 100%)" }
        : { ...base, color: "#40382c", background: "radial-gradient(circle at 32% 26%, #efe6d6 0%, #cdc0aa 45%, #97886f 100%)" };
    }
    return {
      ...base,
      color: metal.ink,
      background: `radial-gradient(circle at 32% 24%, ${metal.face})`,
      boxShadow: `inset 0 0 0 7px ${metal.rim}, inset 0 0 0 9px ${metal.ink}88, inset 0 0 0 11px rgba(255,255,255,0.55), inset 0 -10px 22px ${metal.ink}66`,
      "& svg": { filter: "drop-shadow(0 1px 0 rgba(255,255,255,0.7))" },
    };
  };
  const wordSx = { fontWeight: 900, fontSize: isStone ? 26 : 20, lineHeight: 1.1 } as const;
  return (
    <>
      {[-7, -5, -3, -1, 1, 3, 5, 7].map((z) => (
        <Box
          key={z}
          sx={{
            position: "absolute",
            inset,
            borderRadius: radius,
            transform: `translateZ(${z}px)`,
            background: isStone ? "#5f5a50" : `repeating-conic-gradient(${metal.dark} 0deg 2deg, ${metal.light} 2deg 4deg)`,
          }}
        />
      ))}
      {/* Closes the gaps between the slices when it is seen from its edge */}
      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "calc(50% - 7px)",
          height: 14,
          transform: "rotateX(90deg)",
          background: isStone ? "#5f5a50" : `repeating-linear-gradient(90deg, ${metal.dark} 0 3px, ${metal.light} 3px 6px)`,
        }}
      />
      <Box sx={faceSx(0)}>
        {isStone ? (
          [[24, 62], [70, 30], [62, 74], [38, 28]].map(([x, y]) => (
            <Box
              key={x}
              sx={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: 11, height: 14, borderRadius: "50% 50% 50% 50% / 60% 60% 40% 40%", background: "radial-gradient(circle at 35% 30%, #fff, #9fd3ea 45%, #4c8fb0)" }}
            />
          ))
        ) : (
          <SportsCricket sx={{ fontSize: 68 }} />
        )}
        <Box component="span" sx={wordSx}>{labels[0]}</Box>
      </Box>
      <Box sx={faceSx(1)}>
        {isStone ? (
          [[26, 30], [72, 38], [34, 74], [66, 72], [50, 22]].map(([x, y]) => (
            <Box key={x} sx={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: 6, height: 5, borderRadius: "50%", background: "rgba(80,68,48,0.4)" }} />
          ))
        ) : (
          <Stumps size={64} />
        )}
        <Box component="span" sx={wordSx}>{labels[1]}</Box>
      </Box>
    </>
  );
};

/** A shoe from above, toe to the right. */
export const Shoe = ({ color }: { color: string }) => (
  <svg viewBox="0 0 60 28" width="100%" aria-hidden style={{ display: "block" }}>
    <path d="M8 4 Q20 1 32 5 Q48 0 56 7 Q61 14 55 21 Q46 28 32 23 Q20 27 8 24 Q1 20 1 14 Q1 7 8 4Z" fill={color} stroke="#0A1F1A" strokeWidth="1.6" />
    <ellipse cx="13" cy="14" rx="8" ry="6.5" fill="#0A1F1A" opacity="0.75" />
    <path d="M25 9V19M31 8.5V19.5M37 8V20" stroke="#0A1F1A" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/** Small picture for the list in the settings. */
export const KindPicture = ({ id }: { id: TossKindId }) => {
  if (id === "bat") return <Box sx={{ transform: "rotate(38deg)" }}><Bat side={0} height={58} /></Box>;
  if (id === "steps") {
    return (
      <Box sx={{ width: 56 }}>
        <Box sx={{ width: 36 }}><Shoe color="#F1D68A" /></Box>
        <Box sx={{ width: 36, ml: "20px", mt: 0.5, transform: "scaleX(-1)" }}><Shoe color="#fff" /></Box>
      </Box>
    );
  }
  if (id === "stone") {
    return <Box sx={{ width: 50, height: 40, borderRadius: STONE_SHAPE, background: "linear-gradient(100deg, #39525f 49%, #cdc0aa 51%)", border: "2px solid #5f5a50" }} />;
  }
  const metal = METAL[id];
  return (
    <Box sx={{ width: 46, height: 46, borderRadius: "50%", display: "grid", placeItems: "center", color: metal.ink, background: `radial-gradient(circle at 32% 24%, ${metal.face})`, boxShadow: `inset 0 0 0 3px ${metal.rim}` }}>
      <SportsCricket sx={{ fontSize: 24 }} />
    </Box>
  );
};
