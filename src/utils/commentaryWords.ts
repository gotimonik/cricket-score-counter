// The words of the written commentary, in English and in Hindi. The Hindi is
// said the way commentators say it, not translated word for word, and in
// sentences that fit men and women alike ("Rohit ने लिया", never "लेता है").
import { SHOT_ZONE_LABELS, type ShotZone } from "./matchStats";

export type CommentaryLang = "en" | "hi";

/** Part of the ground, finer than the eight zones. "" = straight past the bowler. */
export type Area =
  | "" | "long off" | "extra cover" | "cover" | "point" | "backward point" | "third man" | "long stop" | "fine leg"
  | "backward square leg" | "square leg" | "mid-wicket" | "cow corner" | "long on";

export interface OutFacts {
  type?: string;
  /** The catcher or thrower; "" when unknown or the bowler. */
  fielder: string;
  bowler: string;
  /** Runs completed before a run out. */
  completed: number;
  off: "" | "no ball" | "wide";
}

export interface CommentaryWords {
  who: (bowler: string, striker: string) => string;
  openers: (names: string[], bowler: string) => string;
  newBatter: (name: string) => string;
  newBowler: (name: string) => string;
  runs: (n: number, zone?: ShotZone) => string;
  four: (zone?: ShotZone) => string;
  six: (zone?: ShotZone) => string;
  noRun: string;
  wide: (extraRuns: number) => string;
  noBall: (batRuns: number, zone?: ShotZone) => string;
  byes: (n: number, leg: boolean) => string;
  penalty: (n: number) => string;
  freeHit: (text: string) => string;
  /** "caught by Jay" */
  how: (o: OutFacts) => string;
  out: (o: OutFacts) => string;
  shotDetail: (area: Area, runs: number, far: number) => string;
  boundaryThere: (n: number, striker: string) => string;
  side: (side: "off" | "leg", there: number, all: number, striker: string) => string;
  goldenDuck: string;
  duck: string;
  fallOfWicket: (total: number, wickets: number, overs: string) => string;
  hatTrick: (bowler: string) => string;
  onHatTrick: (bowler: string) => string;
  nthWicket: (n: number, bowler: string) => string;
  backToBack: string;
  inARow: (n: number, striker: string) => string;
  dropped: (fielder: string, striker: string) => string;
  milestone: (m: number, striker: string, runs: number, balls: number) => string;
  stand: (m: number, a: string, b: string, balls: number) => string;
  teamReach: (team: string, m: number, overs: string) => string;
  targetReached: (team: string, target: number) => string;
  chase: (need: number, left: number, rate: string) => string;
  overEnd: (over: number, runs: number, wickets: number) => string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const cap = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

/** The same ball always gets the same words, and the next one other words. */
export const pick = (key: string, options: string[]): string => {
  let n = 7;
  for (let i = 0; i < key.length; i += 1) n = (n * 31 + key.charCodeAt(i)) >>> 0;
  // ">>> 0": without it the number can be negative, and there is no phrase there.
  return options[((n ^ (n >>> 9)) >>> 0) % options.length];
};

// ---------------------------------------------------------------- English
/** Where the ball went, as a phrase for the runs scored. */
const enZone = (zone: ShotZone | undefined, runs: number): string => {
  if (!zone) return "";
  const name = SHOT_ZONE_LABELS[zone].toLowerCase();
  if (runs >= 6) return ` over ${name}`;
  if (runs !== 4) return ` to ${name}`;
  if (zone === "cover") return " through the covers";
  if (zone === "midWicket") return " through mid-wicket";
  if (zone === "thirdMan" || zone === "fineLeg") return ` down to ${name}`;
  return ` past ${name}`;
};
const enOrdinal = (n: number) => ["", "First", "Second", "Third", "Fourth"][n] ?? `${n}th`;

/** Fielding places in the ring for the ones on the rope. */
const NEAR: Partial<Record<Area, string>> = { "long off": "mid-off", "long on": "mid-on", "cow corner": "mid-wicket", "third man": "short third", "long stop": "the keeper", "fine leg": "short fine leg" };

const enHow = ({ type, fielder }: OutFacts): string => {
  switch (type) {
    case "caught":
      return fielder ? `caught by ${fielder}` : "caught and bowled";
    case "lbw":
      return "LBW";
    case "run-out":
      return fielder ? `run out (${fielder})` : "run out";
    case "stumped":
      return fielder ? `stumped by ${fielder}` : "stumped";
    case "hit-wicket":
      return "hit wicket";
    case "bowled":
      return "bowled";
    default:
      return "out";
  }
};

const EN: CommentaryWords = {
  who: (bowler, striker) => `${bowler} to ${striker}`,
  openers: (names, bowler) => `${names.join(" and ")} ${names.length > 1 ? "open" : "opens"} the batting${bowler ? `. ${bowler} to bowl.` : "."}`,
  newBatter: (name) => `${name} comes to the crease.`,
  newBowler: (name) => `${name} comes into the attack.`,
  runs: (n, zone) => `${plural(n, "run", "runs")}${enZone(zone, n)}.`,
  four: (zone) => `FOUR${enZone(zone, 4)}!`,
  six: (zone) => `SIX${enZone(zone, 6)}!`,
  noRun: "No run.",
  wide: (n) => (n > 0 ? `Wide, ${plural(n, "extra run", "extra runs")} as well.` : "Wide."),
  noBall: (runs, zone) =>
    `${
      runs >= 6
        ? `No ball, and SIX${enZone(zone, 6)}!`
        : runs >= 4
          ? `No ball, and FOUR${enZone(zone, 4)}!`
          : runs > 0
            ? `No ball, ${plural(runs, "run", "runs")} off the bat${enZone(zone, runs)}.`
            : "No ball."
    } Free hit to come.`,
  byes: (n, leg) => {
    const name = leg ? "leg bye" : "bye";
    return n >= 4 ? `${n} ${name}s to the boundary.` : `${plural(n, name, `${name}s`)}.`;
  },
  penalty: (n) => `${plural(n, "penalty run", "penalty runs")}.`,
  // "Free hit: no run." but keep shouted words: "Free hit: FOUR!".
  freeHit: (text) => `Free hit: ${/^[A-Z]{2,}/.test(text) ? text : `${text[0].toLowerCase()}${text.slice(1)}`}`,
  how: enHow,
  out: (o) => `OUT! ${cap(enHow(o))}${o.completed > 0 ? `, ${plural(o.completed, "run", "runs")} completed` : ""}${o.off ? ` off a ${o.off}` : ""}.`,
  shotDetail: (area, runs, far) => {
    if (runs >= 6) return area ? `Clears the rope at ${area}.` : "Straight back over the bowler's head, and over the rope.";
    if (runs >= 4) return area ? `All the way to the rope at ${area}.` : "Straight back past the bowler, all the way to the rope.";
    if (!area) return far < 0.75 ? "Straight, back towards the bowler." : "Straight down the ground, into the deep.";
    const near = NEAR[area] ?? area;
    if (far < 0.4) return `Played close in, towards ${near}.`;
    return far < 0.75 ? `Into the infield, towards ${near}.` : `Out into the deep at ${area}.`;
  },
  boundaryThere: (n, striker) => `${n === 2 ? "Second" : n === 3 ? "Third" : `Number ${n}`} boundary there for ${striker}.`,
  side: (side, there, all, striker) => `${there} of the ${all} runs we have tracked for ${striker} came on the ${side} side.`,
  goldenDuck: "Golden duck.",
  duck: "Out for a duck.",
  fallOfWicket: (total, wickets, overs) => `Fall of wicket: ${total}/${wickets} (${overs} ov).`,
  hatTrick: (bowler) => `HAT-TRICK for ${bowler}!`,
  onHatTrick: (bowler) => `${bowler} is on a hat-trick.`,
  nthWicket: (n, bowler) => `${enOrdinal(n)} wicket for ${bowler}${n === 5 ? ": a five-wicket haul!" : "."}`,
  backToBack: "Back-to-back boundaries.",
  inARow: (n, striker) => `${n} boundaries in a row for ${striker}!`,
  dropped: (fielder, striker) => `Dropped! ${fielder} puts down a catch${striker ? ` off ${striker}` : ""}.`,
  milestone: (m, striker, runs, balls) => `${m === 50 ? "FIFTY" : "HUNDRED"} for ${striker}: ${runs} off ${balls} balls.`,
  stand: (m, a, b, balls) => `${m}-run partnership between ${a} and ${b} (${balls} balls).`,
  teamReach: (team, m, overs) => `${team} reach ${m} in ${overs} overs.`,
  targetReached: (team, target) => `${team} reach the target of ${target}!`,
  chase: (need, left, rate) => `Need ${plural(need, "run", "runs")} from ${plural(left, "ball", "balls")} · RRR ${rate}`,
  overEnd: (over, runs, wickets) => `End of over ${over} · ${plural(runs, "run", "runs")}${wickets ? ` · ${wickets} wkt` : ""}`,
};

// ------------------------------------------------------------------ Hindi
const HI_AREA: Record<Exclude<Area, "" | "long stop">, string> = {
  "long off": "लॉन्ग ऑफ", "extra cover": "एक्स्ट्रा कवर", cover: "कवर", point: "पॉइंट", "backward point": "बैकवर्ड पॉइंट", "third man": "थर्ड मैन", "fine leg": "फाइन लेग",
  "backward square leg": "बैकवर्ड स्क्वेयर लेग", "square leg": "स्क्वेयर लेग", "mid-wicket": "मिड-विकेट", "cow corner": "काउ कॉर्नर", "long on": "लॉन्ग ऑन",
};
const HI_NEAR: Partial<Record<Area, string>> = { "long off": "मिड-ऑफ", "long on": "मिड-ऑन", "cow corner": "मिड-विकेट", "third man": "शॉर्ट थर्ड", "fine leg": "शॉर्ट फाइन लेग" };
/** "दूसरी" (boundary), "तीसरा" (wicket). */
export const hiOrdinal = (n: number, feminine: boolean): string => {
  const stem = ["", "पहल", "दूसर", "तीसर", "चौथ"][n];
  if (stem) return `${stem}${feminine ? "ी" : "ा"}`;
  if (n === 6) return feminine ? "छठी" : "छठा";
  return `${n === 5 ? "पाँच" : n}${feminine ? "वीं" : "वाँ"}`;
};
/** "5 गेंदों में", "1 गेंद में" */
export const hiBalls = (n: number) => `${n} ${n === 1 ? "गेंद" : "गेंदों"}`;

const hiHow = ({ type, fielder, bowler }: OutFacts): string => {
  switch (type) {
    case "caught":
      return fielder ? `कैच आउट, कैच ${fielder} ने पकड़ा` : `कैच आउट, ${bowler || "गेंदबाज़"} ने अपनी ही गेंद पर कैच पकड़ा`;
    case "lbw":
      return "एलबीडब्ल्यू आउट";
    case "run-out":
      return fielder ? `रन आउट, थ्रो ${fielder} का` : "रन आउट";
    case "stumped":
      return fielder ? `स्टंप आउट, स्टंपिंग ${fielder} की` : "स्टंप आउट";
    case "hit-wicket":
      return "हिट विकेट";
    case "bowled":
      return "क्लीन बोल्ड";
    default:
      return "आउट";
  }
};

const HI: CommentaryWords = {
  who: (bowler, striker) => `${bowler} से ${striker} को`,
  openers: (names, bowler) => `पारी की शुरुआत: ${names.join(" और ")}।${bowler ? ` पहला ओवर ${bowler} का।` : ""}`,
  newBatter: (name) => `क्रीज़ पर अब ${name}।`,
  newBowler: (name) => `गेंदबाज़ी में बदलाव, अब गेंद ${name} के हाथ में।`,
  // (Where it went is in shotDetail, which always follows.)
  runs: (n) => `${n} रन।`,
  four: () => "चौका!",
  six: () => "छक्का!",
  noRun: "कोई रन नहीं।",
  wide: (n) => (n > 0 ? `वाइड, और साथ में ${n} रन।` : "वाइड।"),
  noBall: (runs) =>
    `${runs >= 6 ? "नो बॉल, और छक्का!" : runs >= 4 ? "नो बॉल, और चौका!" : runs > 0 ? `नो बॉल, बल्ले से ${runs} रन।` : "नो बॉल।"} अगली गेंद फ्री हिट।`,
  byes: (n, leg) => `${leg ? "लेग बाई" : "बाई"} के ${n} रन${n >= 4 ? ", गेंद सीमा रेखा के पार" : ""}।`,
  penalty: (n) => `पेनल्टी के ${n} रन।`,
  freeHit: (text) => `फ्री हिट: ${text}`,
  how: hiHow,
  out: (o) =>
    `आउट!${hiHow(o) === "आउट" ? "" : ` ${hiHow(o).replace("कैच आउट, ", "")}`}${o.completed > 0 ? `, ${o.completed} रन पूरे` : ""}${o.off === "wide" ? ", वाइड गेंद पर" : o.off ? ", नो बॉल पर" : ""}।`,
  shotDetail: (area, runs, far) => {
    if (runs >= 6) return !area ? "सीधे गेंदबाज़ के सिर के ऊपर से, सीमा रेखा के पार।" : area === "long stop" ? "विकेटकीपर के पीछे, सीमा रेखा के पार।" : `${HI_AREA[area]} के ऊपर से, सीमा रेखा के पार।`;
    if (runs >= 4) return !area ? "सीधे गेंदबाज़ के पास से, सीमा रेखा के पार।" : area === "long stop" ? "विकेटकीपर के पीछे, सीमा रेखा के पार।" : `${HI_AREA[area]} से होकर, सीमा रेखा के पार।`;
    if (!area) return far < 0.75 ? "सीधे, गेंदबाज़ की तरफ।" : "सीधे मैदान में, काफ़ी दूर तक।";
    if (area === "long stop") return far < 0.75 ? "विकेटकीपर की तरफ।" : "विकेटकीपर के पीछे, काफ़ी दूर तक।";
    const near = HI_NEAR[area] ?? HI_AREA[area];
    if (far < 0.4) return `पास ही, ${near} की तरफ।`;
    return far < 0.75 ? `इनफील्ड में, ${near} की तरफ।` : `दूर, डीप ${HI_AREA[area]} की तरफ।`;
  },
  boundaryThere: (n, striker) => `इसी दिशा में ${striker} की ${hiOrdinal(n, true)} बाउंड्री।`,
  side: (side, there, all, striker) => `${striker} के दर्ज ${all} रनों में से ${there} रन ${side === "off" ? "ऑफ" : "लेग"} साइड पर आए हैं।`,
  goldenDuck: "पहली ही गेंद पर आउट, गोल्डन डक।",
  duck: "खाता भी नहीं खुला।",
  fallOfWicket: (total, wickets, overs) => `विकेट गिरा: ${total}/${wickets} (${overs} ओवर)।`,
  hatTrick: (bowler) => `हैट्रिक! ${bowler} की हैट्रिक!`,
  onHatTrick: (bowler) => `${bowler} के पास अब हैट्रिक का मौका।`,
  nthWicket: (n, bowler) => (n === 5 ? `${bowler} के पाँच विकेट पूरे!` : `${bowler} का ${hiOrdinal(n, false)} विकेट।`),
  backToBack: "लगातार दूसरी बाउंड्री।",
  inARow: (n, striker) => `${striker} की लगातार ${n} बाउंड्री!`,
  dropped: (fielder, striker) => `कैच छूटा! ${fielder} के हाथ से मौका निकला${striker ? `, ${striker} को जीवनदान` : ""}।`,
  milestone: (m, striker, runs, balls) => `${striker} का ${m === 50 ? "अर्धशतक" : "शतक"}! ${hiBalls(balls)} में ${runs} रन।`,
  stand: (m, a, b, balls) => `${a} और ${b} के बीच ${m} रन की साझेदारी, ${hiBalls(balls)} में।`,
  teamReach: (team, m, overs) => `${team} के ${m} रन पूरे, ${overs} ओवर में।`,
  targetReached: (team, target) => `${team} ने ${target} रन का लक्ष्य हासिल कर लिया!`,
  chase: (need, left, rate) => `${hiBalls(left)} में ${need} रन चाहिए · RRR ${rate}`,
  overEnd: (over, runs, wickets) => `ओवर ${over} समाप्त · ${runs} रन${wickets ? ` · ${wickets} विकेट` : ""}`,
};

export const wordsOf = (lang: CommentaryLang): CommentaryWords => (lang === "hi" ? HI : EN);
