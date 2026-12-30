import AuthService from "../AuthService";
import TournamentService from "../TournamentService";

/** The server's photo link has to survive the clean-up of its answer, or the squads show initials. */
test("keeps the photo of a player in a team", async () => {
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
  jest.spyOn(AuthService, "request").mockResolvedValue({
    tournament: {
      id: "t1",
      name: "Cup",
      teams: [{ id: "a", name: "A", players: [
        { id: "1", playerId: "p1", name: "Viraj", avatarUrl: "/api/v1/players/p1/avatar?v=5" },
        { id: "2", name: "Deval", avatarUrl: "" },
      ] }],
    },
  });
  const tournament = await TournamentService.getTournament("t1");
  expect(tournament?.teams?.[0].players.map((p) => p.avatarUrl || "")).toEqual(["/api/v1/players/p1/avatar?v=5", ""]);
});
