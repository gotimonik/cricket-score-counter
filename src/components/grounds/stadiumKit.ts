// Small building blocks for the 3D stadium (StadiumScene.ts): the plan of the
// bowl, rings that follow it, and batches of boxes and struts drawn in one go.
import * as THREE from "three";

/** Inside of the boundary boards, metres from the centre of the pitch. */
export const FENCE_X = 80;
export const FENCE_Z = 85;
/** The rope is this far inside the boards. */
export const ROPE_GAP = 5;

export const TAU = Math.PI * 2;

/** A point on the ring `off` metres outside the boards. t = 0 is the pavilion end (-z), PI the main gate (+z). */
export const ringPoint = (t: number, off: number) => ({
  x: Math.sin(t) * (FENCE_X + off),
  z: -Math.cos(t) * (FENCE_Z + off),
});

/** The other way round: which ring a point is on. */
export const ringOf = (x: number, z: number) => {
  let off = Math.hypot(x, z) - FENCE_X;
  let t = 0;
  for (let i = 0; i < 5; i += 1) {
    const a = Math.max(FENCE_X + off, 1);
    const b = Math.max(FENCE_Z + off, 1);
    t = Math.atan2(x / a, -z / b);
    const p = ringPoint(t, off);
    off += Math.hypot(x, z) - Math.hypot(p.x, p.z);
  }
  return { t: (t + TAU) % TAU, off };
};

export const angleGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % TAU;
  return d > Math.PI ? TAU - d : d;
};

/** Turns something built facing +z so that +z points away from the centre. */
export const outward = (t: number) => Math.PI - t;

export const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

/**
 * Sweeps an outline of [distance outside the boards, height] points round the
 * bowl from angle a0 to a1. Every step of the outline keeps a hard edge.
 */
export const sweep = (
  outline: [number, number][],
  a0 = 0,
  a1 = TAU,
  segments = 192,
  point: (t: number, off: number) => { x: number; z: number } = ringPoint,
): THREE.BufferGeometry => {
  const count = Math.max(1, Math.round((segments * (a1 - a0)) / TAU));
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let s = 0; s < outline.length - 1; s += 1) {
    const base = position.length / 3;
    for (let i = 0; i <= count; i += 1) {
      const t = a0 + ((a1 - a0) * i) / count;
      for (let k = 0; k < 2; k += 1) {
        const [off, y] = outline[s + k];
        const p = point(t, off);
        position.push(p.x, y, p.z);
        uv.push(i / count, k);
      }
      if (i < count) {
        const v = base + i * 2;
        index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** A solid ring: `inner`..`outer` wide, `y0`..`y1` high. */
export const slab = (inner: number, outer: number, y0: number, y1: number): [number, number][] => [
  [inner, y0],
  [inner, y1],
  [outer, y1],
  [outer, y0],
  [inner, y0],
];

/** Many boxes in one draw call. */
export class Boxes {
  private matrices: THREE.Matrix4[] = [];
  private colors: THREE.Color[] = [];

  add(
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    color: string, turn = 0, tilt = 0,
  ) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, 0, "YXZ"));
    this.matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    this.colors.push(new THREE.Color(color));
  }

  mesh(material: THREE.Material) {
    return instanced(new THREE.BoxGeometry(1, 1, 1), material, this.matrices, this.colors);
  }
}

/** Many round bars in one draw call: columns, trusses, rails. */
export class Struts {
  private matrices: THREE.Matrix4[] = [];
  private static up = new THREE.Vector3(0, 1, 0);

  add(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    const way = b.clone().sub(a);
    const length = way.length();
    const q = new THREE.Quaternion().setFromUnitVectors(Struts.up, way.divideScalar(length));
    this.matrices.push(
      new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(radius, length, radius)),
    );
  }

  mesh(material: THREE.Material, sides = 6) {
    return instanced(new THREE.CylinderGeometry(1, 1, 1, sides, 1, true), material, this.matrices);
  }
}

export const instanced = (
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: THREE.Matrix4[],
  colors?: THREE.Color[],
) => {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  colors?.forEach((c, i) => mesh.setColorAt(i, c));
  mesh.computeBoundingSphere();
  return mesh;
};

export const canvasTexture = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** Glues simple shapes into one, each with its own colour. */
export const joined = (parts: { geometry: THREE.BufferGeometry; color?: string }[]) => {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  parts.forEach((part) => {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    const c = new THREE.Color(part.color ?? "#ffffff");
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i += 1) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      color.push(c.r, c.g, c.b);
    }
    if (g !== part.geometry) g.dispose();
    part.geometry.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return out;
};

export const boxAt = (sx: number, sy: number, sz: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);

/**
 * The plan of a ground of any shape: `edge` is the distance from the middle to
 * the boards in the direction t (0 = -z, a quarter turn = +x).
 */
export class Oval {
  constructor(readonly edge: (t: number) => number) {}

  point = (t: number, off: number) => {
    const r = this.edge(t) + off;
    return { x: Math.sin(t) * r, z: -Math.cos(t) * r };
  };

  at(t: number, off: number, y: number) {
    const p = this.point(t, off);
    return new THREE.Vector3(p.x, y, p.z);
  }

  ringOf = (x: number, z: number) => {
    const t = (Math.atan2(x, -z) + TAU) % TAU;
    return { t, off: Math.hypot(x, z) - this.edge(t) };
  };

  /** Turns something built facing +z so that +z points straight out of the boards here. */
  turn(t: number) {
    const a = this.point(t - 0.01, 0);
    const b = this.point(t + 0.01, 0);
    return Math.atan2(b.z - a.z, a.x - b.x);
  }

  sweep(outline: [number, number][], a0 = 0, a1 = TAU, segments = 180) {
    return sweep(outline, a0, a1, segments, this.point);
  }
}
