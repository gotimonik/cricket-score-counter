// Where a visitor can walk: the grass, the players' tunnel, and through the
// gates in the boards up into the seats. The same rules for every ground.
import { angleGap } from "./stadiumKit";

export interface WalkStart {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface WalkPlan {
  canStand: (x: number, z: number) => boolean;
  floorAt: (x: number, z: number) => number;
  starts: { tunnel: WalkStart; middle: WalkStart; stands: WalkStart };
}

interface WalkRules {
  ringOf: (x: number, z: number) => { t: number; off: number };
  /** Metres from the middle to the boards. */
  edge: (t: number) => number;
  /** The players' tunnel: its direction, half its width, and how far past the boards it goes. */
  tunnel: { t: number; half: number; length: number };
  gates: number[];
  gateHalf: number;
  /** Height of the seats, and how far out people may go. 0 = nobody can stand here. */
  height: (t: number, off: number) => number;
  top: (t: number) => number;
  /** From here on (out from the boards) this direction is closed, e.g. a pavilion. */
  closedFrom?: (t: number) => number;
  starts: WalkPlan["starts"];
}

export const walkPlan = (rules: WalkRules): WalkPlan => {
  const { tunnel, ringOf, edge, gates, gateHalf, height, top, closedFrom, starts } = rules;
  const sin = Math.sin(tunnel.t);
  const cos = Math.cos(tunnel.t);
  const mouth = edge(tunnel.t);
  const inTunnel = (x: number, z: number) => {
    const along = x * sin - z * cos - mouth;
    const side = Math.abs(x * cos + z * sin);
    return side < tunnel.half && along > -1 ? { along, side } : null;
  };
  return {
    starts,
    floorAt: (x, z) => {
      if (inTunnel(x, z)) return 0;
      const { t, off } = ringOf(x, z);
      return height(t, off);
    },
    canStand: (x, z) => {
      const inside = inTunnel(x, z);
      if (inside && inside.side < tunnel.half - 0.5) return inside.along < tunnel.length - 1.5;
      const { t, off } = ringOf(x, z);
      if (off < -0.8) return true;
      if (off > top(t)) return false;
      // Off the grass only through a gate; the first steps are as wide as it.
      if (off < 4.6) return gates.some((g) => angleGap(g, t) * (edge(t) + off) < gateHalf - 0.35);
      if (angleGap(t, tunnel.t) * (edge(t) + off) < 6 && off < 11) return false;
      return off < (closedFrom ? closedFrom(t) : Infinity);
    },
  };
};
