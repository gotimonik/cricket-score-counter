import type { OverlayDemo } from "../components/streamOverlay/demo";
import type { Moment } from "../components/streamOverlay/moments";
import type { ScoreState } from "../types/cricket";
import { DUMMY_TEAMS, dummyMatch } from "./dummyMatch";
import { computeInnings, type OversMap } from "./matchStats";
import type { OverlaySceneExtra, OverlaySceneKind } from "./streamOverlay";

/*
 * The made-up match of the stream graphics catalogue (/stream-graphics): two
 * invented teams in a chase, always the same one. All figures on the cards are
 * worked out from its balls, as in a real match.
 */
export const DEMO_TEAMS = ["Harbour Hawks", "Mango City XI"] as const;
const [HAWKS, MANGO] = DEMO_TEAMS;
/** 117 for 3 after 12.2 overs, 57 more to win. */
const SEED = 528;

const state = JSON.parse(
  JSON.stringify(dummyMatch("t20", SEED).state).split(DUMMY_TEAMS[0]).join(HAWKS).split(DUMMY_TEAMS[1]).join(MANGO),
) as ScoreState & { dummy?: boolean };
delete state.dummy;
// The scoring screen keeps these figures next to the balls, and the bar reads them.
const figuresOf = (side: string, other: string) => computeInnings((state.recentEventsByTeams?.[side] ?? {}) as OversMap, side, other);
const [first, chase] = [figuresOf(HAWKS, MANGO), figuresOf(MANGO, HAWKS)];
const sheet = (bat: typeof first, bowl: typeof first) => ({
  batting: Object.fromEntries(bat.batting.map((b) => [b.name, { runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, out: b.out }])),
  bowling: Object.fromEntries(bowl.bowling.map((b) => [b.name, { balls: b.balls, runsConceded: b.runs, wickets: b.wickets }])),
});
state.playerScorecardByTeam = { [HAWKS]: sheet(first, chase), [MANGO]: sheet(chase, first) };
export const DEMO_STATE: ScoreState = state;
export const DEMO_PLAYERS = {
  striker: state.activePlayers?.striker ?? "",
  nonStriker: state.activePlayers?.nonStriker ?? "",
  bowler: state.activePlayers?.bowler ?? "",
};

const roster = (team: string) => state.playerRosterByTeam?.[team] ?? [];
const TEAMS = [HAWKS, MANGO, "Royal Strikers", "Coastal Kings"];
const team = (name: string) => ({ id: name, name, logoUrl: "" });
const row = (name: string, played: number, won: number, netRunRate: number) => ({ team: name, group: "", logoUrl: "", played, won, lost: played - won, tied: 0, points: won * 2, netRunRate });
const preview = (name: string, matches: number, runs: number, average: number, strikeRate: number, highest: string, wickets: number, economy: number, best: string) => ({
  playerId: "", name, battingStyle: "Right hand bat", bowlingStyle: "Right arm medium", matches,
  batting: { innings: matches, runs, average, strikeRate, highest, last: null, usualDismissal: null, favouriteZone: null },
  bowling: { innings: matches, wickets, economy, best, last: null },
});
const key = (side: string, name: string) => `${side.toLowerCase()}|${name.toLowerCase()}`;

export const OVERLAY_DEMO: OverlayDemo = {
  state,
  tournamentName: "Sunday Premier League",
  squads: [HAWKS, MANGO].map((name) => ({ name, players: roster(name).map((p) => ({ name: p })) })),
  sponsors: ["Your main sponsor", "Your second sponsor", "The sports shop"].map((name, i) => ({ id: String(i), name, logoUrl: "", link: "", dark: i === 1 })),
  fixtures: {
    tournament: { name: "Sunday Premier League", logoUrl: "", format: "league", fixtures: [], scheduleMode: "auto" } as unknown as OverlayDemo["fixtures"]["tournament"],
    currentMatchId: "", teams: TEAMS.map(team), standings: [...TEAMS], matches: [],
  },
  stats: {
    points: [row(MANGO, 3, 3, 1.42), row(HAWKS, 3, 2, 0.61), row("Royal Strikers", 3, 1, -0.38), row("Coastal Kings", 3, 0, -1.55)],
    topRuns: [{ name: roster(MANGO)[0], team: MANGO, value: 186, detail: "3 matches" }, { name: roster(HAWKS)[1], team: HAWKS, value: 151, detail: "3 matches" }, { name: roster(MANGO)[2], team: MANGO, value: 128, detail: "3 matches" }],
    topWickets: [{ name: roster(HAWKS)[7], team: HAWKS, value: 8, detail: "3 matches" }, { name: roster(MANGO)[8], team: MANGO, value: 7, detail: "3 matches" }, { name: roster(HAWKS)[9], team: HAWKS, value: 5, detail: "3 matches" }],
    topSixes: [{ name: roster(MANGO)[0], team: MANGO, value: 11, detail: "3 matches" }, { name: roster(HAWKS)[1], team: HAWKS, value: 9, detail: "3 matches" }, { name: roster(HAWKS)[3], team: HAWKS, value: 6, detail: "3 matches" }],
    toss: { winner: MANGO, decision: "bowl" },
  },
  previews: Object.fromEntries([
    [key(MANGO, DEMO_PLAYERS.striker), preview(DEMO_PLAYERS.striker, 41, 1284, 36.7, 142.8, "97*", 12, 7.9, "3/18")],
    [key(MANGO, DEMO_PLAYERS.nonStriker), preview(DEMO_PLAYERS.nonStriker, 36, 902, 30.1, 131.4, "74", 4, 8.6, "2/21")],
    [key(HAWKS, DEMO_PLAYERS.bowler), preview(DEMO_PLAYERS.bowler, 52, 318, 14.5, 118.2, "41", 67, 6.8, "5/22")],
  ]),
};

const { striker, nonStriker, bowler } = DEMO_PLAYERS;
/** Every animation, with the match's own players in it. */
export const DEMO_MOMENTS: { label: string; when: string; moment: Moment }[] = [
  { label: "Four", when: "On every four", moment: { kind: "four", batter: striker, batterLine: "43 (22)", bowler } },
  { label: "Six", when: "On every six", moment: { kind: "six", batter: striker, batterLine: "45 (22)", bowler } },
  { label: "Wicket", when: "On every wicket", moment: { kind: "wicket", batter: striker, how: `b ${bowler}`, bowler } },
  { label: "Run out", when: "When a batter is run out", moment: { kind: "wicket", batter: nonStriker, how: "run out", bowler, runOut: true } },
  { label: "No ball", when: "Before the free hit", moment: { kind: "noBall", batter: striker, bowler, detail: "1 run" } },
  { label: "Free hit", when: "On the ball after a no ball", moment: { kind: "freeHit", batter: striker } },
  { label: "Fifty", when: "Fifties and hundreds", moment: { kind: "milestone", title: "Fifty", name: striker, detail: "51 off 25 balls, 4 fours, 4 sixes" } },
  { label: "Hat-trick", when: "And when a bowler is on one", moment: { kind: "milestone", title: "Hat-trick", name: bowler, detail: "3 wickets in 3 balls" } },
  { label: "Five wickets", when: "Three, four and five in an innings", moment: { kind: "milestone", title: "5-wicket haul", name: bowler, detail: "5/22 (3.4)" } },
  { label: "Partnership", when: "Every fifty together", moment: { kind: "milestone", title: "50 partnership", name: `${striker} & ${nonStriker}`, detail: "50 off 34 balls" } },
  { label: "Batter out", when: "After every wicket", moment: { kind: "out", batter: { name: striker, runs: 39, balls: 22, fours: 3, sixes: 3, out: true, dismissal: `c ${roster(HAWKS)[2]} b ${bowler}`, position: 2 }, team: MANGO, fallScore: "117/4", partnership: "38 (24)" } },
  { label: "New batter", when: "When the next one walks in", moment: { kind: "newBatter", name: roster(MANGO)[5], team: MANGO, position: 6, teamScore: "117/4", context: "Need 57 off 45" } },
  { label: "New bowler", when: "Before each over", moment: { kind: "bowler", name: bowler, team: HAWKS, figures: "2/19 (2)", economy: "9.50", firstOver: false } },
  { label: "Replay", when: "When you press Replay", moment: { kind: "replay" } },
];

type DemoCard = { label: string; kind: OverlaySceneKind; extra?: OverlaySceneExtra };
const pick = (name: string, side: string) => ({ name, team: side });
/** Every card, grouped as people look for them. */
export const DEMO_CARDS: { title: string; cards: DemoCard[] }[] = [
  { title: "The match", cards: [
    { label: "Match summary", kind: "summary" },
    { label: "Runs needed", kind: "equation" },
    { label: "Toss", kind: "toss" },
    { label: "Compare teams", kind: "teams" },
    { label: "Your message", kind: "message", extra: { message: { title: "Drinks break", detail: "Back in five minutes" } } },
  ] },
  { title: "Players", cards: [
    { label: "Player", kind: "player", extra: { player: pick(striker, MANGO) } },
    { label: "Batter against bowler", kind: "compare", extra: { players: [pick(striker, MANGO), pick(bowler, HAWKS)] } },
    { label: "Both squads", kind: "squads" },
    { label: "One squad", kind: "squad", extra: { team: MANGO } },
    { label: "Top performers", kind: "mvp" },
  ] },
  { title: "The innings", cards: [
    { label: "Batting card", kind: "batting", extra: { team: HAWKS } },
    { label: "Bowling card", kind: "bowling", extra: { team: MANGO } },
    { label: "Partnerships", kind: "partnership" },
    { label: "Fall of wickets", kind: "fow" },
    { label: "Last five overs", kind: "overs" },
  ] },
  { title: "Graphs", cards: [
    { label: "Runs in each over", kind: "manhattan" },
    { label: "Worm", kind: "worm" },
    { label: "Run rate", kind: "runrate" },
    { label: "Wagon wheel", kind: "wagon", extra: { team: HAWKS } },
  ] },
  { title: "The tournament", cards: [
    { label: "Points table", kind: "points" },
    { label: "Next matches", kind: "fixtures" },
    { label: "Most runs", kind: "topRuns" },
    { label: "Most wickets", kind: "topWickets" },
    { label: "Most sixes", kind: "topSixes" },
    { label: "Sponsors", kind: "sponsors" },
  ] },
];
