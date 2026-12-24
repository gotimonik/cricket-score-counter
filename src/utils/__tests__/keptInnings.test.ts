import { createInningsKeeper, idOfInnings, splitInnings } from "../keptInnings";
import type { ScoreStateWirePayload } from "../scoreStateWire";

const first = (runs: number) => ({ teams: ["Lions", "Tigers"], recentEventsByTeams: { Lions: { 0: [{ type: "run", value: runs }] }, Tigers: {} } }) as never;
const state = (score: number, half?: never) =>
  ({ score, teams: ["Lions", "Tigers"], recentEventsByTeams: {}, test: { days: 5, day: 3, ...(half ? { first: half } : {}) } }) as unknown as ScoreStateWirePayload;

test("the short update has only the id of the finished innings", () => {
  const { id, full, short } = splitInnings(state(7, first(4)));
  expect(id).toBe(idOfInnings(first(4)));
  expect(full.test?.first).toEqual(first(4));
  expect(short.test).toEqual({ days: 5, day: 3 });
  expect(short).toMatchObject({ score: 7, firstId: id });
  expect(idOfInnings(first(6))).not.toBe(id);
});

test("without finished innings nothing changes", () => {
  const payload = state(7);
  expect(splitInnings(payload)).toEqual({ id: "", full: payload, short: payload });
  expect(createInningsKeeper().fill(payload)).toBe(payload);
});

test("a viewer puts them back, and says so when it never got them", () => {
  const keeper = createInningsKeeper();
  const one = splitInnings(state(1, first(4)));
  const two = splitInnings(state(2, first(4)));
  expect(keeper.fill(two.short)).toBeNull();
  keeper.fill(one.full);
  expect(keeper.fill(two.short)).toEqual(two.full);
  // Undone back into the second innings and changed: other innings, another id.
  expect(keeper.fill(splitInnings(state(3, first(6))).short)).toBeNull();
});
