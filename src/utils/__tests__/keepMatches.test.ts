import type { ScoreState } from "../../types/cricket";
import PlayerMatchService from "../../services/PlayerMatchService";
import { getCompletedMatches, saveCompletedMatch } from "../completedMatches";
import { keepMatches, phoneOnlyMatches } from "../keepMatches";

const snapshot = {
  teams: ["Lions", "Tigers"],
  winningTeam: "",
  recentEventsByTeams: { Lions: { 0: [{ type: "run", value: 4 }] }, Tigers: { 0: [{ type: "run", value: 1 }] } },
} as unknown as ScoreState;

test("a match scored without an account goes into it when asked, once; a failed one stays", async () => {
  localStorage.clear();
  saveCompletedMatch(snapshot, "Lions");
  saveCompletedMatch(snapshot, "Lions", { phoneOnly: true, clientMatchId: "T1" });
  // Ids are made from the clock.
  await new Promise((r) => setTimeout(r, 5));
  saveCompletedMatch(snapshot, "Tigers", { phoneOnly: true, clientMatchId: "T2" });
  expect(phoneOnlyMatches().map((m) => m.clientMatchId)).toEqual(["T2", "T1"]);

  const save = jest.spyOn(PlayerMatchService, "saveMatch").mockResolvedValueOnce({} as never).mockRejectedValueOnce(new Error("offline"));
  expect(await keepMatches(phoneOnlyMatches())).toBe(1);
  expect(save.mock.calls[0][0]).toMatchObject({ clientMatchId: "T1", status: "completed", snapshot: { winningTeam: "Lions" } });
  expect(phoneOnlyMatches().map((m) => m.clientMatchId)).toEqual(["T2"]);
  // Nothing is lost from the phone.
  expect(getCompletedMatches()).toHaveLength(3);
});
