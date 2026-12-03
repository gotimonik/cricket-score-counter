import { buildOverlayUrl } from "../StreamOverlayEditor";

test("builds a link that keeps the chosen spot, size and options", () => {
  expect(
    buildOverlayUrl("https://www.cricket-score-counter.com/overlay/ABC123?old=1", {
      x: 12.4, y: 99.6, scale: 1.5, light: true, players: false, balls: true,
    }),
  ).toBe("https://www.cricket-score-counter.com/overlay/ABC123?x=12&y=100&scale=1.5&theme=light&players=0");
  expect(
    buildOverlayUrl("https://www.cricket-score-counter.com/overlay/ABC123", {
      x: 50, y: 100, scale: 1, light: false, players: true, balls: true,
    }),
  ).toBe("https://www.cricket-score-counter.com/overlay/ABC123?x=50&y=100");
});
