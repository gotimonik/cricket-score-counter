// How each ground is dressed: roof, walls, seats and team colours. What is not
// written down here is picked from the ground's name, always the same way.
import type { CricketGround } from "../../content/grounds";

export interface GroundLook {
  seed: number;
  /** Folded cloth, a flat sheet held by masts, or a row of low arches. */
  roof: "cloth" | "plate" | "arch";
  outside: "columns" | "fins" | "brace";
  wall: string;
  glow: string;
  accent: string;
  towers: number;
  seat: (t: number, height: number, tier: number, bay: number, rnd: () => number) => string;
  mapSeat: string;
  sign: string;
  signText: string;
  pavilion: string;
  pavilionTrim: string;
  pavilionRoof: string;
  /** Tall buildings in the city around it. */
  tall: boolean;
  land: string;
  stone: string;
  /** White clothes, as in a Test match. */
  whites: boolean;
  fielders: string;
  batters: string;
}

type Pattern = "plain" | "blocks" | "wave" | "rows" | "mix";

interface Choice {
  roof?: GroundLook["roof"];
  outside?: GroundLook["outside"];
  wall?: string;
  accent?: string;
  seats?: string[];
  pattern?: Pattern;
  towers?: number;
  pavilion?: string;
  pavilionRoof?: string;
  stone?: string;
  land?: string;
}

const CHOICES: { [slug: string]: Choice } = {
  "eden-gardens": { roof: "plate", seats: ["#2f5fae", "#f2c230", "#d8503c"], pattern: "blocks", accent: "#5b2d86" },
  "wankhede-stadium": { roof: "cloth", seats: ["#2f6fc0", "#e8eef4"], pattern: "rows", accent: "#1f4f9e" },
  "m-chinnaswamy-stadium": { roof: "plate", seats: ["#c8323c", "#e9b23a"], pattern: "blocks", accent: "#b3202c" },
  "ma-chidambaram-stadium": { roof: "cloth", seats: ["#f2c12e", "#e9a21c"], pattern: "plain", accent: "#1f4f9e" },
  "hpca-stadium-dharamsala": { seats: ["#c23a44", "#e8b53a", "#2f6fc0"], pattern: "blocks", accent: "#b3202c", land: "#58763f" },
  "sawai-mansingh-stadium": { seats: ["#e06a96", "#f3c3d2"], pattern: "blocks", accent: "#c23f73", wall: "#d99a84", stone: "#c98a68" },
  "arun-jaitley-stadium": { stone: "#a5836a", seats: ["#2b57ac", "#d8433a"], pattern: "wave" },
  "barabati-stadium": { stone: "#9a7f66" },
  "shrimant-madhavrao-scindia-stadium": { stone: "#c0925f" },
  "ekana-cricket-stadium": { roof: "cloth", outside: "brace", seats: ["#2f63c4", "#3fb6c9"], pattern: "wave" },
  "dy-patil-stadium": { roof: "cloth", outside: "brace", seats: ["#3568b8", "#7fb0e0"], pattern: "rows" },
  "mca-stadium-pune": { roof: "cloth", seats: ["#2f7ab5", "#f0a030"], pattern: "wave" },
  "melbourne-cricket-ground": { roof: "plate", outside: "columns", seats: ["#5b7390", "#46607f"], pattern: "plain", towers: 6, wall: "#c5cbd0", accent: "#1d3c6a" },
  "sydney-cricket-ground": { roof: "plate", seats: ["#2f7a56", "#3f8f68"], pattern: "plain", towers: 6, accent: "#1f5c40", pavilion: "#e9e2cf", pavilionRoof: "#3d7a5c" },
  "adelaide-oval": { roof: "arch", seats: ["#35507a", "#c23a44"], pattern: "rows", accent: "#a8323a" },
  "the-gabba": { roof: "plate", seats: ["#8a2f55", "#d8a03a", "#3f6fb0", "#e8e4da", "#5a9a6a"], pattern: "mix", towers: 6 },
  "perth-stadium": { roof: "cloth", outside: "fins", wall: "#8f6f50", accent: "#b98a55", seats: ["#4a5160", "#6b7383"], pattern: "plain" },
  "eden-park": { roof: "plate", seats: ["#34383f", "#5a616b"], pattern: "blocks", accent: "#1d1d1f" },
  "basin-reserve": { pavilion: "#ece5d2", pavilionRoof: "#a8453a" },
  "hagley-oval": { pavilion: "#ffffff", pavilionRoof: "#eef0f0" },
  "galle-international-stadium": { stone: "#8d8878", pavilionRoof: "#a8553a", seats: ["#3f7f6a", "#e8c24a"], pattern: "blocks" },
  lords: { roof: "cloth", seats: ["#eef0ee", "#dfe3e2"], pattern: "plain", accent: "#1f4f3a", pavilion: "#b5563a", pavilionRoof: "#6a5a52" },
  "the-oval": { roof: "arch", seats: ["#3a4f78", "#7b8fb0"], pattern: "blocks", accent: "#5a3a22", pavilion: "#b9785a", pavilionRoof: "#6a5a52" },
  newlands: { seats: ["#2f5f9a", "#e8e4da"], pattern: "rows", accent: "#1f4f8a" },
  "the-wanderers": { roof: "plate", seats: ["#2f6a4a", "#e9b23a"], pattern: "blocks", accent: "#2f6a4a" },
  "kensington-oval": { roof: "arch", seats: ["#2a62b0", "#f2c230"], pattern: "blocks", accent: "#1f4f9e" },
  "gaddafi-stadium": { roof: "plate", outside: "columns", wall: "#a8583f", seats: ["#2a8a55", "#e8f0ea"], pattern: "wave", accent: "#1c5a3a" },
  "dubai-international-cricket-stadium": { roof: "cloth", outside: "brace", seats: ["#e08a2f", "#f2c230", "#c8553a"], pattern: "rows", land: "#b9a474" },
  "shere-bangla-national-stadium": { seats: ["#1f7a4c", "#d8433a"], pattern: "wave" },
  "r-premadasa-stadium": { seats: ["#2f5fae", "#f2c230"], pattern: "wave" },
};

const hash = (text: string) => {
  let n = 7;
  for (let i = 0; i < text.length; i += 1) n = (n * 31 + text.charCodeAt(i)) % 2147483646;
  return n + 1;
};

/** The same colour, stronger: seats look pale in the sun. */
const vivid = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const out = rgb.map((c) => Math.round(Math.min(255, Math.max(0, grey * 1.12 + (c - grey) * 1.45))));
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
};

const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150;
};

const KITS: { [country: string]: string } = {
  India: "#2f6fd0", Australia: "#f2c230", "New Zealand": "#23262b", "Sri Lanka": "#1f4fae", England: "#3f8fd8",
  "South Africa": "#1f7a4c", Pakistan: "#1f8a50", Bangladesh: "#1f7a4c", Barbados: "#7a2438",
};
/** Known for its Tests: players in white there. */
const TEST_GROUNDS = ["lords", "the-oval", "basin-reserve", "hagley-oval", "newlands", "sydney-cricket-ground", "melbourne-cricket-ground", "galle-international-stadium"];

export const lookOf = (ground: CricketGround): GroundLook => {
  const seed = hash(ground.slug);
  const pick = <T,>(list: T[], salt: number): T => list[Math.floor(seed / salt) % list.length];
  const choice = CHOICES[ground.slug] ?? {};
  const { standColor, features } = ground.scene;
  const main = vivid(standColor);
  const seats = choice.seats ?? [main, pick(["#f2c230", "#f4f1ea", "#e8752a", "#7fb0e0"], 7)];
  const pattern = choice.pattern ?? pick<Pattern>(["blocks", "wave", "rows", "plain"], 11);
  const accent = choice.accent ?? main;
  const pavilionColor = choice.pavilion ?? features.find((f) => f.type === "pavilion")?.color ?? "#e9e4d6";
  const kit = KITS[ground.country] ?? "#2f6fd0";
  const waves = 6 + (seed % 5) * 2;
  return {
    seed,
    roof: choice.roof ?? pick<GroundLook["roof"]>(["cloth", "plate", "arch"], 3),
    outside: choice.outside ?? pick<GroundLook["outside"]>(["columns", "fins", "brace"], 5),
    wall: choice.wall ?? pick(["#cfc6b6", "#b9b4aa", "#c9b8a2", "#bfc6c9"], 13),
    glow: pick(["#ff9a4a", "#ffb866", "#8fb4ff", "#ffa45c"], 17),
    accent,
    towers: choice.towers ?? 4,
    seat: (t, height, tier, bay, rnd) => {
      if (pattern === "mix") return seats[Math.floor(rnd() * seats.length)];
      if (pattern === "plain") return seats[rnd() < 0.12 ? seats.length - 1 : 0];
      if (pattern === "blocks") return seats[(Math.floor(bay / 3) + tier) % seats.length];
      if (pattern === "rows") return Math.floor(height * 6 + tier) % 3 === 1 ? seats[1] : seats[0];
      const u = ((t / (Math.PI * 2)) * waves) % 1;
      return Math.abs(height - (0.16 + 0.68 * Math.abs(2 * u - 1))) < 0.17 ? seats[1] : seats[0];
    },
    mapSeat: seats[0],
    sign: accent,
    signText: isLight(accent) ? "#0A1F1A" : "#ffffff",
    pavilion: pavilionColor,
    pavilionTrim: "#f6f3ea",
    pavilionRoof: choice.pavilionRoof ?? pick(["#8c4a35", "#a8553a", "#5b6168"], 19),
    tall: ["melbourne-cricket-ground", "sydney-cricket-ground", "dubai-international-cricket-stadium", "wankhede-stadium", "brabourne-stadium", "the-gabba"].indexOf(ground.slug) >= 0,
    land: choice.land ?? "#557037",
    stone: choice.stone ?? "#a98f70",
    whites: TEST_GROUNDS.indexOf(ground.slug) >= 0,
    fielders: kit,
    batters: kit === "#f2c230" ? "#2f6fd0" : "#f2c230",
  };
};
