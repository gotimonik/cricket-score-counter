// Pieces that every stadium model uses: grass, pitch, boards, screens, people,
// seats and trees. The buildings are in stadiumModel.ts (Ahmedabad) and
// groundModel.ts (every other ground).
import * as THREE from "three";
import { TAU, boxAt, canvasTexture, instanced, joined, seeded } from "./stadiumKit";
import type { WalkPlan } from "./stadiumWalk";

type Spot3 = { from: [number, number, number]; at: [number, number, number] };

/** Where to look from, in the scene's own metres. */
export interface StadiumViews {
  overview: Spot3;
  entrance: Spot3;
  pitch: Spot3;
  pavilion: Spot3;
  seat: Spot3;
}

export interface StadiumParts {
  root: THREE.Group;
  roof: THREE.Group;
  screens: THREE.Group;
  crowd: THREE.Group;
  /** Lamps on the roof edge: colours change when they switch on. */
  lamps: THREE.InstancedMesh;
  glow: THREE.Points;
  /** Things that shine at night only, with their full strength. */
  nightGlow: { material: THREE.MeshLambertMaterial; strength: number }[];
  ribbon: THREE.Texture;
  views: StadiumViews;
  walk: WalkPlan;
  /** Names shown in the plan: words, x, z. */
  labels: [string, number, number][];
  /** How far the model reaches from its middle, and where that middle is (z). */
  reach: { x: number; z: number; middle: number };
  /** The sun's direction over the ground, as an angle. */
  sun: number;
  /** Strength of the floodlight on the field: 1 = a lit stadium. */
  beam: number;
  /** Where the floodlight beams start. */
  beamAt: (t: number) => { x: number; z: number };
  /** The small map for walking, in a canvas this many metres to its edge. */
  mapReach: number;
  drawMap: (ctx: CanvasRenderingContext2D, middle: number, metre: number) => void;
}

export const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...extra });

export const drawGrass = (size: number, reach: number) =>
  canvasTexture(size, size, (ctx) => {
    const m = size / (reach * 2); // pixels in a metre
    const c = size / 2;
    ctx.fillStyle = "#4c8a3a";
    ctx.fillRect(0, 0, size, size);
    const stripe = 7.5 * m;
    for (let i = -12; i < 12; i += 1) {
      if (i % 2) continue;
      ctx.fillStyle = "rgba(196,232,120,0.2)";
      ctx.fillRect(c + i * stripe, 0, stripe, size);
      ctx.fillStyle = "rgba(12,60,20,0.1)";
      ctx.fillRect(0, c + i * stripe, size, stripe);
    }
    const rnd = seeded(5);
    for (let i = 0; i < size * 14; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,200,0.05)" : "rgba(0,30,0,0.07)";
      ctx.fillRect(rnd() * size, rnd() * size, 2, 2);
    }
    // The square: eleven strips side by side, the middle one in use.
    ctx.fillStyle = "#79a352";
    ctx.fillRect(c - 18.5 * m, c - 14 * m, 37 * m, 28 * m);
    for (let i = -5; i <= 5; i += 1) {
      if (!i) continue;
      ctx.fillStyle = i % 2 ? "rgba(190,176,112,0.55)" : "rgba(160,172,100,0.5)";
      ctx.fillRect(c + (i * 3.3 - 1.5) * m, c - 11.5 * m, 3 * m, 23 * m);
    }
    // 30-yard circle.
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(1.5, 0.3 * m);
    ctx.setLineDash([1.5 * m, 1.8 * m]);
    ctx.beginPath();
    ctx.arc(c, c - 10.06 * m, 27.43 * m, Math.PI, 0);
    ctx.lineTo(c + 27.43 * m, c + 10.06 * m);
    ctx.arc(c, c + 10.06 * m, 27.43 * m, 0, Math.PI);
    ctx.closePath();
    ctx.stroke();
  });

export const drawPitch = () =>
  canvasTexture(256, 1536, (ctx) => {
    const m = 256 / 4; // 4 m wide, 24 m long
    ctx.fillStyle = "#d8bf8e";
    ctx.fillRect(0, 0, 256, 1536);
    const rnd = seeded(9);
    for (let i = 0; i < 5000; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? "rgba(255,240,205,0.16)" : "rgba(110,80,40,0.12)";
      ctx.fillRect(rnd() * 256, rnd() * 1536, 3, 6);
    }
    ctx.fillStyle = "rgba(150,112,62,0.22)";
    ctx.fillRect(80, 200, 96, 1136);
    ctx.fillStyle = "#ffffff";
    [-1, 1].forEach((end) => {
      const stumps = 768 + end * 10.06 * m;
      const popping = stumps - end * 1.22 * m;
      ctx.fillRect(128 - 1.32 * m, stumps - 3, 2.64 * m, 6);
      ctx.fillRect(8, popping - 3, 240, 6);
      [-1.32, 1.32].forEach((x) =>
        ctx.fillRect(128 + x * m - 3, Math.min(popping, popping + end * 2.44 * m), 6, 2.44 * m),
      );
    });
  });

export const banner = (width: number, height: number, back: string, front: string, words: string, size: number) =>
  canvasTexture(width, height, (ctx) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = front;
    ctx.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(words, width / 2, height / 2 + size * 0.04, width * 0.94);
  });

export const drawRibbon = (city: string) =>
  canvasTexture(2048, 64, (ctx) => {
    ctx.fillStyle = "#0A1F1A";
    ctx.fillRect(0, 0, 2048, 64);
    ctx.font = "800 40px Arial, sans-serif";
    ctx.textBaseline = "middle";
    const words = ["CRICKET SCORE COUNTER", "FOUR!", "SIX!", "LIVE SCORES", city.toUpperCase(), "HOWZAT!"];
    let x = 30;
    words.forEach((word, i) => {
      ctx.fillStyle = i % 2 ? "#ffffff" : "#F1D68A";
      ctx.fillText(word, x, 34);
      x += ctx.measureText(word).width + 75;
    });
  });

export const drawBoards = () =>
  canvasTexture(2048, 64, (ctx) => {
    const blocks: [string, string, string][] = [
      ["#0F2E25", "#F1D68A", "CRICKET SCORE COUNTER"],
      ["#f4f1ea", "#0F2E25", "SCORE BALL BY BALL"],
      ["#B5382B", "#ffffff", "LIVE SCORES"],
      ["#D9B45A", "#0A1F1A", "TOURNAMENTS"],
    ];
    ctx.font = "800 38px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    blocks.forEach(([back, front, words], i) => {
      ctx.fillStyle = back;
      ctx.fillRect(i * 512, 0, 512, 64);
      ctx.fillStyle = front;
      ctx.fillText(words, i * 512 + 256, 34, 480);
    });
  });

export const drawScreen = () =>
  canvasTexture(1024, 448, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 1024, 448);
    g.addColorStop(0, "#1a4638");
    g.addColorStop(1, "#0A1F1A");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 448);
    ctx.fillStyle = "#D9B45A";
    ctx.fillRect(0, 0, 1024, 12);
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#F1D68A";
    ctx.font = "800 46px Arial, sans-serif";
    ctx.fillText("CRICKET SCORE COUNTER", 50, 72);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 72px Arial, sans-serif";
    ctx.fillText("HOME", 50, 190);
    ctx.font = "900 150px Arial, sans-serif";
    ctx.fillText("186/4", 330, 196);
    ctx.font = "700 54px Arial, sans-serif";
    ctx.fillText("18.2 ov", 780, 206);
    ["1", "4", "0", "6", "2", "4"].forEach((ball, i) => {
      const big = ball === "4" || ball === "6";
      ctx.beginPath();
      ctx.arc(95 + i * 110, 355, 42, 0, TAU);
      ctx.fillStyle = big ? "#D9B45A" : "#2f7a62";
      ctx.fill();
      ctx.fillStyle = big ? "#0A1F1A" : "#ffffff";
      ctx.font = "800 48px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ball, 95 + i * 110, 358);
      ctx.textAlign = "left";
    });
  });

export interface Person {
  x: number;
  y: number;
  z: number;
  turn: number;
  shirt: string;
  legs: string;
  /** Hair, cap or helmet. */
  hair?: string;
}

/** Small standing people: each part is its own batch so the colours can differ. */
export const addPeople = (root: THREE.Group, people: Person[]) => {
  const limb = (r: number, length: number, x: number, y: number, z: number, lean = 0) =>
    new THREE.CapsuleGeometry(r, length, 2, 6).rotateZ(lean).translate(x, y, z);
  const shirt = joined([
    { geometry: new THREE.CylinderGeometry(0.22, 0.17, 0.6, 8).scale(1, 1, 0.62).translate(0, 1.14, 0) },
    { geometry: limb(0.062, 0.46, 0.27, 1.12, 0.03, 0.13) },
    { geometry: limb(0.062, 0.46, -0.27, 1.12, 0.03, -0.13) },
  ]);
  const legs = joined([
    { geometry: limb(0.085, 0.72, 0.1, 0.45, 0, 0.05) },
    { geometry: limb(0.085, 0.72, -0.1, 0.45, 0, -0.05) },
  ]);
  const head = new THREE.SphereGeometry(0.115, 8, 6).scale(0.92, 1.12, 1).translate(0, 1.6, 0);
  const hair = new THREE.SphereGeometry(0.13, 8, 4, 0, TAU, 0, Math.PI * 0.52).translate(0, 1.63, -0.012);
  const skins = ["#8d5a3a", "#a56b46", "#c08660", "#6f452c"];
  const matrices = people.map((p) => new THREE.Matrix4().makeRotationY(p.turn).setPosition(p.x, p.y, p.z));
  const batch = (shape: THREE.BufferGeometry, pick: (person: Person, i: number) => string) => {
    const mesh = instanced(shape, new THREE.MeshLambertMaterial(), matrices, people.map((p, i) => new THREE.Color(pick(p, i))));
    mesh.castShadow = true;
    root.add(mesh);
  };
  batch(shirt, (p) => p.shirt);
  batch(legs, (p) => p.legs);
  batch(head, (_, i) => skins[i % 4]);
  batch(hair, (p) => p.hair ?? "#1d1714");
};

/** One seat: base and back. */
export const seatShape = () =>
  joined([
    { geometry: boxAt(0.46, 0.06, 0.4, 0, 0.42, -0.02) },
    { geometry: boxAt(0.46, 0.46, 0.06, 0, 0.66, 0.2) },
  ]);

export interface Place {
  x: number;
  y: number;
  z: number;
  turn: number;
}

/** People in the seats, hidden until asked for. `wide`: seats in one place. */
export const addCrowd = (crowd: THREE.Group, places: Place[], wide: number, lowPower: boolean, rnd: () => number) => {
  const fans: THREE.Matrix4[] = [];
  const shirts: THREE.Color[] = [];
  const skins: THREE.Color[] = [];
  const shirtNames = ["#2f7fe0", "#2f7fe0", "#1f62c4", "#4a9af0", "#f4f1ea", "#ff8a2b", "#e33d3d", "#f2c230", "#2f9a5c", "#30343c"].map((c) => new THREE.Color(c));
  const skinNames = ["#8d5a3a", "#a56b46", "#c08660", "#6f452c", "#241a16"].map((c) => new THREE.Color(c));
  places.forEach((p) => {
    for (let k = 0; k < wide; k += 1) {
      if (rnd() > (lowPower ? 0.45 : 0.82)) continue;
      const lift = rnd() < 0.12 ? 0.35 : 0;
      const matrix = new THREE.Matrix4().makeRotationY(p.turn);
      const shift = (k - (wide - 1) / 2) * 0.62;
      matrix.setPosition(p.x + Math.cos(p.turn) * shift, p.y + 0.45 + lift, p.z - Math.sin(p.turn) * shift);
      fans.push(matrix);
      shirts.push(shirtNames[Math.floor(rnd() * shirtNames.length)]);
      skins.push(skinNames[Math.floor(rnd() * skinNames.length)]);
    }
  });
  const body = boxAt(0.46, 0.6, 0.3, 0, 0.3, 0);
  const face = new THREE.SphereGeometry(0.16, 6, 4).translate(0, 0.77, 0);
  crowd.add(
    instanced(body, new THREE.MeshLambertMaterial(), fans, shirts),
    instanced(face, new THREE.MeshLambertMaterial(), fans, skins),
  );
  crowd.visible = false;
};

export const drawSpark = () =>
  canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, "rgba(255,248,230,0.65)");
    g.addColorStop(0.4, "rgba(255,238,205,0.14)");
    g.addColorStop(1, "rgba(255,235,200,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });

export const addTrees = (
  root: THREE.Group,
  trunks: THREE.Matrix4[],
  leaves: THREE.Matrix4[],
  greens: THREE.Color[],
) => {
  const blob = (r: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);
  const treeTop = joined([
    { geometry: blob(3.3, 0, 6.4, 0) },
    { geometry: blob(2.4, 2.3, 5.2, 0.6) },
    { geometry: blob(2.3, -1.9, 5.3, 1.3) },
    { geometry: blob(2.1, 0.2, 5, -2.2) },
  ]);
  const topMesh = instanced(treeTop, new THREE.MeshLambertMaterial({ flatShading: true }), leaves, greens);
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  const trunkMesh = instanced(new THREE.CylinderGeometry(0.28, 0.42, 4.4, 6).translate(0, 2.2, 0), lambert("#6b4a32"), trunks);
  root.add(topMesh, trunkMesh);
};
