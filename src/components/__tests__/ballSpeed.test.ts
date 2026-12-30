import { BallFinder, readSpeed, widthAcross, type BallKind } from "../../utils/ballSpeed";
import { timeScale } from "../../utils/videoSpeed";

const W = 320;
const H = 90;

/** A small made-up video: a red ball of `width` pixels crosses at `pxPerSecond`, with blur. */
const film = (pxPerSecond: number, width: number, fps: number, extra: (x: number, y: number, t: number) => boolean = () => false) => {
  const finder = new BallFinder(W, H);
  const crossing = W / pxPerSecond;
  for (let n = 0; n < Math.ceil(crossing * fps) + 24; n += 1) {
    const t = (n - 12) / fps;
    const data = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        let on = 0;
        for (let k = 0; k < 6; k += 1) {
          const cx = pxPerSecond * (t + (k / 5 - 0.5) / 600);
          on += Math.max(0, Math.min(1, width / 2 + 0.5 - Math.hypot(x - cx, y - 40))) / 6;
        }
        const ground = 120 + ((x * 7 + y * 13) % 9);
        const other = extra(x, y, t) ? 230 : ground;
        [150, 30, 35].forEach((c, j) => { data[i + j] = other * (1 - on) + c * on; });
      }
    }
    finder.push(data, t);
  }
  return finder.blobs;
};
// 14 px is 7.21 cm of leather, so this many pixels a second:
const px = (kmh: number) => (kmh / 3.6 / 0.0721) * 14;

it.each([60, 100, 140])("reads %d km/h from 240 pictures a second", (kmh) => {
  const found = readSpeed(film(px(kmh), 14, 240));
  expect(found).not.toBeNull();
  expect(Math.abs((found?.kmh ?? 0) - kmh)).toBeLessThan(kmh * 0.05);
});

it("isn't fooled by someone walking behind the ball", () => {
  const found = readSpeed(film(px(100), 14, 240, (x, y, t) => y > 60 && Math.abs(x - 100 - t * 200) < 12));
  expect(Math.abs((found?.kmh ?? 0) - 100)).toBeLessThan(5);
});

it("a tennis ball is smaller, so the same video means less speed", () => {
  const blobs = film(px(100), 14, 240);
  const speed = (ball: BallKind) => readSpeed(blobs, ball)?.kmh ?? 0;
  expect(speed("tennis") / speed("leather")).toBeCloseTo(0.067 / 0.0721, 2);
});

it("says nothing when there is no ball", () => {
  expect(readSpeed(film(px(100), 0.1, 240, (x, y, t) => Math.abs(x - 100 - t * 200) < 12))).toBeNull();
  expect(readSpeed([])).toBeNull();
});

it("measures the width across the flight", () => {
  expect(widthAcross({ t: 0, x: 0, y: 0, cxx: 100, cxy: 0, cyy: 4 }, 1, 0)).toBe(8);
});

it("knows slow motion that was saved stretched out", () => {
  expect(timeScale(240, 240)).toBe(1);
  expect(timeScale(30, 240)).toBe(1 / 8);
  expect(timeScale(59.9, 60)).toBe(1);
});
