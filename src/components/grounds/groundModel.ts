// Every ground except Ahmedabad (which has stadiumModel.ts), built from what
// content/grounds.ts knows about it: boundary, stands or grass banks,
// pavilion, floodlights and what is around it. A likeness, not a survey.
import * as THREE from "three";
import { CricketGround, GroundFeature, boundaryRadius } from "../../content/grounds";
import {
  Person,
  Place,
  StadiumParts,
  addCrowd,
  addPeople,
  addTrees,
  banner,
  drawBoards,
  drawGrass,
  drawPitch,
  drawRibbon,
  drawScreen,
  drawSpark,
  lambert,
  seatShape,
} from "./stadiumParts";
import { Boxes, Oval, ROPE_GAP, Struts, TAU, angleGap, instanced, seeded, slab } from "./stadiumKit";
import { GroundLook, lookOf } from "./groundLooks";
import { walkPlan } from "./stadiumWalk";

type Outline = [number, number][];
type Kind = "stand" | "bank" | "gap" | "pavilion";
interface Bay {
  kind: Kind;
  tiers: number;
  roof: boolean;
  /** Bays with the same number make one stand. */
  stand: number;
  low?: boolean;
}

const CREAM = "#e9e4d8";
const WHITE = "#f4f1ea";
const DARK = "#2b2a2c";

/** Blocks of seats round the ground, with a stairway between each two. */
const BAYS = 60;
const BAY = TAU / BAYS;
const SMOOTH = BAYS * 3;

const DEPTH = 0.85;
const TIERS = [
  { off: 4, y: 1.8, rows: 24, rise: 0.42 },
  { off: 21, y: 16, rows: 22, rise: 0.62 },
  { off: 36, y: 33.6, rows: 16, rise: 0.7 },
];
/** A stand of one tier goes further back. */
const ONLY = { off: 4, y: 1.8, rows: 29, rise: 0.42 };
const tiersOf = (count: number) => (count === 1 ? [ONLY] : TIERS.slice(0, count));
const backOf = (count: number) => {
  const last = tiersOf(count)[count - 1];
  return { off: last.off + last.rows * DEPTH + 2.2, y: last.y + last.rows * last.rise };
};
const TUNNEL_ROWS = 7;
const PAVILION_ROWS = 10;
const TUNNEL_HALF = 3.4;
const TUNNEL_HIGH = 3.6;
const GATE_HALF = 1.6;

const BANK: Outline = [[3, 0.1], [5, 0.9], [25, 8.6], [32, 9.2], [46, 0]];
/** Lower where people look over it at the sea or a fort. */
const LOW_BANK: Outline = [[3, 0.1], [5, 0.5], [16, 2.4], [23, 2.7], [31, 0]];
const onLine = (line: Outline, off: number) => {
  if (off <= line[0][0]) return 0;
  for (let i = 1; i < line.length; i += 1) {
    if (off <= line[i][0]) {
      const f = (off - line[i - 1][0]) / (line[i][0] - line[i - 1][0]);
      return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f;
    }
  }
  return 0;
};

const bankOf = (bay: Bay) => (bay.low ? LOW_BANK : BANK);
/** How far out people can sit or walk on a bank. */
const bankEnd = (bay: Bay) => (bay.low ? 22 : 31);

const rad = (deg: number) => (deg * Math.PI) / 180;
const dir = (t: number) => ({ x: Math.sin(t), z: -Math.cos(t) });
const wrap = (i: number) => ((i % BAYS) + BAYS) % BAYS;
const near = (t: number) => wrap(Math.round(t / BAY));
const shade = (color: string, light: number, colour = 0) => `#${new THREE.Color(color).offsetHSL(0, colour, light).getHexString()}`;

/** What stands where, one entry for each bay. */
const layOut = (ground: CricketGround, rnd: () => number): Bay[] => {
  const { style, tiers, features } = ground.scene;
  const bays: Bay[] = [];
  for (let i = 0; i < BAYS; i += 1) {
    bays.push(style === "bank" ? { kind: "bank", tiers: 0, roof: false, stand: 0 } : { kind: "stand", tiers, roof: !!ground.scene.roof, stand: 0 });
  }
  const paint = (feature: GroundFeature, wide: number, bay: Partial<Bay>) => {
    const middle = near(rad(feature.angleDeg));
    const half = Math.max(2, Math.round(wide / 2 / 6));
    for (let k = -half; k <= half; k += 1) Object.assign(bays[wrap(middle + k)], bay);
  };
  if (style === "mixed") {
    // Open sides towards the view: low seats, or grass where the ground is small.
    features.forEach((f) => {
      if (f.type !== "sea" && f.type !== "fort" && f.type !== "mountain") return;
      paint(f, 60, tiers === 1 ? { kind: "bank", tiers: 0, roof: false, low: f.type !== "mountain" } : { tiers: 1, roof: false, stand: 90 });
    });
  }
  features.forEach((f) => {
    const wide = f.spanDeg ?? 0;
    if (f.type === "mediaCentre" || f.type === "scoreboard") paint(f, wide, { kind: "stand", tiers: 1, roof: false, stand: 91 });
    if (f.type === "pavilion") paint(f, wide, { kind: "pavilion", tiers: 0, roof: false, stand: 92 });
  });
  if (style !== "mixed") return bays;
  // Separate stands with a way through between them.
  let start = bays.findIndex((b, i) => b.stand !== bays[wrap(i - 1)].stand || b.kind !== bays[wrap(i - 1)].kind);
  if (start < 0) start = 0;
  let run: number[] = [];
  let name = 1;
  const cut = () => {
    while (run.length) {
      const long = run.length < 11 ? run.length : 6 + Math.floor(rnd() * 3);
      const lower = tiers > 1 && rnd() < 0.34;
      const stand = name;
      run.splice(0, long).forEach((i) => {
        bays[i].stand = stand;
        if (lower) bays[i].tiers = tiers - 1;
      });
      name += 1;
      if (run.length > 3) bays[run.shift() as number].kind = "gap";
    }
  };
  for (let k = 0; k < BAYS; k += 1) {
    const i = wrap(start + k);
    if (bays[i].kind === "stand" && !bays[i].stand) run.push(i);
    else cut();
  }
  cut();
  return bays;
};

/** Ranges of neighbouring bays that belong together, as [from, to] angles. */
const stretches = (bays: Bay[], same: (a: Bay, b: Bay) => boolean, wanted: (b: Bay) => boolean) => {
  const out: { from: number; to: number; bay: Bay; closed: boolean }[] = [];
  let start = -1;
  for (let i = 0; i < BAYS; i += 1) {
    if (!same(bays[i], bays[wrap(i - 1)])) {
      start = i;
      break;
    }
  }
  if (start < 0) return wanted(bays[0]) ? [{ from: -BAY / 2, to: TAU - BAY / 2, bay: bays[0], closed: true }] : out;
  let from = start;
  for (let k = 1; k <= BAYS; k += 1) {
    const i = start + k;
    if (k < BAYS && same(bays[wrap(i)], bays[wrap(i - 1)])) continue;
    const bay = bays[wrap(from)];
    if (wanted(bay)) out.push({ from: (from - 0.5) * BAY, to: (i - 0.5) * BAY, bay, closed: false });
    from = i;
  }
  return out;
};

const tierOutline = (tier: typeof ONLY, from: number, to: number): Outline => {
  const line: Outline = [];
  for (let r = from; r < to; r += 1) {
    const off = tier.off + r * DEPTH;
    const y = tier.y + r * tier.rise;
    line.push([off, y], [off + DEPTH, y]);
  }
  return line;
};

/** Where the main entrance goes: away from the sea, the hills and the pavilion. */
const gateAngle = (ground: CricketGround) => {
  const weight: { [type: string]: number } = {
    mountain: 3, sea: 3, fort: 2.4, river: 2.2, cathedral: 2, gasholder: 2, hills: 1.8, pavilion: 0.9, mediaCentre: 0.7, scoreboard: 0.5, city: 1.2,
  };
  let best = Math.PI;
  let score = -Infinity;
  for (let deg = 180; deg < 540; deg += 30) {
    const t = rad(deg % 360);
    const s = ground.scene.features.reduce((sum, f) => {
      const gap = angleGap(t, rad(f.angleDeg));
      const block = gap < rad(48) && (weight[f.type] ?? 0) >= 1.8 ? 9 : 0;
      return sum + gap * (weight[f.type] ?? 0) - block;
    }, 0);
    if (s > score + 0.001) {
      score = s;
      best = t;
    }
  }
  return best;
};

/** Which way to look: the best view this ground has. */
const viewAngle = (ground: CricketGround, tunnel: number) => {
  const order = ["mountain", "sea", "fort", "cathedral", "gasholder", "pavilion", "mediaCentre", "hills", "river"];
  for (let i = 0; i < order.length; i += 1) {
    const f = ground.scene.features.find((item) => item.type === order[i]);
    if (f) return rad(f.angleDeg);
  }
  return tunnel;
};

export const buildGround = (ground: CricketGround, lowPower: boolean, players = true): StadiumParts => {
  const root = new THREE.Group();
  const roof = new THREE.Group();
  const screens = new THREE.Group();
  const crowd = new THREE.Group();
  root.add(roof, screens, crowd);
  const { scene } = ground;
  const look: GroundLook = lookOf(ground);
  const rnd = seeded(look.seed);
  const nightGlow: StadiumParts["nightGlow"] = [];
  const shines = (material: THREE.MeshLambertMaterial, color: string, strength: number) => {
    material.emissive.set(color);
    material.emissiveIntensity = 0;
    nightGlow.push({ material, strength });
    return material;
  };
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    shadow: "both" | "take" | "none" = "both",
    parent: THREE.Object3D = root,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow === "both";
    mesh.receiveShadow = shadow !== "none";
    parent.add(mesh);
    return mesh;
  };

  const oval = new Oval((t) => {
    const d = dir(t);
    return boundaryRadius(ground, d.x, d.z) + ROPE_GAP;
  });
  const v = (t: number, off: number, y: number) => oval.at(t, off, y);
  let widest = 0;
  for (let i = 0; i < 72; i += 1) widest = Math.max(widest, oval.edge((i / 72) * TAU));

  const bays = layOut(ground, rnd);
  const bayAt = (t: number) => bays[near(t)];
  const most = bays.reduce((n, b) => Math.max(n, b.tiers), 0);
  const back = most ? backOf(most).off : 34;
  const topY = most ? backOf(most).y : 16;
  const gate = gateAngle(ground);
  const gd = dir(gate);
  // The tunnel: under the pavilion, or under a stand behind one of the ends.
  const pavilion = scene.features.find((f) => f.type === "pavilion");
  const tunnel = (() => {
    if (pavilion) return near(rad(pavilion.angleDeg)) * BAY;
    const tries = [0, 180, 90, 270, 48, 228, 132, 312];
    const free = tries.find((deg) => {
      const i = near(rad(deg));
      return [-2, -1, 0, 1, 2].every((k) => {
        const b = bays[wrap(i + k)];
        return b.kind === "stand" && b.stand !== 91;
      });
    });
    return near(rad(free ?? 0)) * BAY;
  })();
  const td = dir(tunnel);
  const tunnelBay = near(tunnel);
  const view = viewAngle(ground, tunnel);

  const paint = lambert(CREAM);
  const cream = shines(paint, "#ffb469", 0.12);
  const white = lambert(WHITE);
  const dark = lambert(DARK);
  const glass = shines(lambert("#33424f"), "#ffcf8a", 0.4);
  const boxes = new Boxes();
  const rails = new Struts();

  // ------------------------------------------------------------ the field
  const reachField = widest + 1;
  const turf = new THREE.CircleGeometry(1, 144).rotateX(-Math.PI / 2);
  const flat = turf.attributes.position as THREE.BufferAttribute;
  const flatUv = turf.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < flat.count; i += 1) {
    const ux = flat.getX(i);
    const uz = flat.getZ(i);
    const p = Math.hypot(ux, uz) < 0.5 ? { x: 0, z: 0 } : oval.point(Math.atan2(ux, -uz), 0);
    flat.setXYZ(i, p.x, 0, p.z);
    flatUv.setXY(i, 0.5 + p.x / (reachField * 2), 0.5 - p.z / (reachField * 2));
  }
  turf.computeBoundingSphere();
  add(turf, new THREE.MeshLambertMaterial({ map: drawGrass(lowPower ? 1024 : 2048, reachField) }), "take");
  const strip = add(
    new THREE.PlaneGeometry(4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: drawPitch(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    "take",
  );
  strip.position.y = 0.02;
  [-10.06, 10.06].forEach((z) => {
    [-0.11, 0, 0.11].forEach((x) => rails.add(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 0.71, z), 0.022));
    boxes.add(0, 0.72, z, 0.26, 0.025, 0.03, "#f3e7c9");
  });
  add(oval.sweep([[-ROPE_GAP - 0.2, 0], [-ROPE_GAP - 0.1, 0.24], [-ROPE_GAP + 0.1, 0.24], [-ROPE_GAP + 0.2, 0]]), white, "none");

  // ------------------------------------------------------- gates and boards
  const gates: number[] = [];
  for (let i = 2; i < BAYS; i += 5) {
    const t = (i + 0.5) * BAY;
    const open = [bays[i], bays[wrap(i + 1)]].every((b) => b.kind === "stand" || b.kind === "bank");
    const clear = angleGap(t, 0) > 0.17 && angleGap(t, Math.PI) > 0.17 && angleGap(t, tunnel) > 0.31;
    if (open && clear) gates.push(t);
  }
  const boardMap = drawBoards();
  boardMap.wrapS = THREE.RepeatWrapping;
  const boardMaterial = shines(lambert("#ffffff", { map: boardMap, emissiveMap: boardMap }), "#ffffff", 0.75);
  const openings = gates.map((t) => ({ t, half: GATE_HALF / oval.edge(t) }));
  openings.push({ t: tunnel, half: TUNNEL_HALF / oval.edge(tunnel) });
  openings.sort((a, b) => a.t - b.t);
  openings.forEach((opening, i) => {
    const next = openings[(i + 1) % openings.length];
    const from = opening.t + opening.half;
    const to = next.t - next.half + (i + 1 === openings.length ? TAU : 0);
    const face = oval.sweep([[0, 0.05], [-0.25, 1.05]], from, to);
    const uv = face.attributes.uv as THREE.BufferAttribute;
    const turns = Math.max(1, Math.round(((to - from) * widest) / 34));
    for (let k = 0; k < uv.count; k += 1) uv.setX(k, uv.getX(k) * turns);
    add(face, boardMaterial);
    add(oval.sweep([[0.12, 0.05], [-0.13, 1.05]], from, to), dark, "none");
  });
  add(oval.sweep([[-0.4, 0.01], [4, 0.01]]), lambert("#4b6b52"), "take");
  gates.forEach((t) => {
    if (bayAt(t - 0.01).kind === "bank") return;
    for (let i = 0; i < 5; i += 1) {
      const p = oval.point(t, 1.8 + i * 0.45);
      boxes.add(p.x, 0.18 * (i + 1), p.z, GATE_HALF * 2, 0.36 * (i + 1), 0.46, "#d8d3c8", oval.turn(t));
    }
  });

  // ------------------------------------------------------------ the seats
  const step = lambert("#aaa49a");
  const wide = lowPower ? 3 : 1;
  const chair = lowPower ? 1 : 1.35;
  const spacing = 0.62 * chair * wide;
  const seats: THREE.Matrix4[] = [];
  const seatColours: THREE.Color[] = [];
  const places: Place[] = [];
  const shades: { [name: string]: THREE.Color[] } = {};
  const tone = (name: string) => {
    if (!shades[name]) shades[name] = [0, 0.02, -0.025, 0.035].map((s) => new THREE.Color(name).offsetHSL(0, 0, s));
    return shades[name][Math.floor(rnd() * 4)];
  };
  const size3 = new THREE.Vector3(chair * wide, 1, 1);
  const spin = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const seatRows = (i: number, tier: typeof ONLY, level: number, from: number, to: number) => {
    const middle = i * BAY;
    for (let row = from; row < to; row += 1) {
      const off = tier.off + (row + 0.5) * DEPTH;
      const y = tier.y + row * tier.rise;
      const radius = oval.edge(middle) + off;
      const count = Math.floor((radius * BAY - 1.2) / spacing);
      for (let k = 0; k < count; k += 1) {
        const t = middle + ((k - (count - 1) / 2) * spacing) / radius;
        const p = oval.point(t, off);
        const turn = oval.turn(t);
        spin.setFromAxisAngle(upAxis, turn);
        seats.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), spin, size3));
        seatColours.push(tone(look.seat((t + TAU) % TAU, row / tier.rows, level, i, rnd)));
        places.push({ x: p.x, y, z: p.z, turn });
      }
    }
  };
  bays.forEach((bay, i) => {
    const first = i === tunnelBay ? TUNNEL_ROWS : 0;
    if (bay.kind === "stand") tiersOf(bay.tiers).forEach((tier, level) => seatRows(i, tier, level, level ? 0 : first, tier.rows));
    if (bay.kind === "pavilion") seatRows(i, ONLY, 0, first, PAVILION_ROWS);
  });

  // The steps under the seats, with a hole over the tunnel.
  const stepped = (tier: typeof ONLY, rows: number, from: number, to: number) => {
    const line = tierOutline(tier, 0, rows);
    const front: Outline = [[tier.off, 0], [tier.off, tier.y]];
    const a = tunnel - BAY / 2;
    const b = tunnel + BAY / 2;
    const hole = tier.off === 4 && [-TAU, 0, TAU].map((s) => [a + s, b + s]).find(([x, y]) => x > from - 0.001 && y < to + 0.001);
    if (!hole) {
      if (tier.off === 4) add(oval.sweep(front, from, to, SMOOTH), step);
      add(oval.sweep(line, from, to, SMOOTH), step);
      return;
    }
    [[from, hole[0]], [hole[1], to]].forEach(([x, y]) => {
      if (y - x < 0.01) return;
      add(oval.sweep(front, x, y, SMOOTH), step);
      add(oval.sweep(tierOutline(tier, 0, TUNNEL_ROWS), x, y, SMOOTH), step);
    });
    add(oval.sweep(tierOutline(tier, TUNNEL_ROWS, rows), from, to, SMOOTH), step);
  };
  /** The side wall at the end of a stand. */
  const endWall = (t: number, shape: Outline, material: THREE.Material) => {
    const points = shape.map(([x, y]) => new THREE.Vector2(x, y));
    const geometry = new THREE.BufferGeometry();
    const position: number[] = [];
    shape.forEach(([off, y]) => {
      const p = oval.point(t, off);
      position.push(p.x, y, p.z);
    });
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    const index: number[] = [];
    THREE.ShapeUtils.triangulateShape(points, []).forEach((face) => index.push(...face));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    add(geometry, material);
  };

  const wall = shines(lambert(look.wall), look.glow, 0.26);
  const inner = shines(lambert("#4a443e"), "#ffb866", 0.5);
  const ribbon = drawRibbon(ground.city.split(",")[0]);
  ribbon.wrapS = THREE.RepeatWrapping;
  ribbon.repeat.set(1, 1);
  const ribbonLook = new THREE.MeshBasicMaterial({ map: ribbon, side: THREE.DoubleSide, toneMapped: false });
  const standWalls = lambert(shade(look.wall, 0.06));

  const stands = stretches(
    bays,
    (a, b) => a.kind === b.kind && a.stand === b.stand && a.tiers === b.tiers && a.roof === b.roof,
    (b) => b.kind === "stand",
  );
  stands.forEach(({ from, to, bay, closed }) => {
    const tiers = tiersOf(bay.tiers);
    const end = backOf(bay.tiers);
    tiers.forEach((tier, level) => {
      stepped(tier, tier.rows, from, to);
      if (!level) return;
      // Boxes with glass fronts, and a ribbon of lights, between two tiers.
      const under = tiers[level - 1];
      const behind = under.off + under.rows * DEPTH + 0.3;
      const floor = under.y + under.rows * under.rise;
      add(oval.sweep([[behind, floor - 0.4], [behind + 0.3, tier.y]], from, to, SMOOTH), glass, "take");
      add(oval.sweep(slab(tier.off, behind + 1, tier.y - 0.8, tier.y), from, to, SMOOTH), white);
      const lights = oval.sweep([[tier.off - 0.1, tier.y - 1.1], [tier.off - 0.1, tier.y + 0.25]], from, to, SMOOTH);
      const uv = lights.attributes.uv as THREE.BufferAttribute;
      const turns = Math.max(1, Math.round(((to - from) * widest) / 62));
      for (let k = 0; k < uv.count; k += 1) uv.setX(k, uv.getX(k) * turns);
      add(lights, ribbonLook, "none");
      for (let t = from; t < to + 0.001; t += BAY / 2) {
        const p = oval.point(t, behind - 0.1);
        boxes.add(p.x, (floor + tier.y) / 2 - 0.3, p.z, 0.32, tier.y - floor, 0.6, WHITE, oval.turn(t));
      }
    });

    // The outside: open floors below, a wall above, in one of three styles.
    const { off, y } = end;
    const split = bay.tiers > 1 ? y * 0.5 : y * 0.35;
    add(oval.sweep([[off - 3, 0], [off - 3, split + 1]], from, to, SMOOTH), inner, "take");
    add(oval.sweep([[off, split], [off + 0.6, y + 0.9], [off - 2.4, y + 0.9]], from, to, SMOOTH), wall);
    for (let floor = 4.6; floor < split + 2; floor += 4.6) {
      add(oval.sweep(slab(off - 4, off + 1.6, floor - 0.5, floor), from, to, SMOOTH), cream);
      for (let t = from; t < to - 0.001; t += BAY / 2) rails.add(v(t, off + 1.5, floor + 1), v(t + BAY / 2, off + 1.5, floor + 1), 0.07);
    }
    const bars = Math.round((to - from) / BAY);
    for (let k = 0; k <= bars; k += 1) {
      const t = from + k * BAY;
      if (closed && k === bars) break;
      const p = oval.point(t, off + 1.4);
      const turn = oval.turn(t);
      if (look.outside === "brace" && k < bars) {
        rails.add(v(t, off + 2, 0), v(t + BAY / 2, off + 1.2, y), 0.42);
        rails.add(v(t + BAY, off + 2, 0), v(t + BAY / 2, off + 1.2, y), 0.42);
      } else {
        boxes.add(p.x, (y + 1) / 2, p.z, 0.8, y + 1, 1.3, CREAM, turn);
      }
      if (look.outside === "fins" && k < bars) {
        for (let n = 1; n < 6; n += 1) {
          const a = t + (n / 6) * BAY;
          const q = oval.point(a, off + 0.9);
          boxes.add(q.x, (split + y) / 2 + 0.4, q.z, 0.28, y - split + 1, 1.2, n % 2 ? look.accent : shade(look.wall, -0.06), oval.turn(a));
        }
      }
    }
    if (!closed) {
      const shape: Outline = [[4, 0], [4, 1.8]];
      tiers.forEach((tier, level) => {
        if (level) shape.push([tier.off, tier.y - 0.8], [tier.off, tier.y]);
        shape.push([tier.off + tier.rows * DEPTH, tier.y + tier.rows * tier.rise]);
      });
      shape.push([off, y + 0.9], [off, 0]);
      endWall(from, shape, standWalls);
      endWall(to, shape, standWalls);
    }
  });

  // ------------------------------------------------------------ the roof
  const roofFront = (bay: Bay) => backOf(bay.tiers).off - [0, 17, 25, 31][bay.tiers];
  const roofEdge = (bay: Bay) => backOf(bay.tiers).y + 9;
  const cloth = lambert(shade(scene.roofColor ?? "#e6e6e6", -0.07), { flatShading: look.roof !== "arch" });
  shines(cloth, "#ffe6bd", 0.14);
  const steel = new Struts();
  const thin = new Struts();
  stands.forEach(({ from, to, bay, closed }) => {
    if (!bay.roof) return;
    const front = roofFront(bay);
    const rear = backOf(bay.tiers).off + 3.4;
    const yFront = roofEdge(bay);
    const yRear = yFront - (look.roof === "plate" ? 4.5 : 2.6);
    const across = Math.round((to - from) / BAY) * (look.roof === "arch" ? 6 : 2);
    const deep = 5;
    const position: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= across; i += 1) {
      const t = from + ((to - from) * i) / across;
      for (let k = 0; k < deep; k += 1) {
        const f = k / (deep - 1);
        let off = front + (rear - front) * f;
        let y = yFront + (yRear - yFront) * f;
        if (look.roof === "cloth") {
          const ridge = i % 2;
          y += ridge * (1.2 + 1.6 * f) + Math.sin(f * Math.PI) * 1.1;
          if (!k && !ridge) off += 1.2;
        } else if (look.roof === "arch") {
          y += Math.abs(Math.sin((i / 12) * Math.PI)) * 3.2 - 0.6;
        }
        const p = oval.point(t, off);
        position.push(p.x, y, p.z);
        if (i < across && k < deep - 1) {
          const a = i * deep + k;
          index.push(a, a + deep, a + 1, a + 1, a + deep, a + deep + 1);
        }
      }
    }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    sheet.setIndex(index);
    sheet.computeVertexNormals();
    add(sheet, cloth, "both", roof);
    if (look.roof === "plate") {
      add(oval.sweep([[front, yFront - 0.7], [front, yFront + 0.5]], from, to, SMOOTH), lambert(look.accent), "both", roof);
    }
    const bars = Math.round((to - from) / BAY);
    for (let k = 0; k <= bars; k += 1) {
      const t = from + k * BAY;
      if (!closed || k < bars) {
        steel.add(v(t, front + 1, yFront - 0.7), v(t, rear, yRear - 0.7), 0.24);
        steel.add(v(t, rear - 1.2, backOf(bay.tiers).y), v(t, rear - 0.6, yRear), 0.34);
        thin.add(v(t, rear - 3.4, backOf(bay.tiers).y + 0.8), v(t, (front + rear) / 2, (yFront + yRear) / 2 - 0.8), 0.16);
        if (look.roof === "plate" && k % 2 === 0) {
          // Masts with ties, holding the roof from behind.
          steel.add(v(t, rear + 0.6, yRear - 2), v(t, rear + 2.4, yFront + 11), 0.36);
          thin.add(v(t, rear + 2.4, yFront + 11), v(t, front + 6, yFront), 0.11);
          thin.add(v(t, rear + 2.4, yFront + 11), v(t, (front + rear) / 2 + 3, (yFront + yRear) / 2 + 0.2), 0.11);
        }
      }
      if (k < bars) {
        for (let n = 0; n < 2; n += 1) {
          const a = t + (n * BAY) / 2;
          steel.add(v(a, front + 0.6, yFront - 0.5), v(a + BAY / 2, front + 0.6, yFront - 0.5), 0.3);
          steel.add(v(a, rear, yRear - 0.4), v(a + BAY / 2, rear, yRear - 0.4), 0.3);
        }
      }
    }
  });
  if (scene.roof) {
    const steelMesh = steel.mesh(lambert("#d9d6cf"));
    steelMesh.castShadow = true;
    roof.add(steelMesh, thin.mesh(lambert("#cfccc4"), 4));
  }

  // ------------------------------------------------------------ grass banks
  const bankGreen = lambert("#5f8a45");
  stretches(bays, (a, b) => a.kind === b.kind && a.low === b.low, (b) => b.kind === "bank").forEach(({ from, to, bay, closed }) => {
    const line = bankOf(bay);
    const geometry = oval.sweep(line, from, to, SMOOTH);
    add(geometry, bankGreen);
    if (closed) return;
    [from, to].forEach((t) => endWall(t, [...line, [3, 0]], bankGreen));
  });
  stretches(bays, (a, b) => a.kind === b.kind, (b) => b.kind === "gap").forEach(({ from, to }) => {
    add(oval.sweep([[4, 0.04], [back + 14, 0.04]], from, to, SMOOTH), lambert("#cdb79c"), "take");
  });

  // ------------------------------------------------------------ the pavilion
  const picnic: Person[] = [];
  const everyday = ["#2f7fe0", "#1f62c4", "#ff8a2b", "#f4f1ea", "#e33d3d", "#f2c230", "#2f9a5c", "#7a4fc4", "#30343c"];
  const pick = () => everyday[Math.floor(rnd() * everyday.length)];
  const pavilions = stretches(bays, (a, b) => a.kind === b.kind, (b) => b.kind === "pavilion");
  pavilions.forEach(({ from, to }) => {
    const levels = scene.style === "bank" ? 2 : 3;
    const main = lambert(look.pavilion);
    const trim = lambert(look.pavilionTrim);
    const tiles = lambert(look.pavilionRoof);
    stepped(ONLY, PAVILION_ROWS, from, to);
    const base = ONLY.y + PAVILION_ROWS * ONLY.rise;
    const high = 4.5;
    const posts = Math.max(6, Math.round((to - from) / BAY) * 3);
    const at = (i: number) => from + ((to - from) * i) / posts;
    for (let level = 0; level < levels; level += 1) {
      const y = base + level * high;
      const front = 12.5 + level * 2.6;
      add(oval.sweep(slab(front, 33, y - 0.45, y), from, to, 360), trim);
      add(oval.sweep([[front + 3.8, y], [front + 3.8, y + high - 0.4]], from, to, 360), glass, "take");
      for (let i = 0; i <= posts; i += 1) {
        const t = at(i);
        const p = oval.point(t, front + 3.6);
        boxes.add(p.x, y + high / 2 - 0.2, p.z, 0.9, high - 0.4, 0.5, look.pavilion, oval.turn(t));
        const q = oval.point(t, front + 0.4);
        boxes.add(q.x, y + high / 2 - 0.2, q.z, 0.22, high - 0.4, 0.22, look.pavilionTrim, oval.turn(t));
        if (i === posts) break;
        rails.add(v(t, front + 0.3, y + 1), v(at(i + 1), front + 0.3, y + 1), 0.05);
        rails.add(v(t, front + 0.3, y + 0.5), v(at(i + 1), front + 0.3, y + 0.5), 0.035);
      }
    }
    const eaves = base + levels * high;
    add(oval.sweep([[33, 0], [33, eaves]], from, to, 360), main);
    const front = 12.5 + (levels - 1) * 2.6;
    const ridge = eaves + 5.6;
    add(oval.sweep([[front - 1, eaves - 0.2], [24, ridge], [34, eaves - 0.2], [front - 1, eaves - 0.2]], from, to, 360), tiles);
    const side: Outline = [[4, 0], [4, 1.8], [12.5, base], [front, base], [front, eaves], [24, ridge - 0.3], [33, eaves], [33, 0]];
    endWall(from, side, main);
    endWall(to, side, main);
    // Towers at both ends and a gable with a clock in the middle.
    const middle = (from + to) / 2;
    [from + 0.03, to - 0.03].forEach((t) => {
      const p = oval.point(t, front + 2);
      const turn = oval.turn(t);
      boxes.add(p.x, (eaves + 3) / 2, p.z, 6, eaves + 3, 6, look.pavilion, turn);
      boxes.add(p.x, eaves + 3.2, p.z, 6.8, 0.5, 6.8, look.pavilionTrim, turn);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.9, 5.4, 4).rotateY(Math.PI / 4), tiles);
      cap.position.set(p.x, eaves + 6.1, p.z);
      cap.rotation.y = turn;
      cap.castShadow = true;
      root.add(cap);
      for (let n = 0; n < levels; n += 1) {
        const w = oval.point(t, front - 1.06);
        boxes.add(w.x, base + 2 + n * high, w.z, 2.2, 2.2, 0.16, "#33424f", turn);
      }
    });
    const face = oval.point(middle, front - 0.8);
    const turn = oval.turn(middle);
    const gable = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 5, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1.25, 0.8, 1),
      main,
    );
    const g = oval.point(middle, front + 1.6);
    gable.position.set(g.x, eaves + 2, g.z);
    gable.rotation.y = turn;
    gable.castShadow = true;
    root.add(gable);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#fff4d6", emissiveIntensity: 0.25 }));
    clock.position.set(face.x - Math.sin(turn) * 0.3, eaves + 1.9, face.z - Math.cos(turn) * 0.3);
    clock.rotation.y = turn + Math.PI;
    root.add(clock);
    const pole = v(middle, 24, ridge);
    rails.add(pole, v(middle, 24, ridge + 7), 0.1);
    boxes.add(pole.x + 1.3, ridge + 6, pole.z, 2.6, 1.5, 0.06, look.accent);
  });

  // ------------------------------------------- media centre and scoreboard
  scene.features.forEach((f) => {
    const t = near(rad(f.angleDeg)) * BAY;
    const turn = oval.turn(t);
    if (f.type === "mediaCentre") {
      const p = oval.point(t, 27);
      const pod = new THREE.Group();
      pod.position.set(p.x, 22, p.z);
      pod.rotation.y = turn;
      const shell = new THREE.Mesh(new THREE.CapsuleGeometry(6, 24, 10, 28).rotateZ(Math.PI / 2).scale(1, 0.92, 1.05), lambert(f.color ?? WHITE));
      const window2 = new THREE.Mesh(new THREE.CapsuleGeometry(5.2, 21, 8, 24).rotateZ(Math.PI / 2).scale(1, 0.62, 1.05), glass);
      window2.position.z = -1.5;
      shell.castShadow = true;
      pod.add(shell, window2);
      root.add(pod);
      [-8, 8].forEach((x) => boxes.add(p.x + Math.cos(turn) * x, 9, p.z - Math.sin(turn) * x, 4, 18, 5, WHITE, turn));
    }
    if (f.type === "scoreboard") {
      const p = oval.point(t, 33);
      const color = f.color ?? "#2f5d46";
      boxes.add(p.x, 13, p.z, 27, 17, 5, color, turn);
      boxes.add(p.x, 22, p.z, 29, 0.9, 7, shade(color, -0.05), turn);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(25, 12.4), new THREE.MeshLambertMaterial({
        map: banner(1024, 508, "#1b2a22", "#ffffff", "186 - 4 - 34", 170),
      }));
      const q = oval.point(t, 30.4);
      board.position.set(q.x, 13.8, q.z);
      board.rotation.y = turn + Math.PI;
      root.add(board);
    }
  });

  // ------------------------------------------------ dugouts, sight screens
  [-1, 1].forEach((sideWay) => {
    const t = tunnel + (sideWay * 16) / oval.edge(tunnel);
    const p = oval.point(t, 2.2);
    const turn = oval.turn(t);
    boxes.add(p.x, 2.5, p.z, 9, 0.18, 2.6, look.accent, turn);
    boxes.add(p.x, 0.45, p.z, 8, 0.5, 0.7, scene.standColor, turn);
    [-4.2, 4.2].forEach((x) =>
      boxes.add(p.x + Math.cos(turn) * x, 1.25, p.z - Math.sin(turn) * x, 0.15, 2.5, 2.2, WHITE, turn),
    );
  });
  [0, Math.PI].forEach((t) => {
    const p = oval.point(t, 1.7);
    if (angleGap(t, tunnel) < 0.12) [-9.2, 9.2].forEach((x) => boxes.add(p.x + x, 3.2, p.z, 9.5, 6, 0.4, WHITE));
    else boxes.add(p.x, 3.2, p.z, 20, 6, 0.4, WHITE);
  });

  // ------------------------------------------------------------ the tunnel
  const under = pavilions.length ? 30 : backOf(bays[tunnelBay].tiers || 1).off - 3;
  const mouth = 4 + TUNNEL_ROWS * DEPTH;
  const edge = oval.edge(tunnel);
  const tubeTurn = Math.PI - tunnel;
  const inside = new Boxes();
  const tubes = new Boxes();
  /** A box `side` metres to the side and `along` metres past the boards, in line with the tunnel. */
  const put = (to: Boxes, sideWay: number, y: number, along: number, sx: number, sy: number, sz: number, color: string) =>
    to.add(td.x * (edge + along) - td.z * sideWay, y, td.z * (edge + along) + td.x * sideWay, sx, sy, sz, color, tubeTurn);
  const long = under - mouth;
  put(inside, 0, -0.05, under / 2, TUNNEL_HALF * 2, 0.14, under + 1, "#5a5854");
  put(inside, 0, TUNNEL_HIGH + 0.15, mouth + long / 2, TUNNEL_HALF * 2 + 0.6, 0.3, long, "#2a2a2e");
  put(inside, 0, TUNNEL_HIGH / 2, under, TUNNEL_HALF * 2, TUNNEL_HIGH, 0.4, "#26272b");
  [-1, 1].forEach((sideWay) => {
    put(inside, sideWay * (TUNNEL_HALF + 0.2), TUNNEL_HIGH / 2, mouth + long / 2, 0.4, TUNNEL_HIGH, long, "#3b3c42");
    const count = Math.max(2, Math.floor((long - 2) / 5.6));
    for (let i = 0; i < count; i += 1) {
      put(inside, sideWay * (TUNNEL_HALF - 0.03), 1.75, mouth + 3.4 + i * 5.6, 0.08, 2.1, 4.4, (i + (sideWay > 0 ? 1 : 0)) % 2 ? look.accent : shade(scene.standColor, scene.standColor === "#1d1d1f" ? 0.3 : 0));
    }
    const p = oval.point(tunnel + (sideWay * BAY) / 2, (4 + mouth) / 2);
    boxes.add(p.x, 2.2, p.z, 0.4, 4.4, mouth - 3.8, WHITE, oval.turn(tunnel + (sideWay * BAY) / 2));
    put(boxes, sideWay * (TUNNEL_HALF + 0.75), 1.8, mouth + 0.2, 1.5, 3.6, 0.5, WHITE);
  });
  put(boxes, 0, 4.35, mouth + 0.2, 9.4, 1.5, 0.5, look.accent);
  for (let along = mouth + 3; along < under - 1; along += 4.8) put(tubes, 0, TUNNEL_HIGH - 0.03, along, 2.4, 0.06, 0.5, "#fff4dc");
  root.add(inside.mesh(new THREE.MeshBasicMaterial()), tubes.mesh(new THREE.MeshBasicMaterial({ toneMapped: false })));

  // ------------------------------------------------------------ floodlights
  const lampPlaces: THREE.Matrix4[] = [];
  const glowPoints: number[] = [];
  const glowOf: number[] = []; // which lamp each glow belongs to
  if (scene.floodlights === "ring") {
    for (let i = 0; i < 120; i += 1) {
      const t = ((i + 0.5) / 120) * TAU;
      const bay = bayAt(t);
      if (bay.kind !== "stand" || !bay.roof) continue;
      const front = roofFront(bay);
      const y = roofEdge(bay) - 1.4;
      const p = oval.point(t, front + 0.2);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, oval.turn(t), 0, "YXZ"));
      lampPlaces.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(3.4, 1, 0.5)));
      const g = oval.point(t, front - 0.6);
      glowPoints.push(g.x, y - 0.1, g.z);
      glowOf.push(lampPlaces.length - 1);
    }
  } else if (scene.floodlights === "towers") {
    const count = look.towers;
    for (let i = 0; i < count; i += 1) {
      let t = ((i + 0.5) / count) * TAU;
      if (angleGap(t, gate) < 0.42) {
        // Not in front of the entrance.
        const later = angleGap(t + 0.05, gate) > angleGap(t, gate) ? 1 : -1;
        t = gate + later * 0.42;
      }
      const out = (bayAt(t).tiers ? backOf(bayAt(t).tiers).off : 40) + 9;
      const top = Math.max(46, topY + 20);
      const foot = v(t, out, 0);
      const turn = oval.turn(t);
      // Four legs coming together, with cross bars.
      const corner = (n: number, y: number) => {
        const w = 2.6 - (1.7 * y) / top;
        const x = n % 2 ? w : -w;
        const z = n > 1 ? w : -w;
        return new THREE.Vector3(foot.x + Math.cos(turn) * x + Math.sin(turn) * z, y, foot.z - Math.sin(turn) * x + Math.cos(turn) * z);
      };
      const ring = [0, 1, 3, 2];
      for (let n = 0; n < 4; n += 1) rails.add(corner(ring[n], 0), corner(ring[n], top), 0.24);
      for (let y = 0; y < top - 5; y += 6.5) {
        for (let n = 0; n < 4; n += 1) rails.add(corner(ring[n], y), corner(ring[(n + 1) % 4], y + 6.5), 0.1);
      }
      const head = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, turn, 0, "YXZ"));
      const middle = new THREE.Vector3(foot.x, top + 3.4, foot.z);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(12, 9.4, 0.7), dark);
      panel.position.copy(middle);
      panel.quaternion.copy(head);
      panel.castShadow = true;
      root.add(panel);
      for (let row = 0; row < 5; row += 1) {
        for (let k = 0; k < 6; k += 1) {
          const p = new THREE.Vector3((k - 2.5) * 1.9, (row - 2) * 1.75, -0.5).applyQuaternion(head).add(middle);
          lampPlaces.push(new THREE.Matrix4().compose(p, head, new THREE.Vector3(1.4, 1.25, 0.4)));
          if ((row + k) % 2) continue;
          const g = new THREE.Vector3((k - 2.5) * 1.9, (row - 2) * 1.75, -1.6).applyQuaternion(head).add(middle);
          glowPoints.push(g.x, g.y, g.z);
          glowOf.push(lampPlaces.length - 1);
        }
      }
    }
  }
  const lamps = instanced(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    lampPlaces.length ? lampPlaces : [new THREE.Matrix4().makeScale(0, 0, 0)],
    (lampPlaces.length ? lampPlaces : [0]).map(() => new THREE.Color("#8e8b84")),
  );
  root.add(lamps);
  const spark = drawSpark();
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute("position", new THREE.Float32BufferAttribute(glowPoints.length ? glowPoints : [0, -500, 0], 3));
  glowGeometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(Math.max(3, glowPoints.length)), 3));
  const glow = new THREE.Points(
    glowGeometry,
    new THREE.PointsMaterial({
      map: spark, size: scene.floodlights === "ring" ? 24 : 15, vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }),
  );
  glow.visible = false;
  glow.userData.lampOf = glowOf;
  root.add(glow);

  // ------------------------------------------------------------ big screens
  const picture = new THREE.MeshBasicMaterial({ map: drawScreen(), toneMapped: false });
  [view + Math.PI * 0.72, view - Math.PI * 0.28].forEach((wish) => {
    // The nearest place without a pavilion, a media centre or the tunnel.
    let i = near(wish);
    for (let k = 0; k < BAYS; k += 1) {
      const j = wrap(near(wish) + (k % 2 ? 1 : -1) * Math.ceil(k / 2));
      const clear = [-1, 0, 1].every((n) => {
        const b = bays[wrap(j + n)];
        return b.stand < 91 && b.kind === bays[j].kind && b.tiers === bays[j].tiers && b.stand === bays[j].stand;
      });
      if (clear && (bays[j].kind === "stand" || bays[j].kind === "bank") && angleGap(j * BAY, tunnel) > 0.2) {
        i = j;
        break;
      }
    }
    const t = i * BAY;
    const bay = bays[i];
    const end = bay.tiers ? backOf(bay.tiers) : bay.low ? { off: 28, y: 4 } : { off: 30, y: 10 };
    const off = bay.roof ? end.off - (bay.tiers > 1 ? 13 : 9) : end.off + 2.4;
    const y = bay.roof ? end.y + 1.4 : end.y + 7;
    const scale = bay.tiers > 1 ? 0.86 : 0.66;
    const p = oval.point(t, off);
    const group = new THREE.Group();
    group.position.set(p.x, y, p.z);
    group.rotation.y = oval.turn(t);
    group.scale.setScalar(scale);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(24, 10.6), picture);
    front.position.z = -0.56;
    front.rotation.y = Math.PI;
    group.add(new THREE.Mesh(new THREE.BoxGeometry(25, 11.5, 1), dark), front);
    if (!bay.roof) {
      [-8, 8].forEach((x) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, y / scale, 0.9), dark);
        post.position.set(x, -y / scale / 2, 0.8);
        group.add(post);
      });
    }
    screens.add(group);
  });

  // ------------------------------------------------------------ the land
  const built = back + 5;
  const paved = built + 10;
  const road = paved + 4;
  const rim = widest + road + 12; // everything of the ground is inside this
  const high = scene.features.some((f) => f.type === "mountain");
  const land = rim + (high ? 96 : 68);
  const disc = (r: number, y0: number, y1: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 128), new THREE.MeshLambertMaterial({ color }));
    mesh.position.y = (y0 + y1) / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  disc(land, -2.2, -0.1, look.land);
  disc(land + 2.6, -3.6, -2.2, "#d9cdb8");
  disc(land + 0.8, -11, -3.6, "#8a6243");
  const over = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
  add(oval.sweep([[back - 4, 0.03], [paved, 0.03]]), lambert("#cdb79c"), "take");
  add(oval.sweep([[road, 0.05], [road + 9, 0.05]]), lambert("#56565a", over), "take");
  add(oval.sweep(slab(road - 0.5, road, 0, 0.3)), white, "take");
  add(oval.sweep(slab(road + 9, road + 9.5, 0, 0.3)), white, "take");
  for (let i = 0; i < 96; i += 1) {
    const t = (i / 96) * TAU;
    const p = oval.point(t, road + 4.5);
    boxes.add(p.x, 0.09, p.z, 3.2, 0.03, 0.25, "#f1ede2", oval.turn(t));
  }

  /** What takes up land outside the road, so that no tree grows there. */
  const taken: ((x: number, z: number, t: number, r: number) => boolean)[] = [];

  // The main entrance.
  const gateR = oval.edge(gate) + road + 17;
  const gateTurn = Math.PI - gate;
  const small = scene.style === "bank";
  const spot = (out: number, sideWay: number) => ({ x: gd.x * out - gd.z * sideWay, z: gd.z * out + gd.x * sideWay });
  const putGate = (out: number, sideWay: number, y: number, sx: number, sy: number, sz: number, color: string) => {
    const p = spot(out, sideWay);
    boxes.add(p.x, y, p.z, sx, sy, sz, color, gateTurn);
  };
  const plazaFrom = oval.edge(gate) + built - 2;
  const plazaTo = land - 7;
  const plazaWide = small ? 34 : 74;
  const plaza = add(
    new THREE.PlaneGeometry(plazaWide, plazaTo - gateR + 12).rotateX(-Math.PI / 2),
    lambert("#d6c1a4", over),
    "take",
  );
  const pm = spot((gateR - 12 + plazaTo) / 2, 0);
  plaza.position.set(pm.x, 0.07, pm.z);
  plaza.rotation.y = gateTurn;
  putGate((plazaFrom + gateR) / 2, 0, 0.08, small ? 9 : 20, 0.1, gateR - plazaFrom, "#d6c1a4");
  for (let i = -3; i <= 3; i += 1) putGate((gateR + plazaTo) / 2 + 1, (i * plazaWide) / 7.4, 0.12, 0.8, 0.06, plazaTo - gateR - 2, look.accent);
  taken.push((x, z) => {
    const out = x * gd.x + z * gd.z;
    return out > 0 && Math.abs(x * gd.z - z * gd.x) < plazaWide / 2 + 5;
  });
  const name = ground.name.toUpperCase();
  const signWide = small ? 26 : 50;
  const signHigh = small ? 2.8 : 5;
  const signY = small ? 7 : 13.4;
  const signColor = look.sign;
  if (small) {
    [-1, 1].forEach((sideWay) => putGate(gateR, sideWay * (signWide / 2 - 0.6), 4, 1, 8, 1, "#6b4a32"));
  } else {
    [-1, 1].forEach((sideWay) => {
      [signWide / 2 - 3, 8.5].forEach((x) => putGate(gateR - 0.4, sideWay * x, 5.4, 2.8, 10.8, 3.4, look.wall));
      putGate(gateR - 5, sideWay * (signWide / 2 + 2), 7.6, 6.5, 15.2, 8, CREAM);
      putGate(gateR - 0.9, sideWay * (signWide / 2 + 2), 7.8, 3.4, 11, 0.3, "#33424f");
      putGate(gateR - 5, sideWay * (signWide / 2 + 2), 15.6, 7.6, 0.8, 9, look.accent);
      putGate(gateR + 8, sideWay * 31, 1.7, 7, 3.4, 5, WHITE);
      putGate(gateR + 8, sideWay * 31, 3.6, 9, 0.4, 7, look.accent);
    });
    putGate(gateR - 3, 0, 11, signWide + 1, 0.7, 10, CREAM);
  }
  putGate(gateR + 0.2, 0, signY, signWide, signHigh, 1.3, signColor);
  const sign = banner(2048, Math.round((2048 * signHigh) / signWide), signColor, look.signText, name, small ? 150 : 128);
  const signFace = add(new THREE.PlaneGeometry(signWide, signHigh), shines(new THREE.MeshLambertMaterial({ map: sign, emissiveMap: sign }), "#ffffff", 0.9), "take");
  const sp = spot(gateR + 0.9, 0);
  signFace.position.set(sp.x, signY, sp.z);
  signFace.rotation.y = gateTurn;

  // Lamp posts along the road.
  const postGlow: number[] = [];
  for (let i = 0; i < 36; i += 1) {
    const t = ((i + 0.5) / 36) * TAU;
    if (angleGap(t, gate) < 0.2) continue;
    const top = v(t, road + 11, 9);
    const arm = v(t, road + 8, 9.4);
    rails.add(v(t, road + 11, 0), top, 0.13);
    rails.add(top, arm, 0.09);
    postGlow.push(arm.x, 9.2, arm.z);
  }

  // ------------------------------------------------------------ surroundings
  const labels: StadiumParts["labels"] = [];
  /** Extra trees, planted once everything else has its place: angle, distance. */
  const wishes: [number, number][] = [];
  const windows = new Boxes();
  /** The part of the land further than `from` (and nearer than `to`) in a direction, as a flat sheet. */
  const beyond = (t: number, from: number, to: number, y: number, material: THREE.Material) => {
    const d = dir(t);
    const points: THREE.Vector2[] = [];
    const arc = Math.acos(Math.min(1, from / land));
    const far = Math.min(to, land);
    const arcTo = far >= land ? 0 : Math.acos(far / land);
    const push = (a: number) => points.push(new THREE.Vector2(Math.sin(t + a) * (land - 0.1), Math.cos(t + a) * (land - 0.1)));
    for (let i = 0; i <= 24; i += 1) push(-arc + ((arc - arcTo) * i) / 24);
    for (let i = 0; i <= 24; i += 1) push(arcTo + ((arc - arcTo) * i) / 24);
    const sheet = add(new THREE.ShapeGeometry(new THREE.Shape(points)).rotateX(-Math.PI / 2), material, "take");
    sheet.position.y = y;
    taken.push((x, z) => {
      const out = x * d.x + z * d.z;
      return out > from - 7 && out < to + 5;
    });
    return arc;
  };
  const water = lambert("#3f8fb5");
  const hillsAt = (f: GroundFeature, tall: number, half: number, flatTop: boolean) => {
    const t = rad(f.angleDeg);
    const from = rim + 5;
    const to = land - 0.6;
    const across = lowPower ? 56 : 96;
    const deep = 18;
    const position: number[] = [];
    const colour: number[] = [];
    const index: number[] = [];
    const seed = rnd() * 40;
    const c = new THREE.Color();
    const rugged = tall > 60;
    const height = (a: number, k: number) => {
      const f2 = k / (deep - 1);
      const edgeFade = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 3)), 0.8);
      const rise = rugged ? Math.pow(Math.min(1, f2 * 1.18), 1.15) : Math.sin(Math.min(1, f2 * 1.1) * Math.PI * 0.62);
      const wave = (n: number, m: number) => 1 - Math.abs(Math.sin(a * n + seed + f2 * m));
      let h = 0.5 + 0.34 * wave(5.2, 0.9) + 0.22 * wave(11.7, 2.4) + 0.1 * wave(23, 5);
      if (!rugged) h = 0.62 + 0.3 * Math.sin(a * 6 + seed) + 0.12 * Math.sin(a * 13 + seed * 2 + f2 * 3);
      if (flatTop) h = Math.min(0.86 + 0.02 * wave(23, 5), h + 0.34);
      return Math.max(0, h * edgeFade * rise * tall);
    };
    for (let i = 0; i <= across; i += 1) {
      const a = (i / across) * 2 - 1;
      for (let k = 0; k < deep; k += 1) {
        const r = from + ((to - from) * k) / (deep - 1);
        const h = height(a, k);
        const d = dir(t + a * half);
        position.push(d.x * r, h, d.z * r);
        const part = h / tall;
        const speck = 0.92 + 0.16 * Math.abs(Math.sin(i * 12.9 + k * 78.2));
        if (!rugged) c.set("#5c7f3f").lerp(new THREE.Color("#7d9355"), part);
        else if (flatTop) c.set("#5f7d45").lerp(new THREE.Color("#8d8577"), Math.min(1, part * 1.7));
        else if (part > 0.52 + 0.08 * Math.sin(i * 0.9)) c.set("#f4f6f8");
        else c.set("#5d7a4a").lerp(new THREE.Color("#7c7a78"), Math.min(1, part * 2.4));
        c.multiplyScalar(speck);
        colour.push(c.r, c.g, c.b);
        if (i < across && k < deep - 1) {
          const n = i * deep + k;
          index.push(n, n + 1, n + deep, n + 1, n + deep + 1, n + deep);
        }
      }
    }
    // The cut face at the rim, down to the edge of the model.
    const rimFrom = position.length / 3;
    for (let i = 0; i <= across; i += 1) {
      const n = (i * deep + deep - 1) * 3;
      position.push(position[n], position[n + 1], position[n + 2], position[n], -2, position[n + 2]);
      c.set("#8a6f55");
      colour.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (i < across) index.push(rimFrom + i * 2, rimFrom + i * 2 + 1, rimFrom + i * 2 + 2, rimFrom + i * 2 + 1, rimFrom + i * 2 + 3, rimFrom + i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    add(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }));
    taken.push((_x, _z, at, r) => angleGap(at, t) < half * 0.96 && r > from + 2);
  };
  const blocks = ["#d9d2c5", "#c4bdb2", "#b7c3cb", "#cbb7a0", "#e6e0d4", "#a9b4ba"];
  scene.features.forEach((f) => {
    const t = rad(f.angleDeg);
    const d = dir(t);
    const turn = Math.PI - t;
    const local = (out: number, sideWay: number) => ({ x: d.x * out - d.z * sideWay, z: d.z * out + d.x * sideWay });
    if (f.label && f.type !== "pavilion") {
      const out = f.type === "mediaCentre" || f.type === "scoreboard" ? oval.edge(t) + 28 : (rim + land) / 2;
      labels.push([f.label, d.x * out, d.z * out]);
    }
    if (f.type === "sea") {
      const shore = rim + 14;
      beyond(t, shore - 7, land, 0.03, lambert("#e3cf9f"));
      const arc = beyond(t, shore, land, 0.12, water);
      const skirt: number[] = [];
      const faces: number[] = [];
      for (let i = 0; i <= 40; i += 1) {
        const p = dir(t - arc + (2 * arc * i) / 40);
        skirt.push(p.x * (land + 0.1), 0.12, p.z * (land + 0.1), p.x * (land + 0.1), -2.2, p.z * (land + 0.1));
        if (i < 40) faces.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      }
      const cut = new THREE.BufferGeometry();
      cut.setAttribute("position", new THREE.Float32BufferAttribute(skirt, 3));
      cut.setIndex(faces);
      cut.computeVertexNormals();
      add(cut, water, "none");
      // Waves, and a few boats.
      for (let i = 0; i < 26; i += 1) {
        const p = local(shore + 3 + rnd() * (land - shore - 14), (rnd() - 0.5) * land * 0.8);
        if (Math.hypot(p.x, p.z) > land - 8) continue;
        boxes.add(p.x, 0.16, p.z, 5 + rnd() * 6, 0.05, 0.4, "#a9d5e6", turn);
        if (i % 6) continue;
        boxes.add(p.x, 0.7, p.z, 6, 1.1, 2.2, WHITE, turn + rnd());
        rails.add(new THREE.Vector3(p.x, 1, p.z), new THREE.Vector3(p.x, 7.5, p.z), 0.1);
        boxes.add(p.x, 4.6, p.z, 0.08, 5, 2.6, "#fff6e6", turn + 0.4);
      }
    }
    if (f.type === "river") {
      beyond(t, rim + 9, rim + 41, 0.03, lambert("#b9b07e"));
      beyond(t, rim + 12, rim + 38, 0.1, water);
    }
    if (f.type === "mountain") hillsAt(f, /table/i.test(f.label ?? "") ? 78 : 112, rad(62), /table/i.test(f.label ?? ""));
    if (f.type === "hills") hillsAt(f, 27, rad(46), false);
    if (f.type === "trees") {
      for (let i = 0; i < (lowPower ? 70 : 150); i += 1) wishes.push([t + (rnd() - 0.5) * 1.3, rim + 4 + rnd() * (land - rim - 10)]);
    }
    if (f.type === "fort") {
      const stone = look.stone;
      const out = rim + 24;
      const reach = Math.min(74, Math.sqrt(land * land - out * out) - 12);
      const p = local(out, 0);
      boxes.add(p.x, 5, p.z, reach * 2, 10, 4.5, stone, turn);
      for (let x = -reach; x <= reach; x += 3) {
        const q = local(out - 1.7, x);
        boxes.add(q.x, 10.8, q.z, 1.7, 1.7, 0.9, shade(stone, 0.03), turn);
      }
      for (let k = -2; k <= 2; k += 1) {
        const q = local(out, (k * reach) / 2);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.6, k ? 14 : 18, 14), lambert(shade(stone, -0.03)));
        tower.position.set(q.x, k ? 7 : 9, q.z);
        tower.castShadow = true;
        tower.receiveShadow = true;
        root.add(tower);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(4, 14, 7, 0, TAU, 0, Math.PI / 2), lambert(shade(stone, 0.08)));
        cap.position.set(q.x, k ? 14 : 18, q.z);
        cap.castShadow = true;
        root.add(cap);
      }
      const door = local(out - 5.7, 0);
      boxes.add(door.x, 4, door.z, 4, 8, 0.4, "#4a3527", turn);
      taken.push((x, z) => {
        const o = x * d.x + z * d.z;
        return o > out - 12 && o < out + 9 && Math.abs(x * d.z - z * d.x) < reach + 9;
      });
    }
    if (f.type === "city") {
      const count = lowPower ? 26 : 44;
      for (let i = 0; i < count * 3 && i < 160; i += 1) {
        const a = t + (rnd() - 0.5) * 1.15;
        const r = rim + 10 + rnd() * (land - rim - 22);
        const p = { x: Math.sin(a) * r, z: -Math.cos(a) * r };
        if (taken.some((no) => no(p.x, p.z, a, r))) continue;
        const w = 7 + rnd() * 6;
        const deepB = 7 + rnd() * 5;
        const h = 9 + Math.pow(rnd(), 2) * (look.tall ? 62 : 30);
        boxes.add(p.x, h / 2, p.z, w, h, deepB, blocks[Math.floor(rnd() * blocks.length)], Math.PI - a);
        for (let y = 3; y < h - 1.5; y += 3.4) windows.add(p.x, y, p.z, w * 0.86, 1.3, deepB + 0.14, "#ffffff", Math.PI - a);
        taken.push((x, z) => Math.hypot(x - p.x, z - p.z) < 11);
      }
    }
    if (f.type === "cathedral") {
      const at = local(rim + 26, 0);
      const stone = "#cdb38a";
      const slate = lambert("#5b6168");
      const q = local(rim + 34, 0);
      boxes.add(q.x, 7, q.z, 12, 14, 26, stone, turn);
      const gable = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 26, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 0.8, 1), slate);
      gable.position.set(q.x, 16.4, q.z);
      gable.rotation.y = turn;
      gable.castShadow = true;
      root.add(gable);
      [-8, 8].forEach((x) => {
        const w = local(rim + 21, x);
        boxes.add(w.x, 14, w.z, 7, 28, 7, stone, turn);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(4.7, 20, 4).rotateY(Math.PI / 4), slate);
        spire.position.set(w.x, 38, w.z);
        spire.rotation.y = turn;
        spire.castShadow = true;
        root.add(spire);
      });
      taken.push((x, z) => Math.hypot(x - at.x, z - at.z) < 30);
    }
    if (f.type === "gasholder") {
      [-24, 24].forEach((x, n) => {
        const p = local(rim + 25 + n * 5, x);
        const r = n ? 14 : 19;
        const h = n ? 24 : 33;
        for (let i = 0; i < 16; i += 1) {
          const a = (i / 16) * TAU;
          const b = ((i + 1) / 16) * TAU;
          const c1 = (k: number, y: number) => new THREE.Vector3(p.x + Math.cos(k) * r, y, p.z + Math.sin(k) * r);
          rails.add(c1(a, 0), c1(a, h), 0.4);
          [h * 0.34, h * 0.67, h].forEach((y) => rails.add(c1(a, y), c1(b, y), 0.26));
        }
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r - 1.6, r - 1.6, h * 0.3, 32), lambert("#8fa39a"));
        drum.position.set(p.x, h * 0.15, p.z);
        drum.castShadow = true;
        root.add(drum);
        taken.push((x2, z2) => Math.hypot(x2 - p.x, z2 - p.z) < r + 5);
      });
    }
  });

  // ------------------------------------------------------------ trees
  const trunks: THREE.Matrix4[] = [];
  const leaves: THREE.Matrix4[] = [];
  const greens: THREE.Color[] = [];
  const plant = (a: number, r: number) => {
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    if (r > land - 5 || r < rim - 8 || oval.ringOf(x, z).off < road + 14) return;
    if (taken.some((no) => no(x, z, (a + TAU) % TAU, r))) return;
    const s = 0.75 + rnd() * 0.75;
    const at = new THREE.Vector3(x, 0, z);
    const turn = new THREE.Quaternion().setFromAxisAngle(upAxis, rnd() * TAU);
    trunks.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(s, s, s)));
    leaves.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(s * (0.9 + rnd() * 0.3), s * (0.85 + rnd() * 0.4), s)));
    greens.push(new THREE.Color().setHSL(0.23 + rnd() * 0.09, 0.42 + rnd() * 0.16, 0.17 + rnd() * 0.1));
  };
  wishes.forEach(([a, r]) => plant(a, r));
  for (let i = 0; i < (lowPower ? 330 : 640); i += 1) plant(rnd() * TAU, Math.sqrt(rnd()) * (land - rim) + rim - 6);
  // Along the top of the grass banks.
  bays.forEach((bay, i) => {
    if (bay.kind !== "bank" || bay.low || angleGap(i * BAY, view) < (scene.style === "bank" ? 0 : 0.5)) return;
    if (angleGap(i * BAY, gate) < 0.13) return;
    const t = (i + (rnd() - 0.5) * 0.6) * BAY;
    const p = oval.point(t, 36 + rnd() * 5);
    const s = 1 + rnd() * 0.7;
    const at = new THREE.Vector3(p.x, onLine(BANK, 38) - 0.6, p.z);
    const turn = new THREE.Quaternion().setFromAxisAngle(upAxis, rnd() * TAU);
    trunks.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(s, s, s)));
    leaves.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(s, s, s)));
    greens.push(new THREE.Color().setHSL(0.25 + rnd() * 0.06, 0.45, 0.17 + rnd() * 0.08));
  });
  addTrees(root, trunks, leaves, greens);

  // ------------------------------------------------------------ people
  const people: Person[] = picnic;
  const trousers = () => (rnd() > 0.5 ? "#2c3442" : "#6c6a66");
  for (let i = 0; i < (lowPower ? 200 : 480); i += 1) {
    const p = oval.point(rnd() * TAU, built + 1 + rnd() * 8);
    people.push({ ...p, y: 0.04, turn: rnd() * TAU, shirt: pick(), legs: trousers() });
  }
  for (let i = 0; i < (small ? 40 : lowPower ? 90 : 210); i += 1) {
    const p = spot(gateR + 4 + rnd() * (plazaTo - gateR - 6), (rnd() - 0.5) * (plazaWide - 6));
    people.push({ ...p, y: 0.1, turn: gateTurn + Math.PI + (rnd() - 0.5) * 1.6, shirt: pick(), legs: trousers() });
  }
  // On the grass banks: some always there, the rest with the crowd.
  const lying: Person[] = [];
  bays.forEach((bay, i) => {
    if (bay.kind !== "bank") return;
    for (let k = 0; k < (lowPower ? 22 : 60); k += 1) {
      const t = (i + rnd() - 0.5) * BAY;
      const off = 6 + rnd() * (bankEnd(bay) - 7);
      const p = oval.point(t, off);
      (k < 5 ? people : lying).push({ ...p, y: onLine(bankOf(bay), off) - (rnd() < 0.7 ? 0.45 : 0), turn: oval.turn(t) + Math.PI, shirt: pick(), legs: trousers() });
    }
  });
  const whites = look.whites;
  const field = whites ? WHITE : look.fielders;
  const scale = Math.min(...ground.boundary.straight, ...ground.boundary.square) / 75;
  const team: [number, number, string][] = [
    [0.5, -24, field], [0, 24, field], [6, 23, field], [22, 12, field], [27, -8, field], [-20, -16, field], [-24, 10, field],
    [61 * scale, 20 * scale, field], [-58 * scale, 30 * scale, field], [-44 * scale, -50 * scale, field], [30 * scale, -60 * scale, field],
    [0.8, 9, whites ? "#fffdf6" : look.batters], [-1.6, -9, whites ? "#fffdf6" : look.batters], [1.6, -12.5, "#dfe8ef"], [-22, 9.5, "#dfe8ef"],
  ];
  (players ? team : []).forEach(([x, z, shirt], i) => {
    const batter = i === 11 || i === 12;
    const turn = Math.atan2(-x, 9 - z);
    people.push({ x, y: 0, z, turn, shirt, legs: i > 12 ? "#23252b" : shirt, hair: whites && !batter ? "#1f3a2c" : batter ? "#1d2f55" : shirt });
    if (!batter) return;
    [-0.1, 0.1].forEach((dx) => boxes.add(x + dx, 0.34, z + (z > 0 ? -0.1 : 0.1), 0.17, 0.6, 0.09, WHITE));
    boxes.add(x - 0.32, 0.36, z, 0.11, 0.6, 0.05, "#dcb878", turn, 0.2);
    boxes.add(x - 0.32, 0.76, z + 0.02, 0.035, 0.3, 0.035, "#30343c", turn, 0.2);
  });
  addPeople(root, people);
  if (lying.length) addPeople(crowd, lying);

  // ------------------------------------------------------------ put together
  if (seats.length) {
    const seatMesh = instanced(seatShape(), new THREE.MeshLambertMaterial(), seats, seatColours);
    seatMesh.receiveShadow = true;
    root.add(seatMesh);
    addCrowd(crowd, places, wide, lowPower, rnd);
  }
  crowd.visible = false;
  const boxMesh = boxes.mesh(new THREE.MeshLambertMaterial());
  boxMesh.castShadow = true;
  boxMesh.receiveShadow = true;
  root.add(boxMesh, rails.mesh(lambert("#e0dcd2"), 4), windows.mesh(shines(lambert("#5d7180"), "#ffd596", 0.75)));
  const street = new THREE.BufferGeometry();
  street.setAttribute("position", new THREE.Float32BufferAttribute(postGlow, 3));
  const streetGlow = new THREE.Points(
    street,
    new THREE.PointsMaterial({ map: spark, color: "#ffc98a", size: 13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  streetGlow.name = "streetGlow";
  streetGlow.visible = false;
  root.add(streetGlow);

  // ------------------------------------------------------------ views, walking
  const turnOf = (t: number) => Math.PI - t;
  const three = (t: number, r: number, y: number, sideWay = 0): [number, number, number] => {
    const d = dir(t);
    return [d.x * r - d.z * sideWay, y, d.z * r + d.x * sideWay];
  };
  // A seat facing the view: high up, on the far side.
  const seatBay = (() => {
    const wish = near(view + Math.PI);
    for (let k = 0; k < BAYS; k += 1) {
      const j = wrap(wish + (k % 2 ? 1 : -1) * Math.ceil(k / 2));
      if ((bays[j].kind === "stand" && bays[j].stand < 91) || bays[j].kind === "bank") return j;
    }
    return wish;
  })();
  const seatEnd = bays[seatBay].tiers ? backOf(bays[seatBay].tiers) : bays[seatBay].low ? { off: 22, y: 7 } : { off: 32, y: 12 };
  const seatT = seatBay * BAY;
  const walkGate = gates.reduce(
    (best, t) => (angleGap(t, view + Math.PI * 0.8) < angleGap(best, view + Math.PI * 0.8) ? t : best),
    gates[0] ?? tunnel,
  );
  const k = land / 236;
  const fieldR = oval.edge(view);
  const pavAt = oval.edge(tunnel);
  const mean = ([a, b]: [number, number]) => Math.round((a + b) / 2);
  labels.unshift(
    [pavilion?.label ?? "Players' tunnel", td.x * (pavAt + 26), td.z * (pavAt + 26)],
    ["Pitch", 0, 0],
    ["Main entrance", gd.x * gateR, gd.z * gateR],
    [`Straight boundary: about ${mean(ground.boundary.straight)} m`, 0, -45],
    [`Square boundary: about ${mean(ground.boundary.square)} m`, 0, 45],
  );
  const mapReach = widest + back + 8;

  return {
    root, roof, screens, crowd, lamps, glow, nightGlow, ribbon,
    views: {
      overview: { from: three(gate, 490 * k, (high ? 195 : 235) * k, -171 * k), at: three(gate, 14, high ? -4 : -30) },
      entrance: { from: three(gate, gateR + (small ? 62 : 104), small ? 15 : 21, small ? -16 : -34), at: three(gate, gateR - 14, small ? 11 : 20, -3) },
      pitch: { from: three(view + Math.PI, fieldR * 0.72, 7, 26), at: three(view, 12, high ? 15 : 9) },
      pavilion: { from: three(tunnel + Math.PI, 26, 15, 10), at: three(tunnel, pavAt + 12, pavilion ? 13 : 11) },
      seat: { from: three(seatT, oval.edge(seatT) + seatEnd.off - 5, seatEnd.y + 2.4), at: three(view, 18, high ? 12 : 2) },
    },
    walk: walkPlan({
      ringOf: oval.ringOf,
      edge: oval.edge,
      tunnel: { t: tunnel, half: TUNNEL_HALF, length: under },
      gates,
      gateHalf: GATE_HALF,
      height: (t, off) => {
        const bay = bayAt(t);
        if (bay.kind === "bank") return onLine(bankOf(bay), off);
        if (bay.kind === "gap" || off < 1.6) return 0;
        if (off < 4) return ((off - 1.6) / 2.4) * ONLY.y;
        return ONLY.y + ((off - 4) / DEPTH) * ONLY.rise;
      },
      top: (t) => {
        const bay = bayAt(t);
        if (bay.kind === "bank") return bankEnd(bay);
        if (bay.kind === "gap") return 0;
        const tier = tiersOf(Math.max(1, bay.tiers))[0];
        return bay.kind === "pavilion" ? 11 : tier.off + tier.rows * DEPTH - 1.2;
      },
      starts: {
        tunnel: { x: td.x * (edge + under - 4), z: td.z * (edge + under - 4), yaw: turnOf(tunnel), pitch: 0 },
        middle: { x: 3, z: 14, yaw: 0.12, pitch: 0.12 },
        stands: { ...oval.point(walkGate, 17), yaw: turnOf(walkGate), pitch: -0.12 },
      },
    }),
    labels,
    reach: { x: land + 6, z: land + 10, middle: 0 },
    sun: gate + 0.83,
    beam: scene.floodlights === "none" ? 0.28 : 1,
    beamAt: (t) => oval.point(t, 18),
    mapReach,
    drawMap: (ctx, c, m) => {
      const wedge = (i: number, off: number, color: string) => {
        ctx.beginPath();
        ctx.moveTo(c, c);
        for (let n = 0; n <= 3; n += 1) {
          const p = oval.point((i - 0.52 + (n / 3) * 1.04) * BAY, off);
          ctx.lineTo(c + p.x * m, c + p.z * m);
        }
        ctx.fillStyle = color;
        ctx.fill();
      };
      bays.forEach((_, i) => wedge(i, back + 4, WHITE));
      bays.forEach((bay, i) => {
        if (bay.kind === "bank") wedge(i, 34, "#6f9a52");
        else if (bay.kind === "pavilion") wedge(i, 32, look.pavilionRoof);
        else if (bay.kind === "stand") wedge(i, backOf(bay.tiers).off, look.mapSeat);
      });
      bays.forEach((_, i) => wedge(i, 3, WHITE));
      bays.forEach((_, i) => wedge(i, 0, "#4f9a3c"));
      ctx.fillStyle = "#e6cf9d";
      ctx.fillRect(c - 3 * m, c - 11 * m, 6 * m, 22 * m);
    },
  };
};
