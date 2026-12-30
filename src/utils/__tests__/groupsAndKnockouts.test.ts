import { buildTournamentSchedule } from "../fixtureSchedule";
import { buildPlayoffPlan, describeKnockouts, isLeagueComplete, knockoutSize, ordinal, oversForSlot, type PlayoffMatchLike } from "../playoffs";
import { dealIntoGroups, tablesByGroup } from "../tournamentGroups";

const makeTeams = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String.fromCharCode(97 + i), name: `Team ${String.fromCharCode(65 + i)}` }));
const makeGroups = (...lists: string[]) => lists.map((ids, i) => ({ id: `g${i}`, name: `Group ${String.fromCharCode(65 + i)}`, teamIds: ids.split("") }));

type Schedule = NonNullable<Parameters<typeof buildTournamentSchedule>[1]>;
const playLeague = (teams: ReturnType<typeof makeTeams>, schedule: Schedule): PlayoffMatchLike[] =>
  buildTournamentSchedule(teams, schedule).map((f) => ({ id: f.key, team1Id: f.team1.id, team2Id: f.team2.id, status: "completed", stage: "league" }));
const pairs = (plan: ReturnType<typeof buildPlayoffPlan>) => plan.map((p) => `${p.slot} ${p.team1?.id ?? p.seed1} v ${p.team2?.id ?? p.seed2}`);
const won = (slot: string, a: string, b: string, winner = a): PlayoffMatchLike => ({
  id: slot, team1Id: a, team2Id: b, status: "completed", stage: slot.startsWith("Q") ? "quarter_final" : slot === "F" ? "final" : "semi_final", playoffSlot: slot, winnerTeamId: winner,
});

test("older tournaments keep their semi-finals and final", () => {
  expect([2, 3, 4, 12].map((n) => knockoutSize(n, null))).toEqual([0, 2, 4, 4]);
  expect(pairs(buildPlayoffPlan(makeTeams(5), ["a", "b", "c", "d", "e"], []))).toEqual(["SF1 1st v 4th", "SF2 2nd v 3rd", "F Winner SF1 v Winner SF2"]);
  expect(pairs(buildPlayoffPlan(makeTeams(3), ["a", "b", "c"], []))).toEqual(["F 1st v 2nd"]);
});

test("teams only play their own group, and never twice in a row", () => {
  const schedule = { groups: makeGroups("abcd", "efgh") };
  const list = buildTournamentSchedule(makeTeams(8), schedule);
  expect(list).toHaveLength(12);
  expect(list.every((f) => f.group)).toBe(true);
  expect(list.map((f) => f.number)).toEqual(list.map((_, i) => i + 1));
  list.slice(1).forEach((f, i) => {
    const before = [list[i].team1.id, list[i].team2.id];
    expect(before).not.toContain(f.team1.id);
    expect(before).not.toContain(f.team2.id);
  });
});

test("two groups, quarter-finals: from seeds to a champion", () => {
  const teams = makeTeams(8);
  const schedule = { groups: makeGroups("abcd", "efgh"), knockoutTeams: 8 };
  const standings = "aebfcgdh".split("");
  const plan0 = buildPlayoffPlan(teams, standings, [], schedule);
  expect(pairs(plan0).slice(0, 5)).toEqual([
    "QF1 1st in Group A v 4th in Group B",
    "QF2 2nd in Group B v 3rd in Group A",
    "QF3 1st in Group B v 4th in Group A",
    "QF4 2nd in Group A v 3rd in Group B",
    "SF1 Winner QF1 v Winner QF2",
  ]);
  expect(plan0.some((p) => p.ready || p.open)).toBe(false);
  const league = playLeague(teams, schedule);
  expect(pairs(buildPlayoffPlan(teams, standings, league, schedule)).slice(0, 4)).toEqual(["QF1 a v h", "QF2 f v c", "QF3 e v d", "QF4 b v g"]);
  const quarters = [won("QF1", "a", "h"), won("QF2", "f", "c", "c"), won("QF3", "e", "d"), won("QF4", "b", "g")];
  const after = buildPlayoffPlan(teams, standings, [...league, ...quarters], schedule);
  expect(pairs(after).slice(4)).toEqual(["SF1 a v c", "SF2 e v b", "F Winner SF1 v Winner SF2"]);
  // Knockouts don't count as league matches.
  expect(isLeagueComplete(teams, quarters, schedule)).toBe(false);
});

test("four groups: winners meet another group's runner-up", () => {
  const teams = makeTeams(16);
  const schedule = { groups: makeGroups("abcd", "efgh", "ijkl", "mnop"), knockoutTeams: 8 };
  const standings = teams.map((t) => t.id);
  expect(pairs(buildPlayoffPlan(teams, standings, playLeague(teams, schedule), schedule)).slice(0, 4)).toEqual(["QF1 a v f", "QF2 i v n", "QF3 e v b", "QF4 m v j"]);
});

test("three groups: the best third-placed teams fill up, and group mates don't meet first", () => {
  const teams = makeTeams(12);
  const schedule = { groups: makeGroups("abcd", "efgh", "ijkl"), knockoutTeams: 8 };
  // Winners a e i, runners-up b f j, thirds c g k (c and g are the best two).
  const standings = "aeibfjcgkdhl".split("");
  const plan = buildPlayoffPlan(teams, standings, playLeague(teams, schedule), schedule).slice(0, 4);
  const inPlan = plan.flatMap((p) => [p.team1!.id, p.team2!.id]).sort().join("");
  expect(inPlan).toBe("abcefgij");
  const groupOf = (id: string) => schedule.groups.findIndex((g) => g.teamIds.includes(id));
  plan.forEach((p) => expect(groupOf(p.team1!.id)).not.toBe(groupOf(p.team2!.id)));
  expect(describeKnockouts(8, 3)).toBe("The top 2 of each group and the 2 best 3rd-placed teams go to the quarter-finals.");
});

test("a match without a winner lets the organizer choose", () => {
  const teams = makeTeams(4);
  const schedule = { knockoutTeams: 4 };
  const league = playLeague(teams, schedule);
  const plan = buildPlayoffPlan(teams, ["a", "b", "c", "d"], [...league, won("SF1", "a", "d", ""), won("SF2", "b", "c")], schedule);
  const final = plan[2];
  expect([final.team1, final.team2?.id, final.ready, final.open]).toEqual([undefined, "b", false, true]);
});

test("a group without matches means the league isn't finished", () => {
  const teams = makeTeams(4);
  const schedule = { scheduleMode: "custom" as const, fixtures: [{ id: "1", team1Id: "a", team2Id: "b" }], groups: makeGroups("ab", "cd"), knockoutTeams: 2 };
  expect(isLeagueComplete(teams, playLeague(teams, schedule), schedule)).toBe(false);
});

test("too few teams for the chosen round, no knockouts, and the words for it", () => {
  expect(knockoutSize(6, 8)).toBe(4);
  expect(buildPlayoffPlan(makeTeams(8), [], [], { knockoutTeams: 0 })).toEqual([]);
  expect(describeKnockouts(4, 0)).toBe("The top 4 go to the semi-finals.");
  expect(describeKnockouts(4, 4)).toBe("The winner of each group goes to the semi-finals.");
  expect(describeKnockouts(4, 3)).toBe("The winner of each group and the best runner-up go to the semi-finals.");
  expect([1, 2, 3, 4, 11, 12, 21].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "21st"]);
  expect(["", "QF2", "SF1", "F"].map((s) => oversForSlot({ oversPerMatch: 8, quarterFinalOvers: 10, finalOvers: 12 }, s))).toEqual([8, 10, 8, 12]);
});

test("dealing teams out and splitting the table", () => {
  expect(dealIntoGroups("abcdefg".split(""), 3).map((g) => g.join(""))).toEqual(["afg", "be", "cd"]);
  const rows = "cabd".split("").map((teamId) => ({ teamId }));
  expect(tablesByGroup(rows, makeGroups("ab", "c")).map((t) => `${t.name}: ${t.rows.map((r) => r.teamId).join("")}`)).toEqual(["Group A: ab", "Group B: c", "Not in a group: d"]);
});

test("one semi-final: the 1st waits in the final for the winner of 2nd v 3rd", () => {
  const teams = makeTeams(6);
  const schedule = { knockoutTeams: 3 };
  const standings = "bcadef".split("");
  expect(pairs(buildPlayoffPlan(teams, standings, [], schedule))).toEqual(["SF1 2nd v 3rd", "F 1st v Winner SF1"]);
  const league = playLeague(teams, schedule);
  const before = buildPlayoffPlan(teams, standings, league, schedule);
  expect(pairs(before)).toEqual(["SF1 c v a", "F b v Winner SF1"]);
  // The final can't start before the semi-final is over.
  expect(before.map((p) => [p.ready, p.open])).toEqual([[true, true], [false, false]]);
  const after = buildPlayoffPlan(teams, standings, [...league, won("SF1", "c", "a", "a")], schedule);
  expect([after[1].team1?.id, after[1].team2?.id, after[1].ready]).toEqual(["b", "a", true]);
  // A semi-final without a winner: the organizer chooses.
  const tied = buildPlayoffPlan(teams, standings, [...league, won("SF1", "c", "a", "")], schedule);
  expect([tied[1].team1?.id, tied[1].ready, tied[1].open]).toEqual(["b", false, true]);
  // From two groups: both winners and the best runner-up, best first.
  const grouped = { knockoutTeams: 3, groups: makeGroups("abc", "def") };
  expect(pairs(buildPlayoffPlan(teams, "daebcf".split(""), playLeague(teams, grouped), grouped))).toEqual(["SF1 a v e", "F d v Winner SF1"]);
  expect([knockoutSize(2, 3), knockoutSize(3, 3), knockoutSize(3, 4)]).toEqual([2, 3, 2]);
});
