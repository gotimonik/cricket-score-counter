import React from "react";
import { PlayerStatsService, type PlayerPreview } from "../services/PlayerStatsService";

const key = (team: string, name: string) => `${team.trim().toLowerCase()}|${name.trim().toLowerCase()}`;

/**
 * Career previews of both squads' linked players, fetched once per match.
 * Returns a lookup by team and player name (undefined when there's none).
 */
export const useSquadPreviews = (
  teams: string[],
  opts: { enabled: boolean; tournamentMatchId?: string; code?: string },
) => {
  const [map, setMap] = React.useState<Record<string, PlayerPreview>>({});
  const [team1 = "", team2 = ""] = teams;
  const { enabled, tournamentMatchId, code } = opts;
  React.useEffect(() => {
    if (!enabled || !team1 || !team2) return;
    let cancelled = false;
    PlayerStatsService.squadPreviews([team1, team2], { tournamentMatchId, code })
      .then(({ previews }) => {
        if (cancelled) return;
        const next: Record<string, PlayerPreview> = {};
        Object.entries(previews ?? {}).forEach(([team, players]) =>
          Object.entries(players ?? {}).forEach(([name, p]) => {
            next[key(team, name)] = p;
          }),
        );
        setMap(next);
      })
      .catch(() => {
        // Offline, signed out or no linked players: no cards.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, team1, team2, tournamentMatchId, code]);
  return React.useCallback((team: string, name: string): PlayerPreview | undefined => map[key(team, name)], [map]);
};
