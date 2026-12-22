import { cameraLinkFrom } from "../liveStream";

test("the camera link keeps the match and its key", () => {
  expect(cameraLinkFrom("https://www.cricket-score-counter.com/overlay/TABC234?key=a%2Bb&x=5")).toBe(
    "https://www.cricket-score-counter.com/camera/TABC234?key=a%2Bb",
  );
});
