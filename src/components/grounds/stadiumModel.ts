// The Narendra Modi Stadium as a model: every part is built from code, in
// metres, with no downloaded files. Simplified from photos, not a survey.
import * as THREE from "three";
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
import { walkPlan } from "./stadiumWalk";
import {
  Boxes,
  FENCE_X,
  FENCE_Z,
  ROPE_GAP,
  Struts,
  TAU,
  angleGap,
  instanced,
  outward,
  ringOf,
  ringPoint,
  seeded,
  slab,
  sweep,
} from "./stadiumKit";

const CREAM = "#e9e1d1";
const WHITE = "#f4f1ea";
const CONCRETE = "#b9b2a5";
const ORANGE = "#f0641e";
const BLUE = "#1d3f9c";
const DARK = "#2b2a2c";

/** Blocks of seats, with a stairway between each two. Block 0 is over the tunnel. */
const BAYS = 64;
const BAY = TAU / BAYS;

// The two tiers of seats: first row's distance and height, then steps per row.
const LOWER = { off: 4, y: 1.8, rows: 34, depth: 0.85, rise: 0.42 };
const UPPER = { off: 29, y: 21, rows: 30, depth: 0.85, rise: 0.68 };
/** Rows left out above the tunnel, and where the pavilion replaces seats. */
const TUNNEL_ROWS = 7;
const PAVILION = { fromRow: 12, half: BAY * 3.5 };

const TUNNEL = { half: 3.4, height: 3.6, near: FENCE_Z, far: FENCE_Z + 44 };
const PODIUM = { inner: 46, outer: 92, y: 5.5 };
/** Gates in the boards that lead up into the seats (walk mode). */
const STAND_GATES = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((n) => (n * TAU) / 16 + BAY / 2);
const GATE_HALF = 1.6;

const ROOF = { inner: 20, outer: 72, yIn: 50, yOut: 47 };
const LAMPS = 128;

/** How high the seats are at a distance outside the boards (walk mode). */
const standHeight = (off: number) => {
  if (off < 1.6) return 0;
  if (off < LOWER.off) return ((off - 1.6) / (LOWER.off - 1.6)) * LOWER.y;
  return LOWER.y + ((off - LOWER.off) / LOWER.depth) * LOWER.rise;
};
const STAND_TOP = LOWER.off + LOWER.rows * LOWER.depth - 1.2;

const v = (t: number, off: number, y: number) => {
  const p = ringPoint(t, off);
  return new THREE.Vector3(p.x, y, p.z);
};

/** The wave of orange across the blue upper seats. */
const upperColour = (t: number, height: number) => {
  const u = ((t / TAU) * 12) % 1;
  const wave = 0.14 + 0.72 * Math.abs(2 * u - 1);
  return Math.abs(height - wave) < 0.17 ? ORANGE : BLUE;
};

const tierOutline = (tier: typeof LOWER, from: number, to: number) => {
  const line: [number, number][] = [];
  for (let r = from; r < to; r += 1) {
    const off = tier.off + r * tier.depth;
    const y = tier.y + r * tier.rise;
    line.push([off, y], [off + tier.depth, y]);
  }
  return line;
};

export const buildStadium = (lowPower: boolean, players = true): StadiumParts => {
  const root = new THREE.Group();
  const roof = new THREE.Group();
  const screens = new THREE.Group();
  const crowd = new THREE.Group();
  root.add(roof, screens, crowd);
  const rnd = seeded(2020);
  const smooth = lowPower ? 128 : 192;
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

  const cream = shines(lambert(CREAM), "#ffb469", 0.13);
  const white = lambert(WHITE);
  const concrete = lambert(CONCRETE);
  const dark = lambert(DARK);
  const boxes = new Boxes();
  const rails = new Struts();

  // ------------------------------------------------------------ the field
  const oval = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
  const flat = oval.attributes.position as THREE.BufferAttribute;
  const flatUv = oval.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < flat.count; i += 1) {
    const x = flat.getX(i) * FENCE_X;
    const z = flat.getZ(i) * FENCE_Z;
    flat.setXYZ(i, x, 0, z);
    flatUv.setXY(i, 0.5 + x / (FENCE_Z * 2 + 2), 0.5 - z / (FENCE_Z * 2 + 2));
  }
  oval.computeBoundingSphere();
  const grass = new THREE.MeshLambertMaterial({ map: drawGrass(lowPower ? 1024 : 2048, FENCE_Z + 1) });
  add(oval, grass, "take");
  const pitch = add(
    new THREE.PlaneGeometry(4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: drawPitch(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    "take",
  );
  pitch.position.y = 0.02;
  [-10.06, 10.06].forEach((z) => {
    [-0.11, 0, 0.11].forEach((x) =>
      rails.add(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 0.71, z), 0.022),
    );
    boxes.add(0, 0.72, z, 0.26, 0.025, 0.03, "#f3e7c9");
  });
  add(sweep([[-ROPE_GAP - 0.2, 0], [-ROPE_GAP - 0.1, 0.24], [-ROPE_GAP + 0.1, 0.24], [-ROPE_GAP + 0.2, 0]]), white, "none");

  // Boards, in stretches between the gates and the tunnel.
  const boardMap = drawBoards();
  boardMap.wrapS = THREE.RepeatWrapping;
  const boardMaterial = shines(lambert("#ffffff", { map: boardMap, emissiveMap: boardMap }), "#ffffff", 0.75);
  const openings = STAND_GATES.map((t) => ({ t, half: GATE_HALF / FENCE_X }));
  openings.unshift({ t: 0, half: TUNNEL.half / FENCE_X });
  openings.forEach((gate, i) => {
    const next = openings[(i + 1) % openings.length];
    const from = gate.t + gate.half;
    const to = (i + 1 === openings.length ? TAU : next.t) - next.half;
    const strip = sweep([[0, 0.05], [-0.25, 1.05]], from, to, smooth);
    const uv = strip.attributes.uv as THREE.BufferAttribute;
    const turns = Math.max(1, Math.round(((to - from) * FENCE_X) / 34));
    // u runs backwards: the words are read from inside the ground.
    for (let k = 0; k < uv.count; k += 1) uv.setX(k, uv.getX(k) * turns);
    add(strip, boardMaterial, "both");
    add(sweep([[0.12, 0.05], [-0.13, 1.05]], from, to, smooth), dark, "none"); // seen from the seats
  });
  add(sweep([[-0.4, 0.01], [LOWER.off, 0.01]]), lambert("#4b6b52"), "take");

  // ------------------------------------------------------------ the seats
  const step = lambert("#aaa49a");
  const gap = BAY / 2;
  const tierFace = (outline: [number, number][], ranges: [number, number][]) =>
    ranges.forEach(([a, b]) => add(sweep(outline, a, b, smooth), step, "both"));
  tierFace([[LOWER.off, 0], [LOWER.off, LOWER.y]], [[gap, TAU - gap]]);
  tierFace(tierOutline(LOWER, 0, TUNNEL_ROWS), [[gap, TAU - gap]]);
  tierFace(tierOutline(LOWER, TUNNEL_ROWS, PAVILION.fromRow), [[0, TAU]]);
  tierFace(tierOutline(LOWER, PAVILION.fromRow, LOWER.rows), [[PAVILION.half, TAU - PAVILION.half]]);
  tierFace(tierOutline(UPPER, 0, UPPER.rows), [[0, TAU]]);
  // Side walls and lintel round the opening over the tunnel.
  const mouth = LOWER.off + TUNNEL_ROWS * LOWER.depth;
  [-1, 1].forEach((side) => {
    const p = ringPoint(side * gap, (LOWER.off + mouth) / 2);
    boxes.add(p.x, 2.2, p.z, 0.4, 4.4, mouth - LOWER.off + 0.2, WHITE, outward(side * gap));
  });
  boxes.add(0, 4.35, -(FENCE_Z + mouth + 0.2), 9, 1.5, 0.5, ORANGE);
  [-1, 1].forEach((side) => boxes.add(side * 3.95, 1.8, -(FENCE_Z + mouth + 0.2), 1.1, 3.6, 0.5, WHITE));

  // Steps up from the field at each gate.
  STAND_GATES.forEach((t) => {
    for (let i = 0; i < 5; i += 1) {
      const p = ringPoint(t, 1.8 + i * 0.45);
      boxes.add(p.x, 0.18 * (i + 1), p.z, GATE_HALF * 2, 0.36 * (i + 1), 0.46, "#d8d3c8", outward(t));
    }
  });

  const wide = lowPower ? 3 : 1; // on phones one shape stands for three seats
  const spacing = 0.62 * (lowPower ? 1 : 1.35) * wide;
  const seats: THREE.Matrix4[] = [];
  const seatColours: THREE.Color[] = [];
  const palette: { [name: string]: THREE.Color[] } = {};
  [ORANGE, BLUE, WHITE].forEach((name) => {
    palette[name] = [0, 0.02, -0.025, 0.035].map((shift) => new THREE.Color(name).offsetHSL(0, 0, shift));
  });
  const places: Place[] = [];
  const seatScale = new THREE.Vector3((lowPower ? 1 : 1.35) * wide, 1, 1);
  const spin = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  [LOWER, UPPER].forEach((tier) => {
    for (let row = 0; row < tier.rows; row += 1) {
      const off = tier.off + (row + 0.5) * tier.depth;
      const y = tier.y + row * tier.rise;
      const radius = (FENCE_X + FENCE_Z) / 2 + off;
      const perBay = Math.floor((radius * BAY - 1.2) / spacing);
      for (let bay = 0; bay < BAYS; bay += 1) {
        const middle = bay * BAY;
        if (tier === LOWER) {
          if (!bay && row < TUNNEL_ROWS) continue;
          if (row >= PAVILION.fromRow && angleGap(middle, 0) < PAVILION.half) continue;
        }
        for (let i = 0; i < perBay; i += 1) {
          const t = middle + ((i - (perBay - 1) / 2) * spacing) / radius;
          const p = ringPoint(t, off);
          spin.setFromAxisAngle(upAxis, outward(t));
          seats.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), spin, seatScale));
          let name = ORANGE;
          if (tier === UPPER) name = angleGap(middle, 0) < PAVILION.half ? WHITE : upperColour((t + TAU) % TAU, row / tier.rows);
          seatColours.push(palette[name][Math.floor(rnd() * 4)]);
          places.push({ turn: outward(t), x: p.x, y, z: p.z });
        }
      }
    }
  });
  const seatMesh = instanced(seatShape(), new THREE.MeshLambertMaterial(), seats, seatColours);
  seatMesh.receiveShadow = true;
  root.add(seatMesh);

  addCrowd(crowd, places, wide, lowPower, rnd);

  // ------------------------------------- boxes and ribbon between the tiers
  const glass = shines(lambert("#33424f"), "#ffcf8a", 0.34);
  add(sweep([[33.4, 16], [33.8, 21]]), glass, "take");
  add(sweep(slab(29, 34.5, 20.3, 21)), white);
  add(sweep(slab(32.5, 38, 15.7, 16.1)), concrete);
  for (let i = 0; i < 128; i += 1) {
    const t = (i / 128) * TAU;
    const p = ringPoint(t, 33.3);
    boxes.add(p.x, 18.3, p.z, 0.35, 4.4, 0.7, WHITE, outward(t));
  }
  const ribbon = drawRibbon("Ahmedabad");
  ribbon.wrapS = THREE.RepeatWrapping;
  ribbon.repeat.set(9, 1);
  add(
    sweep([[28.9, 19.9], [28.9, 21.3]]),
    new THREE.MeshBasicMaterial({ map: ribbon, side: THREE.DoubleSide, toneMapped: false }),
    "none",
  );

  // ------------------------------------------------------------ the pavilion
  const pavFrom = -PAVILION.half;
  const pavTo = PAVILION.half;
  for (let level = 0; level < 3; level += 1) {
    const y = LOWER.y + PAVILION.fromRow * LOWER.rise + level * 4.6;
    const front = 15 + level * 3.6;
    add(sweep(slab(front, 34, y - 0.5, y), pavFrom, pavTo, 384), white);
    add(sweep([[front + 3.4, y], [front + 3.4, y + 4.1]], pavFrom, pavTo, 384), glass, "take");
    for (let i = 0; i <= 28; i += 1) {
      const t = pavFrom + ((pavTo - pavFrom) * i) / 28;
      const p = ringPoint(t, front + 3.3);
      boxes.add(p.x, y + 2, p.z, 0.22, 4.1, 0.3, WHITE, outward(t));
      if (i < 28) {
        const next = pavFrom + ((pavTo - pavFrom) * (i + 1)) / 28;
        rails.add(v(t, front + 0.2, y + 1.05), v(next, front + 0.2, y + 1.05), 0.05);
        rails.add(v(t, front + 0.2, y), v(t, front + 0.2, y + 1.05), 0.035);
        const s = ringPoint((t + next) / 2, front + 1.6);
        boxes.add(s.x, y + 0.45, s.z, 1.7, 0.5, 0.7, level % 2 ? BLUE : ORANGE, outward((t + next) / 2));
      }
    }
  }
  [pavFrom, pavTo].forEach((t) => {
    const p = ringPoint(t, 24.5);
    boxes.add(p.x, 13, p.z, 0.7, 15.4, 20, WHITE, outward(t));
  });

  // Dugouts and sight screens.
  [-1, 1].forEach((side) => {
    const t = side * 0.19;
    const p = ringPoint(t, 2.2);
    boxes.add(p.x, 2.5, p.z, 9, 0.18, 2.6, BLUE, outward(t));
    boxes.add(p.x, 0.45, p.z, 8, 0.5, 0.7, ORANGE, outward(t));
    [-4.2, 4.2].forEach((x) =>
      boxes.add(p.x + Math.cos(t) * x, 1.25, p.z + Math.sin(t) * x, 0.15, 2.5, 2.2, WHITE, outward(t)),
    );
    // Beside the tunnel at its end, straight behind the bowler at the other.
    boxes.add(side * 9.2, 3.2, -(FENCE_Z + 1.6), 9.5, 6, 0.4, WHITE);
  });
  boxes.add(0, 3.2, FENCE_Z + 1.8, 20, 6, 0.4, WHITE);

  // ------------------------------------------------------------ the tunnel
  // Flat colours: the sun never gets in here.
  const inside = new Boxes();
  const depth = TUNNEL.far - TUNNEL.near - mouth;
  const midZ = -(FENCE_Z + mouth + depth / 2);
  inside.add(0, -0.05, -(FENCE_Z + TUNNEL.far - TUNNEL.near) + 22, TUNNEL.half * 2, 0.14, 45, "#5a5854");
  inside.add(0, TUNNEL.height + 0.15, midZ, TUNNEL.half * 2 + 0.6, 0.3, depth, "#2a2a2e");
  [-1, 1].forEach((side) => {
    inside.add(side * (TUNNEL.half + 0.2), TUNNEL.height / 2, midZ, 0.4, TUNNEL.height, depth, "#3b3c42");
    for (let i = 0; i < 6; i += 1) {
      inside.add(side * (TUNNEL.half - 0.03), 1.75, -(FENCE_Z + mouth + 4 + i * 5.6), 0.08, 2.1, 4.4, (i + (side > 0 ? 1 : 0)) % 2 ? "#1b3a8a" : "#d4571b");
    }
  });
  inside.add(0, TUNNEL.height / 2, -(FENCE_Z + 44), TUNNEL.half * 2, TUNNEL.height, 0.4, "#26272b");
  root.add(inside.mesh(new THREE.MeshBasicMaterial()));
  const tubes = new Boxes();
  for (let i = 0; i < 7; i += 1) tubes.add(0, TUNNEL.height - 0.03, -(FENCE_Z + mouth + 3 + i * 4.8), 2.4, 0.06, 0.5, "#fff4dc");
  root.add(tubes.mesh(new THREE.MeshBasicMaterial({ toneMapped: false })));

  // ------------------------------------------------------------ the outside
  // Under the upper seats: ribbed panels leaning out, then open floors.
  const panels = shines(lambert("#8b8275"), "#ff9a4a", 0.32);
  const lean = sweep([[53, 22.5], [58.5, 43]], 0, TAU, lowPower ? 192 : 384);
  add(lean, panels);
  for (let i = 0; i < 192; i += 1) {
    const t = ((i + 0.5) / 192) * TAU;
    const p = ringPoint(t, 56);
    boxes.add(p.x, 32.7, p.z, 0.35, 21.4, 0.7, "#a39a8b", outward(t), -0.262);
  }
  add(sweep(slab(54, 60.5, 42.2, 43.4)), cream);
  const core = shines(lambert("#4a443e"), "#ffb866", 0.55);
  add(sweep([[50, 5], [50, 23]]), core, "take");
  [11.2, 16.8, 22.4].forEach((y, i) => {
    add(sweep(slab(48, 59 - i, y - 0.55, y)), cream);
    for (let k = 0; k < 192; k += 1) {
      const a = (k / 192) * TAU;
      const b = ((k + 1) / 192) * TAU;
      rails.add(v(a, 58.8 - i, y + 1), v(b, 58.8 - i, y + 1), 0.07);
      if (k % 2) rails.add(v(a, 58.8 - i, y), v(a, 58.8 - i, y + 1), 0.05);
    }
  });
  for (let i = 0; i < 64; i += 1) {
    const p = ringPoint(((i + 0.5) / 64) * TAU, 54);
    boxes.add(p.x, 14, p.z, 0.9, 17, 0.9, CONCRETE, outward(((i + 0.5) / 64) * TAU));
  }

  // The leaning V columns that hold the roof.
  const columns = new Struts();
  const pairs = 32;
  for (let i = 0; i < pairs; i += 1) {
    const t = ((i + 0.5) / pairs) * TAU;
    const foot = v(t, 64, PODIUM.y);
    const spread = (TAU / pairs) * 0.42;
    columns.add(foot, v(t - spread, ROOF.outer - 1, ROOF.yOut), 0.72);
    columns.add(foot, v(t + spread, ROOF.outer - 1, ROOF.yOut), 0.72);
    boxes.add(foot.x, PODIUM.y + 0.6, foot.z, 3, 1.2, 3, CREAM, outward(t));
    // Stair towers between every other pair, flights stacked left and right.
    if (i % 2) continue;
    const s = t + TAU / pairs / 2;
    for (let level = 0; level < 11; level += 1) {
      const p = ringPoint(s, 61.5);
      const slide = level % 2 ? 0.9 : -0.9;
      boxes.add(
        p.x + Math.cos(s) * slide, PODIUM.y + 1.1 + level * 1.62, p.z + Math.sin(s) * slide,
        5.6, 0.85, 3.6, WHITE, outward(s),
      );
    }
    const p = ringPoint(s, 61.5);
    boxes.add(p.x, PODIUM.y + 9, p.z, 2.2, 18, 2.4, "#8f8778", outward(s));
  }
  const columnMesh = columns.mesh(cream, 8);
  columnMesh.castShadow = true;
  columnMesh.receiveShadow = true;
  root.add(columnMesh);

  // ------------------------------------------------------------ the roof
  const folds = BAYS * 2;
  const roofPoints: number[] = [];
  const roofIndex: number[] = [];
  const cols = 5;
  for (let i = 0; i <= folds; i += 1) {
    const t = (i / folds) * TAU;
    const ridge = i % 2 ? 1 : 0;
    for (let k = 0; k < cols; k += 1) {
      const f = k / (cols - 1);
      const scallop = ridge ? 0 : 1.3;
      const off = ROOF.inner + (ROOF.outer - ROOF.inner) * f + (k === 0 ? scallop : k === cols - 1 ? -scallop : 0);
      const y = ROOF.yIn + (ROOF.yOut - ROOF.yIn) * f + ridge * (1.3 + 2.1 * f) + Math.sin(f * Math.PI) * 1.2;
      const p = ringPoint(t, off);
      roofPoints.push(p.x, y, p.z);
      if (i < folds && k < cols - 1) {
        const a = i * cols + k;
        roofIndex.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    }
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute("position", new THREE.Float32BufferAttribute(roofPoints, 3));
  cloth.setIndex(roofIndex);
  cloth.computeVertexNormals();
  add(cloth, shines(lambert("#e2d8c6", { flatShading: true }), "#ffe6bd", 0.16), "both", roof);

  const steel = new Struts();
  const thin = new Struts();
  for (let i = 0; i < BAYS; i += 1) {
    const t = (i / BAYS) * TAU;
    steel.add(v(t, ROOF.inner + 1, ROOF.yIn - 0.8), v(t, ROOF.outer - 1, ROOF.yOut - 0.6), 0.28);
    thin.add(v(t, ROOF.inner + 6, ROOF.yIn - 3.2), v(t, ROOF.outer - 14, ROOF.yOut - 0.7), 0.14);
    thin.add(v(t, ROOF.inner + 6, ROOF.yIn - 3.2), v(t, ROOF.inner + 1, ROOF.yIn - 0.8), 0.14);
  }
  // The light lattice standing above the outer edge.
  const lattice = lowPower ? 96 : 160;
  for (let i = 0; i < lattice; i += 1) {
    const a = (i / lattice) * TAU;
    const m = ((i + 0.5) / lattice) * TAU;
    const b = ((i + 1) / lattice) * TAU;
    const low = ROOF.yOut + 0.6;
    const high = ROOF.yOut + 6.2;
    thin.add(v(a, ROOF.outer, low), v(m, ROOF.outer + 2.6, high), 0.13);
    thin.add(v(m, ROOF.outer + 2.6, high), v(b, ROOF.outer, low), 0.13);
    thin.add(v(m, ROOF.outer + 2.6, high), v(m, ROOF.outer - 6, low + 1.4), 0.1);
    thin.add(v(m, ROOF.outer + 2.6, high), v(m + TAU / lattice, ROOF.outer + 2.6, high), 0.16);
    steel.add(v(a, ROOF.outer, low), v(b, ROOF.outer, low), 0.42);
    steel.add(v(a, ROOF.inner + 1, ROOF.yIn - 0.4), v(b, ROOF.inner + 1, ROOF.yIn - 0.4), 0.4);
    thin.add(v(a, ROOF.inner + 6, ROOF.yIn - 3.2), v(b, ROOF.inner + 6, ROOF.yIn - 3.2), 0.16);
  }
  const steelMesh = steel.mesh(lambert("#d9d2c4"));
  steelMesh.castShadow = true;
  roof.add(steelMesh, thin.mesh(lambert("#cfc8ba"), 4));

  // Lamps along the inner edge.
  const lampPlaces: THREE.Matrix4[] = [];
  const glowPoints: number[] = [];
  for (let i = 0; i < LAMPS; i += 1) {
    const t = ((i + 0.5) / LAMPS) * TAU;
    const p = ringPoint(t, ROOF.inner + 0.4);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, outward(t), 0, "YXZ"));
    lampPlaces.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, ROOF.yIn - 1.5, p.z), q, new THREE.Vector3(3.6, 1, 0.5)));
    const g = ringPoint(t, ROOF.inner - 0.4);
    glowPoints.push(g.x, ROOF.yIn - 1.6, g.z);
  }
  const lamps = instanced(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    lampPlaces,
    lampPlaces.map(() => new THREE.Color("#8e8b84")),
  );
  root.add(lamps);
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute("position", new THREE.Float32BufferAttribute(glowPoints, 3));
  glowGeometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(LAMPS * 3), 3));
  const spark = drawSpark();
  const glow = new THREE.Points(
    glowGeometry,
    new THREE.PointsMaterial({
      map: spark, size: 24, vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }),
  );
  glow.visible = false;
  root.add(glow);

  // ------------------------------------------------------------ big screens
  const picture = new THREE.MeshBasicMaterial({ map: drawScreen(), toneMapped: false });
  [TAU * 0.14, TAU * 0.64].forEach((t) => {
    const p = ringPoint(t, 47);
    const group = new THREE.Group();
    group.position.set(p.x, 40.5, p.z);
    group.rotation.y = outward(t);
    const back = new THREE.Mesh(new THREE.BoxGeometry(27, 12.4, 1), dark);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(26, 11.4), picture);
    front.position.z = -0.56;
    front.rotation.y = Math.PI;
    group.add(back, front);
    screens.add(group);
  });

  // ------------------------------------------------------------ the podium
  const paving = lambert("#cdb79c");
  add(sweep(slab(PODIUM.inner, PODIUM.outer, PODIUM.y - 1.1, PODIUM.y)), paving);
  add(sweep([[78, PODIUM.y + 0.03], [80, PODIUM.y + 0.03]]), lambert("#b8573a"), "take");
  add(sweep([[PODIUM.outer + 0.05, PODIUM.y - 1.2], [PODIUM.outer + 0.05, PODIUM.y + 0.15]]), white);
  add(sweep([[PODIUM.outer - 5, 0], [PODIUM.outer - 5, PODIUM.y - 1]]), core, "take");
  for (let i = 0; i < 128; i += 1) {
    const t = (i / 128) * TAU;
    const p = ringPoint(t, PODIUM.outer - 0.8);
    boxes.add(p.x, 2.2, p.z, 0.8, 4.4, 0.8, CREAM, outward(t));
    if (angleGap(t, Math.PI) < 0.085) continue; // the bridge from the gate
    const next = ((i + 1) / 128) * TAU;
    rails.add(v(t, PODIUM.outer - 0.3, PODIUM.y + 1.1), v(next, PODIUM.outer - 0.3, PODIUM.y + 1.1), 0.07);
    rails.add(v(t, PODIUM.outer - 0.3, PODIUM.y + 0.6), v(next, PODIUM.outer - 0.3, PODIUM.y + 0.6), 0.05);
    rails.add(v(t, PODIUM.outer - 0.3, PODIUM.y), v(t, PODIUM.outer - 0.3, PODIUM.y + 1.1), 0.06);
  }

  // ------------------------------------------------------------ the land
  const west = 212;
  const north = -216;
  const south = 262;
  const corner = 46;
  const outline = new THREE.Shape();
  outline.moveTo(-west + corner, -south);
  outline.lineTo(west - corner, -south);
  outline.quadraticCurveTo(west, -south, west, -south + corner);
  outline.lineTo(west, -north - corner);
  outline.quadraticCurveTo(west, -north, west - corner, -north);
  outline.lineTo(-west + corner, -north);
  outline.quadraticCurveTo(-west, -north, -west, -north - corner);
  outline.lineTo(-west, -south + corner);
  outline.quadraticCurveTo(-west, -south, -west + corner, -south);
  const block = (from: number, thick: number, material: THREE.Material, grow = 1) => {
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 14 });
    geometry.rotateX(-Math.PI / 2).scale(grow, 1, grow).translate(0, from, 0);
    return add(geometry, material);
  };
  // The land has a hole for the field: the model's floor sits just under it.
  block(-2.2, 2.1, lambert("#557037"));
  block(-3.6, 1.5, lambert("#d9cdb8"), 1.012);
  block(-11, 7.5, lambert("#8a6243"), 1.004);

  const tarmac = lambert("#56565a", { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  add(sweep([[PODIUM.outer - 6, 0.02], [98, 0.02]]), lambert("#c9bba4"), "take");
  add(sweep([[98, 0.05], [109, 0.05]]), tarmac, "take");
  add(sweep(slab(97.4, 98, 0, 0.3)), white, "take");
  add(sweep(slab(109, 109.6, 0, 0.3)), white, "take");
  for (let i = 0; i < 120; i += 1) {
    const t = (i / 120) * TAU;
    const p = ringPoint(t, 103.5);
    boxes.add(p.x, 0.09, p.z, 3.2, 0.03, 0.25, "#f1ede2", outward(t));
  }

  // The plaza in front of the gate.
  const plaza = new THREE.PlaneGeometry(96, 62).rotateX(-Math.PI / 2).translate(0, 0.08, 229.5);
  add(plaza, lambert("#d6c1a4", { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), "take");
  for (let i = -5; i <= 5; i += 1) boxes.add(i * 9, 0.12, 230, 0.9, 0.06, 60, "#b8573a");
  for (let i = 0; i < 5; i += 1) boxes.add(0, 0.12, 204 + i * 13, 96, 0.06, 0.9, "#b8573a");

  // ------------------------------------------------------------ the main gate
  const gateZ = 214;
  const deckFrom = FENCE_Z + PODIUM.outer - 3;
  boxes.add(0, PODIUM.y - 0.45, (deckFrom + gateZ) / 2, 30, 0.9, gateZ - deckFrom, "#cdb79c");
  [-1, 1].forEach((side) => {
    boxes.add(side * 15, PODIUM.y + 0.5, (deckFrom + gateZ - 12) / 2, 0.4, 1.2, gateZ - deckFrom - 12, WHITE);
    // Wide stairs down to the plaza.
    for (let i = 0; i < 22; i += 1) {
      const y = PODIUM.y - (i + 1) * (PODIUM.y / 22);
      boxes.add(side * 22, y / 2 + 0.05, gateZ - 8 + i * 0.95, 13, y + 0.1, 0.96, i % 2 ? "#2f2f33" : "#6a6762");
    }
    boxes.add(side * 22, PODIUM.y - 0.45, gateZ - 14, 14, 0.9, 12, "#cdb79c");
    boxes.add(side * 29, 2.9, gateZ - 2, 0.8, 5.8, 23, CREAM);
    boxes.add(side * 25, 9.8, gateZ - 14, 5, 8.6, 5, "#e2a52a");
    boxes.add(side * 25, 9.8, gateZ - 11.4, 3.4, 6.6, 0.3, "#c98a17");
    // Leaning concrete legs under the sign.
    [[3, 11.5], [16, 9]].forEach(([from, to]) => {
      const a = new THREE.Vector3(side * from, 0, gateZ + 1);
      const b = new THREE.Vector3(side * to, 11.6, gateZ - 1);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2, a.distanceTo(b) + 1, 2.4), cream);
      leg.position.copy(mid);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      leg.castShadow = true;
      leg.receiveShadow = true;
      root.add(leg);
    });
  });
  boxes.add(0, 11.9, gateZ - 6, 56, 0.8, 16, CREAM);
  const sign = (width: number, height: number, y: number, z: number, map: THREE.Texture, edge: string) => {
    boxes.add(0, y, z - 0.75, width, height, 1.4, edge);
    const face2 = add(new THREE.PlaneGeometry(width, height), shines(new THREE.MeshLambertMaterial({ map, emissiveMap: map }), "#ffffff", 0.9), "take");
    face2.position.set(0, y, z);
  };
  sign(58, 5.4, 14.6, gateZ + 2, banner(2048, 190, "#f0561f", "#ffffff", "NARENDRA MODI STADIUM", 128), ORANGE);
  sign(48, 3.4, 19, gateZ + 0.6, banner(2048, 145, "#1d2f78", "#ffffff", "SARDAR VALLABHBHAI PATEL SPORTS ENCLAVE", 84), BLUE);

  // Ticket huts and lamp posts.
  [-40, 40].forEach((x) => {
    boxes.add(x, 1.7, 224, 8, 3.4, 5, WHITE);
    boxes.add(x, 3.6, 224, 10, 0.4, 7, ORANGE);
    boxes.add(x, 1.9, 226.55, 6, 1.4, 0.1, "#33424f");
  });
  const posts = 40;
  const postGlow: number[] = [];
  for (let i = 0; i < posts; i += 1) {
    const t = ((i + 0.5) / posts) * TAU;
    if (angleGap(t, Math.PI) < 0.1) continue;
    const top = v(t, 111, 9);
    rails.add(v(t, 111, 0), top, 0.13);
    const arm = v(t, 108, 9.4);
    rails.add(top, arm, 0.09);
    postGlow.push(arm.x, 9.2, arm.z);
  }
  const street = new THREE.BufferGeometry();
  street.setAttribute("position", new THREE.Float32BufferAttribute(postGlow, 3));
  const streetGlow = new THREE.Points(
    street,
    new THREE.PointsMaterial({ map: spark, color: "#ffc98a", size: 13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  streetGlow.name = "streetGlow";
  streetGlow.visible = false;
  root.add(streetGlow);

  // ------------------------------------------------------------ trees
  const trunks: THREE.Matrix4[] = [];
  const leaves: THREE.Matrix4[] = [];
  const greens: THREE.Color[] = [];
  const wanted = lowPower ? 330 : 620;
  for (let tries = 0; trunks.length < wanted && tries < 9000; tries += 1) {
    const x = (rnd() * 2 - 1) * (west - 6);
    const z = north + 6 + rnd() * (south - north - 12);
    const cx = Math.abs(x) - (west - corner);
    const cz = Math.max(z - (south - corner), north + corner - z);
    if (cx > 0 && cz > 0 && Math.hypot(cx, cz) > corner - 7) continue;
    if (ringOf(x, z).off < 115 || (Math.abs(x) < 54 && z > 180)) continue;
    const size = 0.75 + rnd() * 0.75;
    const at = new THREE.Vector3(x, 0, z);
    const turn = new THREE.Quaternion().setFromAxisAngle(upAxis, rnd() * TAU);
    trunks.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(size, size, size)));
    leaves.push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(size * (0.9 + rnd() * 0.3), size * (0.85 + rnd() * 0.4), size)));
    greens.push(new THREE.Color().setHSL(0.23 + rnd() * 0.09, 0.42 + rnd() * 0.16, 0.17 + rnd() * 0.1));
  }
  addTrees(root, trunks, leaves, greens);

  // ------------------------------------------------------------ people
  const everyday = ["#2f7fe0", "#1f62c4", "#ff8a2b", "#f4f1ea", "#e33d3d", "#f2c230", "#2f9a5c", "#7a4fc4", "#30343c"];
  const people: Person[] = [];
  const pick = () => everyday[Math.floor(rnd() * everyday.length)];
  for (let i = 0; i < (lowPower ? 260 : 700); i += 1) {
    const t = rnd() * TAU;
    const p = ringPoint(t, 66 + rnd() * 24);
    people.push({ ...p, y: PODIUM.y, turn: rnd() * TAU, shirt: pick(), legs: rnd() > 0.5 ? "#2c3442" : "#6c6a66" });
  }
  for (let i = 0; i < (lowPower ? 110 : 280); i += 1) {
    people.push({
      x: (rnd() * 2 - 1) * 45, y: 0.1, z: 232 + rnd() * 27, turn: Math.PI + (rnd() - 0.5) * 1.6, shirt: pick(),
      legs: rnd() > 0.5 ? "#2c3442" : "#6c6a66",
    });
  }
  for (let i = 0; i < 40; i += 1) {
    people.push({ x: (rnd() * 2 - 1) * 13, y: PODIUM.y, z: 184 + rnd() * 26, turn: Math.PI, shirt: pick(), legs: "#2c3442" });
  }
  // A match in play: fielders in blue, batters in yellow, umpires in white.
  const team: [number, number, string][] = [
    [0.5, -24, BLUE], [0, 24, BLUE], [6, 23, BLUE], [22, 12, BLUE], [27, -8, BLUE], [-20, -16, BLUE], [-24, 10, BLUE],
    [61, 20, BLUE], [-58, 30, BLUE], [-44, -50, BLUE], [30, -62, BLUE],
    [0.8, 9, "#f2c230"], [-1.6, -9, "#f2c230"], [1.6, -12.5, "#f4f1ea"], [-22, 9.5, "#f4f1ea"],
  ];
  (players ? team : []).forEach(([x, z, shirt]) => {
    people.push({ x, y: 0, z, turn: Math.atan2(-x, 9 - z), shirt, legs: shirt === "#f4f1ea" ? "#23252b" : shirt, hair: shirt });
    if (shirt !== "#f2c230") return;
    // Batters: pads and a bat.
    const turn = Math.atan2(-x, 9 - z);
    [-0.1, 0.1].forEach((dx) => boxes.add(x + dx, 0.34, z + (z > 0 ? -0.1 : 0.1), 0.17, 0.6, 0.09, WHITE));
    boxes.add(x - 0.32, 0.36, z, 0.11, 0.6, 0.05, "#dcb878", turn, 0.2);
    boxes.add(x - 0.32, 0.76, z + 0.02, 0.035, 0.3, 0.035, "#30343c", turn, 0.2);
  });
  addPeople(root, people);

  const boxMesh = boxes.mesh(new THREE.MeshLambertMaterial());
  boxMesh.castShadow = true;
  boxMesh.receiveShadow = true;
  const railMesh = rails.mesh(lambert("#e6e0d3"), 4);
  root.add(boxMesh, railMesh);

  return {
    root, roof, screens, crowd, lamps, glow, nightGlow, ribbon,
    views: {
      overview: { from: [190, 245, 545], at: [0, -32, 26] },
      entrance: { from: [34, 21, 322], at: [4, 21, 200] },
      pitch: { from: [34, 7, 66], at: [0, 9, -10] },
      pavilion: { from: [-10, 17, 30], at: [0, 15, -96] },
      seat: { from: [-112, 40, 46], at: [0, 0, -4] },
    },
    walk: walkPlan({
      ringOf,
      edge: (t) => Math.hypot(Math.sin(t) * FENCE_X, Math.cos(t) * FENCE_Z),
      tunnel: { t: 0, half: TUNNEL.half, length: TUNNEL.far - TUNNEL.near },
      gates: STAND_GATES,
      gateHalf: GATE_HALF,
      height: (_, off) => standHeight(off),
      top: () => STAND_TOP,
      closedFrom: (t) => (angleGap(t, 0) < 0.36 ? 13.4 : Infinity),
      starts: {
        tunnel: { x: 0, z: -(FENCE_Z + 36), yaw: Math.PI, pitch: 0 },
        middle: { x: 3, z: 14, yaw: 0.12, pitch: 0.12 },
        stands: { ...ringPoint(1.4, 26), yaw: 1.4, pitch: -0.2 },
      },
    }),
    labels: [
      ["Players' pavilion", 0, -112],
      ["Pitch", 0, 0],
      ["Main entrance", 0, 214],
      ["Straight boundary: about 80 m", 0, -45],
      ["Square boundary: about 75 m", 0, 45],
    ],
    reach: { x: 232, z: 272, middle: 22 },
    sun: Math.atan2(-230, -210),
    beam: 1,
    beamAt: (t) => ringPoint(t, 18),
    mapReach: 150,
    drawMap: (ctx, c, m) => {
      const ring = (off: number, color: string) => {
        ctx.beginPath();
        ctx.ellipse(c, c, (FENCE_X + off) * m, (FENCE_Z + off) * m, 0, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      };
      ring(60, WHITE);
      ring(55, BLUE);
      ring(33, WHITE);
      ring(31, ORANGE);
      ring(3, WHITE);
      ring(0, "#4f9a3c");
      ctx.fillStyle = "#3b3b3e";
      ctx.fillRect(c - 4 * m, c - TUNNEL.far * m, 8 * m, 44 * m);
      ctx.fillStyle = "#e6cf9d";
      ctx.fillRect(c - 3 * m, c - 11 * m, 6 * m, 22 * m);
    },
  };
};
