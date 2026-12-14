// "Rules in 3D" lessons for /cricket-rules-3d.
//
// Every lesson tells the 3D scene where to put the camera, which field to
// show and what to draw: shaded zones on the pitch, animated ball paths,
// footprints, labels and highlighted lines. Coordinates use the same system
// as grounds.ts (metres, pitch centre at the origin, striker's stumps at
// z = +10.06, off side of a right-handed batter = +x).

import { PITCH_HALF, POPPING_CREASE_GAP } from "./grounds";

export type P3 = [number, number, number];

export type RuleOverlay =
  | { type: "rect"; x0: number; x1: number; z0: number; z1: number; color: string; opacity?: number; label?: string; labelAt?: [number, number] }
  | { type: "ball"; path: P3[]; color?: string; durationMs?: number; delayMs?: number; label?: string; dashed?: boolean }
  | { type: "shot"; angle: number; kind: "four" | "six" | "boundaryCatch"; color?: string; delayMs?: number }
  | { type: "run"; from: [number, number]; to: [number, number]; color: string; label?: string }
  | { type: "foot"; at: [number, number]; ok: boolean; label?: string; angle?: number }
  | { type: "marker"; at: P3; label: string; tone?: "good" | "bad" | "info" }
  | { type: "highlight"; target: "creases" | "stumps" | "circle" | "boundary" | "wideLines" | "protectedMarkers" }
  | { type: "region"; region: "legBehindSquare" }
  | { type: "helmet"; at: [number, number] };

export type RuleCategory = "The field" | "Bowling" | "Extras" | "Dismissals" | "Runs & boundaries" | "Fielding";

export interface RuleLesson {
  slug: string;
  title: string;
  law: string;
  category: RuleCategory;
  summary: string;
  points: string[];
  /** One-line takeaway shown in the gold box. */
  verdict: string;
  camera: { pos: P3; target: P3 };
  /** Field preset id from grounds.ts, or null to hide the fielders. */
  preset: string | null;
  /** Which match figures stay visible (close-up cameras hide the umpire and bowler). */
  figures?: "all" | "striker" | "none";
  overlays: RuleOverlay[];
}

// ------------------------------------------------------------ path helpers

const S = PITCH_HALF; // striker's stumps z
const PC = PITCH_HALF - POPPING_CREASE_GAP; // popping crease distance from centre (8.84)
const RELEASE: P3 = [0.4, 2.2, -S + 0.6];

/** Parabolic flight from a to b with extra height `apex` at the middle. */
const arc = (a: P3, b: P3, apex: number, steps = 16): P3[] => {
  const pts: P3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push([
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t + 4 * apex * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ]);
  }
  return pts;
};

const join = (...segments: P3[][]): P3[] =>
  segments.reduce<P3[]>((all, seg, i) => all.concat(i === 0 ? seg : seg.slice(1)), []);

/** A delivery: release → bounce → where it reaches the batter's end. */
const delivery = (bounce: [number, number], end: P3, afterApex = 0.25): P3[] =>
  join(arc(RELEASE, [bounce[0], 0.04, bounce[1]], 0.15), arc([bounce[0], 0.04, bounce[1]], end, afterApex));

const CLOSE_BOWLER_END = { pos: [3.2, 2.6, -14] as P3, target: [0, 0.2, -8.2] as P3 };
const STRIKER_SIDE = { pos: [7.5, 4.2, 5] as P3, target: [0, 0.4, 9] as P3 };
const PITCH_TOP = { pos: [8, 13, 0.5] as P3, target: [0, 0, 0.5] as P3 };
const FIELD_TOP = { pos: [0, 205, 0.01] as P3, target: [0, 0, 0] as P3 };
const BROADCAST = { pos: [0, 34, -86] as P3, target: [0, 0, 8] as P3 };

// -------------------------------------------------------------- lessons

export const RULE_LESSONS: RuleLesson[] = [
  // ---------------------------------------------------------- The field
  {
    slug: "pitch-and-creases",
    title: "The pitch and the creases",
    law: "Laws 6 & 7",
    category: "The field",
    summary:
      "Almost every decision in cricket is measured against the white lines at each end of the 22-yard pitch.",
    points: [
      "The pitch is 22 yards (20.12 m) from stumps to stumps and 10 ft (3.05 m) wide.",
      "Bowling crease: the line through the stumps.",
      "Popping crease: 4 ft (1.22 m) in front of the stumps. Behind it is the batter's 'ground', where they are safe from run outs and stumpings.",
      "Return creases: at right angles, 4 ft 4 in (1.32 m) either side of middle stump. The bowler's back foot must land inside them.",
      "Stumps are 28 in (71.1 cm) tall and 9 in (22.86 cm) wide, with two bails on top.",
    ],
    verdict: "Behind the popping crease = safe ground for the batter, and the limit for the bowler's front foot.",
    camera: PITCH_TOP,
    preset: null,
    figures: "none",
    overlays: [
      { type: "highlight", target: "creases" },
      { type: "highlight", target: "stumps" },
      { type: "marker", at: [2.6, 0.2, PC], label: "Popping crease", tone: "info" },
      { type: "marker", at: [-2.4, 0.2, S], label: "Bowling crease", tone: "info" },
      { type: "marker", at: [1.6, 0.2, S + 1.4], label: "Return crease", tone: "info" },
      { type: "marker", at: [2.4, 0.2, 0], label: "22 yards (20.12 m)", tone: "info" },
      { type: "rect", x0: -2.4, x1: 2.4, z0: PC, z1: S + 1.3, color: "#4caf50", opacity: 0.28, label: "Batter's ground" },
    ],
  },
  {
    slug: "overs-and-ends",
    title: "Overs and changing ends",
    law: "Law 17",
    category: "The field",
    summary: "Bowling is shared out in overs, bowled alternately from each end of the pitch.",
    points: [
      "An over is six legal balls. Wides and no-balls don't count, so an over can have more than six deliveries.",
      "After each over the next over is bowled from the other end, and the fielders reposition.",
      "No bowler may bowl two overs in a row.",
      "In limited-overs cricket each bowler has a maximum: 4 overs in a T20, 10 in a 50-over match.",
    ],
    verdict: "Six legal balls, then switch ends, and a different bowler.",
    camera: BROADCAST,
    preset: "odi-powerplay",
    overlays: [
      { type: "marker", at: [0, 2.5, -S - 3], label: "Over 1: bowled from this end", tone: "info" },
      { type: "marker", at: [0, 2.5, S + 3], label: "Over 2: from this end", tone: "info" },
      { type: "ball", path: delivery([0.1, 3], [0.05, 0.5, S + 14]), color: "#e53935", durationMs: 1300 },
    ],
  },
  {
    slug: "protected-area",
    title: "The protected area",
    law: "Law 41.14",
    category: "The field",
    summary:
      "Bowlers must not run on the middle of the pitch in their follow-through, because footmarks there would give spinners rough to aim at.",
    points: [
      "The protected area is a strip 1 ft (30.5 cm) either side of the middle-stump line, starting 5 ft (1.52 m) in front of each popping crease.",
      "Small marks on the pitch 1 ft from middle stump show its edges.",
      "A bowler who keeps running on it is warned, and a repeat offence costs 5 penalty runs and the bowler is removed from the attack.",
    ],
    verdict: "Follow through to the side, never down the middle of the pitch.",
    camera: PITCH_TOP,
    preset: null,
    figures: "none",
    overlays: [
      { type: "rect", x0: -0.305, x1: 0.305, z0: -PC + 1.52, z1: PC - 1.52, color: "#e53935", opacity: 0.4, label: "Protected area" },
      { type: "highlight", target: "protectedMarkers" },
      { type: "foot", at: [0.1, -2.5], ok: false, label: "Not allowed" },
      { type: "foot", at: [0.15, -1.2], ok: false },
      { type: "foot", at: [0.9, -3], ok: true, label: "Follow through wide" },
      { type: "foot", at: [1.05, -1.6], ok: true },
    ],
  },

  // ------------------------------------------------------------ Bowling
  {
    slug: "no-ball-front-foot",
    title: "No-ball: front foot and back foot",
    law: "Law 21",
    category: "Bowling",
    summary: "Where the bowler's feet land in the delivery stride decides whether the ball is legal.",
    points: [
      "Front foot: some part of it must land behind the popping crease (grounded or in the air). Landing completely beyond the line is a no-ball.",
      "Back foot: it must land inside the return crease and not touch it.",
      "A no-ball adds 1 run (in most competitions) and the ball must be bowled again.",
      "In ODIs and T20Is the next ball is a free hit: the batter can't be out bowled, caught, LBW or stumped, only by ways like a run out.",
    ],
    verdict: "Heel behind the line = legal. Whole foot over the line = no-ball.",
    camera: CLOSE_BOWLER_END,
    preset: null,
    figures: "none",
    overlays: [
      { type: "highlight", target: "creases" },
      { type: "foot", at: [0.55, -PC - 0.08], ok: true, label: "Legal: heel behind the line" },
      { type: "foot", at: [-0.55, -PC + 0.22], ok: false, label: "No-ball: foot over the line" },
      { type: "foot", at: [1.32, -S + 0.2], ok: false, label: "No-ball: back foot on return crease", angle: 0.6 },
    ],
  },
  {
    slug: "short-balls-and-beamers",
    title: "Bouncers and beamers",
    law: "Law 41.6–41.7",
    category: "Bowling",
    summary: "Short-pitched bowling is allowed within limits; a full toss above waist height is not.",
    points: [
      "A full toss that passes, or would pass, above the waist of the batter standing upright at the crease is a no-ball (a 'beamer').",
      "Bouncers are legal but limited: in men's ODIs two per over may go above shoulder height, in T20Is one per over.",
      "A ball that bounces over the batter's head so they can't reach it is called a wide or a no-ball depending on the playing conditions.",
      "Umpires can warn and remove a bowler for dangerous, repeated short or high bowling.",
    ],
    verdict: "Waist-high full toss = no-ball. Short balls are allowed, but rationed.",
    camera: STRIKER_SIDE,
    preset: null,
    overlays: [
      { type: "ball", path: join(arc(RELEASE, [-0.15, 1.25, PC], 0.2), arc([-0.15, 1.25, PC], [-0.2, 1.1, S + 4], 0.02)), color: "#e53935", durationMs: 1200, label: "Beamer: no-ball" },
      { type: "ball", path: delivery([0.1, -1], [-0.05, 1.85, PC], 0.6), color: "#ffb300", durationMs: 1300, delayMs: 1500, label: "Bouncer: legal (limited)" },
      { type: "marker", at: [-1.2, 1.05, PC], label: "Waist height", tone: "info" },
    ],
  },

  // ------------------------------------------------------------- Extras
  {
    slug: "wide-ball",
    title: "Wide ball",
    law: "Law 22",
    category: "Extras",
    summary: "A ball too wide for the batter to reach with a normal cricket shot is a wide.",
    points: [
      "A wide adds 1 run (plus any runs the batters take) and must be bowled again.",
      "In limited-overs internationals, guide lines 17 in inside each return crease (about 0.89 m from middle stump) help umpires judge off-side wides.",
      "Down the leg side umpires are much stricter: a ball that misses the batter and passes outside the leg-side marker is normally a wide.",
      "Since 2025 (made permanent in 2026) ODI and T20I wides are judged from where the batter stood as the bowler released the ball, so shuffling across doesn't earn a wide.",
      "A batter can't be out bowled, LBW or caught off a wide, but can be stumped or run out.",
    ],
    verdict: "Red ball: outside the wide line = wide. Green ball: within reach = fair.",
    camera: { pos: [0, 3.6, 1.5], target: [0, 0.3, 9.5] },
    preset: null,
    figures: "striker",
    overlays: [
      { type: "highlight", target: "wideLines" },
      { type: "highlight", target: "protectedMarkers" },
      { type: "ball", path: join(delivery([0.85, 3.2], [1.2, 0.55, PC], 0.25), arc([1.2, 0.55, PC], [1.35, 0.6, S + 2.5], 0.1)), color: "#e53935", durationMs: 1500, label: "Wide" },
      { type: "ball", path: join(delivery([0.35, 3.2], [0.55, 0.55, PC], 0.25), arc([0.55, 0.55, PC], [0.6, 0.6, S + 2.5], 0.1)), color: "#43a047", durationMs: 1500, delayMs: 1700, label: "Fair" },
    ],
  },
  {
    slug: "byes-and-leg-byes",
    title: "Byes and leg byes",
    law: "Law 23",
    category: "Extras",
    summary: "Runs that don't come off the bat are extras and are not credited to the batter.",
    points: [
      "Bye: the ball misses bat and body and beats the keeper, and the batters run.",
      "Leg bye: the ball hits the batter's body (not the bat or a glove holding it) and they run.",
      "A leg bye only counts if the batter was trying to play a shot or trying to avoid being hit. Otherwise the umpire calls dead ball.",
      "Byes and leg byes are not charged to the bowler's figures.",
    ],
    verdict: "Off the pad while playing a shot = leg bye. Past everything = bye.",
    camera: STRIKER_SIDE,
    preset: "odi-powerplay",
    overlays: [
      { type: "ball", path: join(delivery([-0.2, 3.5], [-0.15, 0.45, PC - 0.1], 0.25), arc([-0.15, 0.45, PC - 0.1], [-9, 0.05, S + 20], 0.4)), color: "#ffb300", durationMs: 1700, label: "Leg bye" },
      { type: "run", from: [1.2, -PC], to: [1.2, PC + 0.4], color: "#ffffff", label: "Batters run" },
    ],
  },

  // --------------------------------------------------------- Dismissals
  {
    slug: "bowled",
    title: "Bowled",
    law: "Law 32",
    category: "Dismissals",
    summary: "The most basic way out: the ball hits the stumps and knocks off a bail.",
    points: [
      "The batter is bowled if a fair delivery breaks the wicket, even if it touched their bat or body first.",
      "At least one bail must be dislodged; the ball just touching the stumps isn't enough.",
      "Not out if the delivery was a no-ball.",
    ],
    verdict: "Bail off from a fair delivery = bowled.",
    camera: STRIKER_SIDE,
    preset: null,
    overlays: [
      { type: "highlight", target: "stumps" },
      { type: "ball", path: delivery([0.05, 3.6], [0.02, 0.5, S], 0.25), color: "#e53935", durationMs: 1300, label: "Hits the stumps" },
    ],
  },
  {
    slug: "lbw",
    title: "LBW (leg before wicket)",
    law: "Law 36",
    category: "Dismissals",
    summary: "The batter is out if their body stops a ball that would have hit the stumps, but only if three conditions are met.",
    points: [
      "1. Where it pitched: a ball pitching outside leg stump can never be LBW (red zone).",
      "2. Where it hit: the first impact on the body must be in line with the stumps, or outside off stump only if the batter made no genuine attempt to play the ball.",
      "3. Would it hit: the ball must have gone on to hit the stumps (the dashed path).",
      "Also not out if the ball hit the bat first, or was a no-ball.",
    ],
    verdict: "Pitched in line or outside off + hit in line + hitting the stumps = out.",
    camera: { pos: [0, 7.5, -15], target: [0, 0, 5] },
    preset: null,
    figures: "striker",
    overlays: [
      { type: "rect", x0: -0.114, x1: 0.114, z0: -PC, z1: S, color: "#43a047", opacity: 0.5, label: "In line", labelAt: [0, -3] },
      { type: "rect", x0: -1.5, x1: -0.114, z0: -PC, z1: S, color: "#e53935", opacity: 0.32, label: "Outside leg: never out", labelAt: [-1.1, 1.5] },
      { type: "rect", x0: 0.114, x1: 1.5, z0: -PC, z1: S, color: "#ffb300", opacity: 0.28, label: "Outside off", labelAt: [1.1, -0.5] },
      { type: "ball", path: delivery([0.05, 3.4], [0.02, 0.5, PC + 0.05], 0.25), color: "#e53935", durationMs: 1300, label: "Hits pad in line" },
      { type: "ball", path: arc([0.02, 0.5, PC + 0.05], [0.0, 0.42, S], 0.02, 6), color: "#ffffff", dashed: true },
    ],
  },
  {
    slug: "caught",
    title: "Caught",
    law: "Law 33",
    category: "Dismissals",
    summary: "A fielder (or the bowler or keeper) catches the ball off the bat before it touches the ground.",
    points: [
      "The ball must have touched the bat, or the glove holding the bat.",
      "The catch is complete when the fielder has full control of the ball and their own movement.",
      "Not out if the ball touched the ground first, or the delivery was a no-ball.",
      "Near the boundary, the fielder must not touch the ground beyond the rope while in contact with the ball.",
    ],
    verdict: "Off the bat, into the hands, no bounce = caught.",
    camera: { pos: [-6, 6, -3], target: [2, 0.5, 18] },
    preset: "test-new-ball",
    overlays: [
      { type: "ball", path: join(delivery([0.25, 3.6], [0.3, 0.7, PC], 0.25), arc([0.3, 0.7, PC], [3.5, 1.0, 26.6], 0.5)), color: "#e53935", durationMs: 1700, label: "Edge to first slip" },
    ],
  },
  {
    slug: "run-out",
    title: "Run out",
    law: "Law 38",
    category: "Dismissals",
    summary: "A batter is run out if the wicket at their end is broken while they are out of their ground.",
    points: [
      "A batter is in their ground when some part of their bat (held) or body is grounded behind the popping crease.",
      "Once grounded, a batter who has run is not out if the bat or body bounces up as the wicket is broken.",
      "The fielder can break the wicket with the ball, or with a hand holding the ball.",
      "A run out can happen off a no-ball or wide, and on a free hit.",
    ],
    verdict: "Short of the crease when the bails come off = run out.",
    camera: { pos: [12, 7, 3], target: [0, 0.3, 8] },
    preset: "t20-death",
    overlays: [
      { type: "run", from: [1.3, -PC], to: [1.0, PC - 0.7], color: "#ff7043", label: "Batter short of ground" },
      { type: "ball", path: arc([23.5, 1.5, 5.1], [0.1, 0.5, S], 1.8, 24), color: "#e53935", durationMs: 1400, delayMs: 300, label: "Throw breaks the wicket" },
      { type: "highlight", target: "creases" },
    ],
  },
  {
    slug: "stumped",
    title: "Stumped",
    law: "Law 39",
    category: "Dismissals",
    summary: "The keeper breaks the wicket while the striker is out of their ground and not attempting a run.",
    points: [
      "Only the wicket-keeper can stump a batter, usually against spin with the keeper standing up.",
      "The striker must have left their ground while playing at the ball (or missing it), and not be trying to run.",
      "A batter can be stumped off a wide, but not off a no-ball.",
    ],
    verdict: "Down the pitch, miss, keeper whips the bails off = stumped.",
    camera: { pos: [5.5, 3, 3.5], target: [0, 0.4, 9] },
    preset: "test-spin",
    overlays: [
      { type: "foot", at: [-0.35, PC - 0.75], ok: false, label: "Out of ground" },
      { type: "foot", at: [-0.1, PC - 1.15], ok: false },
      { type: "ball", path: join(arc(RELEASE, [0.35, 0.04, 6.2], 0.75), arc([0.35, 0.04, 6.2], [0.35, 0.45, S + 1.0], 0.3)), color: "#e53935", durationMs: 1700, label: "Into the keeper's gloves" },
      { type: "highlight", target: "stumps" },
    ],
  },

  // -------------------------------------------------- Runs & boundaries
  {
    slug: "running-between-wickets",
    title: "Running and short runs",
    law: "Law 18",
    category: "Runs & boundaries",
    summary: "A run is scored when both batters cross and each makes good their ground at the other end.",
    points: [
      "Each batter must ground bat or body behind the popping crease at the far end for the run to count.",
      "Turning for a second run without grounding behind the line is a 'short run': the umpire signals one short and that run doesn't count.",
      "Deliberate short running is penalised with 5 penalty runs to the fielding side.",
    ],
    verdict: "Ground the bat over the line every time you turn.",
    camera: PITCH_TOP,
    preset: null,
    figures: "none",
    overlays: [
      { type: "highlight", target: "creases" },
      { type: "run", from: [-0.9, PC], to: [-0.9, -PC - 0.4], color: "#43a047", label: "Run 1: grounded behind line" },
      { type: "run", from: [1.0, -PC], to: [1.0, PC - 0.5], color: "#e53935", label: "Turned short: one short" },
    ],
  },
  {
    slug: "fours-and-sixes",
    title: "Fours, sixes and boundary catches",
    law: "Law 19",
    category: "Runs & boundaries",
    summary: "Clearing the rope on the full is six; reaching it after bouncing is four.",
    points: [
      "Six: the ball lands beyond the boundary without bouncing inside it.",
      "Four: the ball touches or crosses the boundary after bouncing or rolling.",
      "A fielder touching the ball while grounded beyond the rope means a boundary.",
      "A fielder may leap from inside, touch the ball in the air beyond the rope and still be part of a catch, but under ICC conditions they must then land back inside the field.",
    ],
    verdict: "Over the rope on the full = 6. Along the ground to the rope = 4.",
    camera: BROADCAST,
    preset: "t20-death",
    overlays: [
      { type: "highlight", target: "boundary" },
      { type: "shot", angle: 55, kind: "four", color: "#43a047" },
      { type: "shot", angle: -25, kind: "six", color: "#ffb300", delayMs: 1600 },
    ],
  },

  // --------------------------------------------------------- Fielding
  {
    slug: "fielding-restrictions",
    title: "Powerplays and the 30-yard circle",
    law: "ICC playing conditions",
    category: "Fielding",
    summary: "Limited-overs cricket limits how many fielders may stand outside the 30-yard circle.",
    points: [
      "T20I: at most 2 outside the circle in the powerplay (overs 1–6 of a full innings), then at most 5.",
      "ODI: at most 2 in overs 1–10, 4 in overs 11–40, 5 in overs 41–50.",
      "Breaking the limit is a no-ball.",
      "In T20Is a side behind the over rate must bring one more fielder inside the circle for the rest of the innings.",
    ],
    verdict: "Count the fielders outside the white discs: 2 in the powerplay.",
    camera: FIELD_TOP,
    preset: "t20-powerplay",
    overlays: [{ type: "highlight", target: "circle" }],
  },
  {
    slug: "leg-side-fielders",
    title: "Only two behind square on the leg side",
    law: "Law 28.4",
    category: "Fielding",
    summary: "The 'Bodyline' law: no more than two fielders may be behind the popping crease on the leg side.",
    points: [
      "Counted at the moment the ball is delivered; the wicket-keeper doesn't count.",
      "Breaking it is a no-ball.",
      "It stops captains packing the leg side with catchers for short-pitched bowling aimed at the body, as England did in the 1932–33 'Bodyline' series.",
    ],
    verdict: "Shaded area: two fielders at most.",
    camera: FIELD_TOP,
    preset: "t20-powerplay",
    overlays: [{ type: "region", region: "legBehindSquare" }],
  },
  {
    slug: "penalty-runs-helmet",
    title: "Penalty runs: the helmet on the ground",
    law: "Law 28.3",
    category: "Fielding",
    summary: "Fielders' helmets left on the field are a target: if the ball hits one, the batting side gets 5 penalty runs.",
    points: [
      "Spare helmets may only be placed on the ground behind the wicket-keeper, in line with the stumps.",
      "If the ball in play hits a helmet lying on the field, 5 penalty runs are awarded to the batting side.",
      "Other 5-run penalties include a fielder stopping the ball illegally (for example with a cap) and deliberate short runs.",
    ],
    verdict: "Ball hits the helmet on the ground = 5 penalty runs.",
    camera: { pos: [6, 4, 4], target: [0, 0.3, 14] },
    preset: "test-spin",
    overlays: [
      { type: "helmet", at: [0.2, S + 9] },
      { type: "ball", path: join(delivery([0.3, 5], [0.25, 0.35, PC], 0.3), arc([0.25, 0.35, PC], [0.2, 0.15, S + 9], 0.2)), color: "#e53935", durationMs: 1700, label: "+5 penalty runs" },
    ],
  },
];

export const RULE_CATEGORIES: RuleCategory[] = [
  "The field",
  "Bowling",
  "Extras",
  "Dismissals",
  "Runs & boundaries",
  "Fielding",
];

export const findLesson = (slug?: string) => RULE_LESSONS.find((l) => l.slug === slug);

export const lessonPath = (slug: string) => `/cricket-rules-3d/${slug}`;
