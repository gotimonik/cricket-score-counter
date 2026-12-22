import { tvVideoLayout, type Box } from "../tvVideoLayout";

const overlap = (a: Box, b: Box) =>
  a.left < b.left + b.width - 0.01 && b.left < a.left + a.width - 0.01 && a.top < b.top + b.height - 0.01 && b.top < a.top + a.height - 0.01;

const screens: [string, number, number, number, number][] = [
  ["laptop window", 1916, 845, 64, 0],
  ["full HD", 1920, 1080, 64, 0],
  ["small laptop", 1366, 650, 64, 0],
  ["phone sideways", 844, 390, 64, 21],
  ["tablet", 1024, 768, 64, 0],
  ["phone upright", 375, 812, 111, 34],
  ["small phone upright", 320, 568, 64, 0],
  ["tablet upright", 768, 1024, 64, 0],
  ["portrait screen", 1080, 1920, 64, 0],
];

describe.each(screens)("%s", (_name, width, height, top, bottom) => {
  const stacked = width / height < 1.25;
  const barWidth = stacked ? 760 : 1394;
  const barHeight = stacked ? 230 : 121;
  test.each([false, true])("nothing covers the video (card: %s)", (hasCard) => {
    const l = tvVideoLayout({ width, height, top, bottom, stacked, barWidth, barHeight, hasCard });
    const barBox = { left: (width - barWidth * l.bar.scale) / 2, top: l.bar.top, width: barWidth * l.bar.scale, height: barHeight * l.bar.scale };
    expect(overlap(l.video, barBox)).toBe(false);
    expect(l.video.top).toBeGreaterThanOrEqual(top - 0.01);
    expect(l.video.width / l.video.height).toBeCloseTo(16 / 9, 3);
    expect(barBox.top + barBox.height).toBeLessThanOrEqual(height - bottom);
    // YouTube's minimum player size is 200 x 200 (an upright 320px phone is
    // the one screen where 16:9 can't reach it).
    if (width > 360) expect(Math.min(l.video.width, l.video.height)).toBeGreaterThanOrEqual(200);
    expect(Boolean(l.card)).toBe(hasCard);
    if (l.card) {
      expect(overlap(l.video, l.card)).toBe(false);
      expect(overlap(barBox, l.card)).toBe(false);
      expect(l.card.height).toBeGreaterThan(80);
      expect(l.card.left + l.card.width).toBeLessThanOrEqual(width);
    }
  });
});
