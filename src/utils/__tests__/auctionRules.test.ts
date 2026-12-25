import { bidProblem, guessPoints, maxBidFor, nextBid, teamMoney, type AuctionRules } from "../auctionRules";
import { amountText, readAmount } from "../auctionMoney";
import { parseTable, playersFromRows, toCsv } from "../auctionImport";
import { mergeUpdate } from "../../hooks/useAuction";
import { suggestSteps } from "../../components/auction/demo";
import { hasAds, isAuctionRoom } from "../adRules";

const rules: AuctionRules = {
  basePrice: 100, minSquad: 3, maxSquad: 4, keepReserve: true,
  steps: [{ from: 0, step: 20 }, { from: 200, step: 50 }],
  categories: [{ id: "star", name: "Star", basePrice: 500, maxPerTeam: 1 }],
};

test("the first bid is the base price, then the steps grow with the price", () => {
  expect([nextBid(rules.steps, null, 100), nextBid(rules.steps, 100, 100), nextBid(rules.steps, 180, 100), nextBid(rules.steps, 200, 100)]).toEqual([100, 120, 200, 250]);
});

test("a team keeps enough for the places it still has to fill", () => {
  const empty = teamMoney(1000, 0, []);
  expect(maxBidFor(rules, empty)).toBe(800);
  expect(bidProblem(rules, empty, "", 800)).toBe("");
  expect(bidProblem(rules, empty, "", 820)).toMatch(/too little/);
  expect(maxBidFor({ ...rules, keepReserve: false }, empty)).toBe(1000);
  const two = teamMoney(1000, 50, [{ price: 300, category: "star" }, { price: 100, category: "" }]);
  expect(two.left).toBe(650);
  expect(maxBidFor(rules, two)).toBe(650);
  expect(bidProblem(rules, two, "star", 500)).toMatch(/Star/);
  expect(bidProblem(rules, { ...two, count: 4 }, "", 100)).toMatch(/full/);
});

test("points for a guess", () => {
  expect([guessPoints(500, 500), guessPoints(460, 500), guessPoints(400, 500), guessPoints(300, 500)]).toEqual([10, 5, 2, 0]);
});

test("amounts as people write and say them", () => {
  expect(["1,20,000", "1.2 lakh", "2cr", "50k", "₹500", "abc", "1.5"].map(readAmount)).toEqual([120000, 120000, 20000000, 50000, 500, NaN, NaN]);
  expect([amountText(120000, "pts"), amountText(250000, "₹"), amountText(12500000, "₹"), amountText(123456, "₹")]).toEqual(["1,20,000 pts", "₹2.5 lakh", "₹1.25 crore", "₹1,23,456"]);
});

test("players out of a sheet with headings", () => {
  const rows = parseTable('Sr No,Player Name,Mobile No,Playing Role,Base Price\n1,"Rohan, Jr",98765 43210,WK,2000\n2,Arjun,,Batsman,');
  expect(playersFromRows(rows)).toEqual([
    { name: "Rohan, Jr", phone: "98765 43210", role: "WK", basePrice: 2000 },
    { name: "Arjun", role: "Batsman", basePrice: undefined },
  ]);
});

test("players typed one on each line", () => {
  expect(playersFromRows(parseTable("1. Rohan Pillai, Wicketkeeper, 98765 43210\nKabir\tBowler\nJust A Name")).map((p) => [p.name, p.role, p.phone])).toEqual([
    ["Rohan Pillai", "Wicketkeeper", "98765 43210"], ["Kabir\tBowler", undefined, undefined], ["Just A Name", undefined, undefined],
  ]);
  expect(playersFromRows(parseTable("Kabir\tBowler\t2000\tStar"))).toEqual([{ name: "Kabir", role: "Bowler", basePrice: 2000, category: "Star" }]);
});

test("a cell can't become a formula in Excel", () => {
  expect(toCsv([["=1+1", 'say "hi"', 5]])).toBe('\uFEFF\'=1+1,"say ""hi""",5');
});

test("an update changes the player on both lists", () => {
  const p = { id: "a", name: "A", status: "available" };
  const state = { rev: 1, players: [p], manage: { players: [{ ...p, phone: "1" }] }, me: { host: true } } as never;
  const next = mergeUpdate(state, { rev: 2, players: [{ ...p, status: "sold" }] } as never);
  expect(next.rev).toBe(2);
  expect(next.players[0].status).toBe("sold");
  expect(next.manage!.players[0]).toMatchObject({ status: "sold", phone: "1" });
});

test("suggested steps climb", () => {
  expect(suggestSteps(1000)).toEqual([{ from: 0, step: 200 }, { from: 5000, step: 500 }, { from: 20000, step: 1000 }]);
  expect(suggestSteps(1)).toEqual([{ from: 0, step: 1 }]);
});

test("no ads where people bid", () => {
  expect(["/auction/AB2C3D4/desk", "/auction/AB2C3D4/team", "/auction/new", "/auction/AB2C3D4/screen"].map(hasAds)).toEqual([false, false, false, false]);
  expect([isAuctionRoom("/auction"), isAuctionRoom("/auction/AB2C3D4")]).toEqual([false, false]);
});
