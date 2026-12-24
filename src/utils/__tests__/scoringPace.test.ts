import { createPaceGuard } from "../scoringPace";

const burst = (guard: ReturnType<typeof createPaceGuard>, start: number, gap = 500) =>
  Array.from({ length: 6 }, (_, i) => guard.ball(start + i * gap));

test("two warnings, then a pause", () => {
  const guard = createPaceGuard();
  expect(burst(guard, 0)).toEqual([null, null, null, null, null, "first"]);
  expect(burst(guard, 60_000).pop()).toBe("second");
  expect(burst(guard, 120_000).pop()).toBe("pause");
});

test("5 balls in 5 seconds, or 6 a little slower, are fine", () => {
  const guard = createPaceGuard();
  expect(burst(guard, 0, 1001)).toEqual(Array(6).fill(null));
  expect(burst(createPaceGuard(), 0, 1000).pop()).toBe("first");
});

test("balls taken back don't count", () => {
  const guard = createPaceGuard();
  for (let i = 0; i < 20; i += 1) {
    expect(guard.ball(i * 100)).toBeNull();
    guard.undo();
  }
});

test("catching up: no more warnings until the next innings", () => {
  const guard = createPaceGuard();
  guard.catchingUp();
  expect(burst(guard, 0).pop()).toBeNull();
  guard.reset();
  expect(burst(guard, 60_000).pop()).toBe("first");
});
