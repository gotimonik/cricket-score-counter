import AuthService from "./AuthService";

export type PlatformTotals = {
  players: number;
  /** Those with their own account; the others were added by scorers and organizers. */
  registeredPlayers: number;
  teams: number;
  tournaments: number;
  matches: number;
};

export type PlatformStats = {
  totalUsers: number;
  activeUsers: number;
  /** Missing on older servers, or when counting failed. */
  totals?: PlatformTotals;
};

type StatsResponse = Partial<PlatformStats> & {
  data?: Partial<PlatformStats>;
};

const asCount = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : 0;

export const StatsService = {
  getStats: async (): Promise<PlatformStats> => {
    const data = await AuthService.request<StatsResponse>("/stats", {
      method: "GET",
    });
    const source = data.data ?? data;
    return {
      totalUsers: asCount(source.totalUsers),
      activeUsers: asCount(source.activeUsers),
      ...(source.totals
        ? {
            totals: {
              players: asCount(source.totals.players),
              registeredPlayers: asCount(source.totals.registeredPlayers),
              teams: asCount(source.totals.teams),
              tournaments: asCount(source.totals.tournaments),
              matches: asCount(source.totals.matches),
            },
          }
        : {}),
    };
  },
};

export default StatsService;
