import type { AuctionPlayer, AuctionState } from "../../services/AuctionService";
import { auctionHighlights } from "../auctionHighlights";
import { inkOn, letters } from "../auctionLook";

const player = (id: string, price: number, more: Partial<AuctionPlayer> = {}) => ({ id, name: `Player ${id}`, base: 100, status: "sold", teamId: "a", price, retained: false, bids: 1, ...more }) as AuctionPlayer;
const state = (players: AuctionPlayer[], fans: AuctionState["fans"] = []) =>
  ({
    auction: { unit: "pts" },
    players,
    fans,
    teams: [{ id: "a", name: "Hawks", count: 3, left: 200 }, { id: "b", name: "Kings", count: 1, left: 900 }],
  }) as unknown as AuctionState;

describe("auctionHighlights", () => {
  it("names each player once, and leaves out what didn't happen", () => {
    const all = auctionHighlights(state([player("1", 900, { bids: 12 }), player("2", 400, { bids: 9, teamId: "b" }), player("3", 300), player("4", 5000, { retained: true })], [{ name: "Asha", points: 15, hits: 2 }]));
    expect(all.map((h) => [h.title, h.name])).toEqual([
      ["Most expensive", "Player 1"], ["Biggest fight", "Player 2"], ["Biggest jump", "Player 3"], ["Careful with money", "Kings"], ["Best at guessing prices", "Asha"],
    ]);
    expect(all[1].text).toBe("9 bids, then 400 pts to Kings");
    expect(auctionHighlights(state([player("1", 100)])).map((h) => h.title)).toEqual(["Most expensive", "Careful with money"]);
  });
  it("is empty without a sale, and works with an older server that doesn't count bids", () => {
    expect(auctionHighlights(state([player("1", 0, { status: "unsold" })]))).toEqual([]);
    expect(auctionHighlights(state([player("1", 100, { bids: undefined })]))[0].name).toBe("Player 1");
  });
});

describe("auction look", () => {
  it("writes letters that can be read on every team colour", () => {
    expect([inkOn("#ffe14d"), inkOn("#ffffff"), inkOn("#c8202f"), inkOn("#0f2e25")]).toEqual(["#0f2e25", "#0f2e25", "#ffffff", "#ffffff"]);
  });
  it("takes the first letters of a name", () => {
    expect([letters("Dev"), letters("Tapi River Kings XI"), letters(" 11 stars ")]).toEqual(["DE", "TRK", "1S"]);
  });
});
