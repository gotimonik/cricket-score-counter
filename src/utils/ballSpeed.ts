/*
 * Speed gun: works out a ball's speed from the pictures of a phone that stands
 * still beside the ball's path. No radar: the ball's real size is known, so its
 * size in the picture tells how far it moved between two pictures.
 * Pure (no page, no camera), so it can be tested. The page: SpeedGunPage.
 */

/** Real width of the ball in metres. */
export const BALLS = { leather: 0.0721, tennis: 0.067 } as const;
export type BallKind = keyof typeof BALLS;

/** Something that moved in one picture. */
export type Blob = { t: number; x: number; y: number; cxx: number; cxy: number; cyy: number };
export type SpeedReading = {
  kmh: number;
  /** Likely error in km/h, one way, from how well the pictures agree. */
  error: number;
  /** Pictures the ball was found in. */
  frames: number;
  path: { x: number; y: number; d: number }[];
};

/** Pictures between a frame and the ones it is compared with. */
const GAP = 4;
export const WINDOW = GAP * 4 + 1;
const MOVED = 48;
const NOISE = 14;
const MIN_KMH = 25;
const MAX_KMH = 180;
/** Longest time, in seconds, a ball is in the picture before or after any moment. */
const FLIGHT = 0.6;

type Pixels = Uint8ClampedArray | Uint8Array;

/** What differs in `now` from the four pictures around it (RGBA in, one number a pixel out). */
export const difference = (now: Pixels, around: Pixels[], out: Uint16Array): void => {
  const [a, b, c, d] = around;
  for (let p = 0, i = 0; p < out.length; p += 1, i += 4) {
    let sum = 0;
    for (let k = i; k < i + 3; k += 1) {
      const w = a[k], x = b[k], y = c[k], z = d[k];
      // Middle of the four: a ball that is in one of them doesn't count.
      const lo = Math.min(w, x, y, z);
      const hi = Math.max(w, x, y, z);
      sum += Math.abs(now[k] - (w + x + y + z - lo - hi) / 2);
    }
    out[p] = sum;
  }
};

export const findBlobs = (diff: Uint16Array, w: number, h: number, t: number): Blob[] => {
  const seen = new Uint8Array(diff.length);
  const stack: number[] = [];
  const blobs: Blob[] = [];
  const maxSide = w * 0.3;
  for (let start = 0; start < diff.length; start += 1) {
    if (seen[start] || diff[start] < MOVED) continue;
    let area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop() as number;
      const x = p % w;
      const y = (p - x) / w;
      area += 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]] as [number, boolean][]) {
        if (ok && !seen[q] && diff[q] >= MOVED) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (area < 24 || bw > maxSide || bh > maxSide) continue;
    // Cut off by the edge of the picture: its size and place would be wrong.
    const m = Math.max(2, Math.round(Math.min(bw, bh) * 0.2));
    if (x0 < m || y0 < m || x1 >= w - m || y1 >= h - m) continue;
    let s = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (let y = y0 - m; y <= y1 + m; y += 1) {
      for (let x = x0 - m; x <= x1 + m; x += 1) {
        const v = diff[y * w + x] - NOISE * 1.6;
        if (v <= 0) continue;
        s += v; sx += v * x; sy += v * y; sxx += v * x * x; sxy += v * x * y; syy += v * y * y;
      }
    }
    const mx = sx / s;
    const my = sy / s;
    blobs.push({ t, x: mx, y: my, cxx: sxx / s - mx * mx, cxy: sxy / s - mx * my, cyy: syy / s - my * my });
  }
  return blobs;
};

/**
 * Width across the direction of flight. A disc's spread across any direction is
 * a quarter of its width, and movement during the exposure only stretches the
 * picture along the flight, so blur doesn't change this number.
 */
export const widthAcross = (b: Blob, ux: number, uy: number): number =>
  4 * Math.sqrt(Math.max(0, uy * uy * b.cxx - 2 * ux * uy * b.cxy + ux * ux * b.cyy));

const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Straight line through points; also how uncertain its slope is. */
const line = (t: number[], v: number[]) => {
  const n = t.length;
  const mt = t.reduce((a, b) => a + b, 0) / n;
  const mv = v.reduce((a, b) => a + b, 0) / n;
  let stt = 0, stv = 0;
  t.forEach((x, i) => { stt += (x - mt) ** 2; stv += (x - mt) * (v[i] - mv); });
  const slope = stv / stt;
  const at = (x: number) => mv + slope * (x - mt);
  const rss = v.reduce((a, y, i) => a + (y - at(t[i])) ** 2, 0);
  return { slope, at, se: n > 2 ? Math.sqrt(rss / (n - 2) / stt) : Infinity };
};

/** Finds the one thing that flies straight, evenly and keeps its size. Times in seconds. */
export const readSpeed = (blobs: Blob[], ball: BallKind = "leather"): SpeedReading | null => {
  const size = BALLS[ball];
  const times = Array.from(new Set(blobs.map((b) => b.t))).sort((a, b) => a - b);
  const byTime = new Map(times.map((t) => [t, blobs.filter((b) => b.t === t)]));
  let best: Blob[] = [];
  for (let i = 0; i < times.length; i += 1) {
    const around = times.filter((t) => Math.abs(t - times[i]) < FLIGHT);
    for (let j = i + 1; j <= Math.min(i + 4, times.length - 1); j += 1) {
      for (const a of byTime.get(times[i]) as Blob[]) {
        for (const b of byTime.get(times[j]) as Blob[]) {
          const dt = b.t - a.t;
          const vx = (b.x - a.x) / dt;
          const vy = (b.y - a.y) / dt;
          const v = Math.hypot(vx, vy);
          if (!v) continue;
          const ux = vx / v, uy = vy / v;
          const da = widthAcross(a, ux, uy);
          const db = widthAcross(b, ux, uy);
          if (da < 5 || db < 5 || Math.abs(da - db) > 0.25 * da) continue;
          const kmh = (v * size * 3.6 * 2) / (da + db);
          if (kmh < MIN_KMH || kmh > MAX_KMH) continue;
          const track: Blob[] = [];
          for (const t of around) {
            const s = t - a.t;
            const near = (byTime.get(t) as Blob[]).find((c) =>
              Math.hypot(c.x - a.x - vx * s, c.y - a.y - vy * s) < da * 0.5 + Math.abs(s) * v * 0.04 &&
              Math.abs(widthAcross(c, ux, uy) - da) < 0.3 * da);
            if (near) track.push(near);
          }
          if (track.length > best.length) best = track;
        }
      }
    }
  }
  if (best.length < 4) return null;

  let track = best;
  for (let round = 0; round < 2; round += 1) {
    const t = track.map((b) => b.t);
    const lx = line(t, track.map((b) => b.x));
    const ly = line(t, track.map((b) => b.y));
    const v = Math.hypot(lx.slope, ly.slope);
    const w = track.map((b) => widthAcross(b, lx.slope / v, ly.slope / v));
    const mid = median(w);
    const keep = track.filter((b, i) => Math.abs(w[i] - mid) < 0.12 * mid && Math.hypot(b.x - lx.at(b.t), b.y - ly.at(b.t)) < 0.4 * mid);
    if (keep.length < 4) return null;
    track = keep;
  }
  const t = track.map((b) => b.t);
  const lx = line(t, track.map((b) => b.x));
  const ly = line(t, track.map((b) => b.y));
  const v = Math.hypot(lx.slope, ly.slope);
  const w = track.map((b) => widthAcross(b, lx.slope / v, ly.slope / v));
  // The width may change evenly when the path isn't quite side-on.
  const lw = line(t, w);
  const mid = lw.at(t.reduce((a, b) => a + b, 0) / t.length);
  const kmh = (v * size * 3.6) / mid;
  const spread = Math.sqrt(w.reduce((a, x, i) => a + (x - lw.at(t[i])) ** 2, 0) / Math.max(1, w.length - 2));
  const parts = Math.hypot(Math.hypot(lx.se, ly.se) / v, spread / mid / Math.sqrt(w.length), 0.5 / mid);
  const error = Math.max(1, 2 * kmh * parts);
  if (kmh < MIN_KMH || kmh > MAX_KMH || error > kmh * 0.2) return null;
  return { kmh, error, frames: track.length, path: track.map((b, i) => ({ x: b.x, y: b.y, d: w[i] })) };
};

/** Takes the pictures one by one, in order; keeps only the few it needs. */
export class BallFinder {
  private kept: { data: Pixels; t: number }[] = [];
  private diff: Uint16Array;
  blobs: Blob[] = [];
  private w: number;
  private h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.diff = new Uint16Array(w * h);
  }
  push(data: Pixels, t: number): void {
    this.kept.push({ data, t });
    if (this.kept.length > WINDOW) this.kept.shift();
    if (this.kept.length < WINDOW) return;
    const at = (i: number) => this.kept[i].data;
    const now = this.kept[GAP * 2];
    difference(now.data, [at(0), at(GAP), at(GAP * 3), at(GAP * 4)], this.diff);
    const found = findBlobs(this.diff, this.w, this.h, now.t);
    // A shaken phone moves everything: such a picture says nothing.
    if (found.length <= 25) this.blobs.push(...found);
  }
}
