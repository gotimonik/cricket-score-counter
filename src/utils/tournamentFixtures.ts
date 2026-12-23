import { buildTournamentSchedule, matchFixtures, type SavedSchedule } from "./fixtureSchedule";
import { buildPlayoffPlan, isPlayoffMatch } from "./playoffs";

/** GET /api/v1/live/:code/fixtures?key=… (stream overlay). */
export type LiveFixturesResponse = {
  tournament: { name: string; logoUrl: string; format: string } & SavedSchedule;
  currentMatchId: string;
  teams: Array<{ id: string; name: string; logoUrl: string }>;
  /** Team ids in points-table order. */
  standings: string[];
  matches: Array<{
    id: string;
    team1Id: string;
    team2Id: string;
    fixtureId?: string;
    team1Name: string;
    team2Name: string;
    status: string;
    stage: string;
    playoffSlot: string;
    winnerTeamId: string;
    date: string;
  }>;
};

export type UpcomingSide = { name: string; logoUrl: string } | { seed: string };

export type UpcomingMatch = {
  key: string;
  /** "Match 7", "Match 7 · Group A", "Semi-final 1", "Final". */
  label: string;
  team1: UpcomingSide;
  team2: UpcomingSide;
};

/**
 * A tournament's matches still to be played, in order: league fixtures in
 * the same numbered round-robin order as the tournament pages, then the
 * knockouts (league format) with seeds like "1st" / "Winner SF1"
 * until the teams are known. Started and finished matches are left out.
 */
export function upcomingMatches(data: LiveFixturesResponse | null): UpcomingMatch[] {
  if (!data) return [];
  const result: UpcomingMatch[] = [];
  const teamSide = (t: { name: string; logoUrl: string }): UpcomingSide => ({ name: t.name, logoUrl: t.logoUrl });

  const league = data.matches
    .filter((m) => !isPlayoffMatch(m))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const schedule = buildTournamentSchedule(data.teams, data.tournament);
  const played = matchFixtures(schedule, league);
  for (const fixture of schedule) {
    const match = played.get(fixture.key);
    if (!match || match.status === "scheduled") {
      result.push({
        key: `L${fixture.number}`,
        label: `Match ${fixture.number}${fixture.group ? ` · ${fixture.group}` : ""}`,
        team1: teamSide(fixture.team1),
        team2: teamSide(fixture.team2),
      });
    }
  }

  if (data.tournament.format === "league") {
    const plan = buildPlayoffPlan(
      data.teams,
      data.standings,
      data.matches.map((m) => ({ ...m, stage: m.stage || "league", playoffSlot: m.playoffSlot || "" })),
      data.tournament,
    );
    plan
      .filter((p) => !p.match || p.match.status === "scheduled")
      .forEach((p) =>
        result.push({
          key: p.slot,
          label: p.label,
          team1: p.team1 ? teamSide(p.team1) : { seed: p.seed1 },
          team2: p.team2 ? teamSide(p.team2) : { seed: p.seed2 },
        }),
      );
  }
  return result;
}
