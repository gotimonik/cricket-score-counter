// Imperative three.js scene for the Cricket Grounds 3D explorer.
// Kept outside React so the WebGL objects live for the life of the viewer
// and only the ground / field / camera change when the user picks something.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  CSS2DObject,
  CSS2DRenderer,
} from "three/examples/jsm/renderers/CSS2DRenderer.js";
import {
  CIRCLE_RADIUS,
  CricketGround,
  FieldPreset,
  FieldZone,
  GroundFeature,
  Handedness,
  PITCH_HALF,
  POPPING_CREASE_GAP,
  boundaryRadius,
  isInsideCircle,
  positionById,
  resolveFieldPosition,
} from "../../content/grounds";
import type { StadiumBuilder } from "./stadiumLoader";
import type { StadiumParts } from "./stadiumParts";
import { DAY, makeSky, placeSun } from "./stadiumSky";
import type { P3, RuleLesson, RuleOverlay } from "../../content/rules3d";

export type CameraView = "broadcast" | "top" | "batter" | "side" | "bowler";

export const ZONE_COLORS: Record<FieldZone, string> = {
  keeper: "#f1d68a",
  close: "#ff7a59",
  ring: "#4fc3f7",
  deep: "#b388ff",
};

const SEGMENTS = 160;
const FENCE_GAP = 5; // rope to advertising boards
const SLOPE_EXAGGERATION = 4;

interface FielderFigure {
  group: THREE.Group;
  ring: THREE.Mesh;
  label: CSS2DObject;
  labelEl: HTMLDivElement;
  positionId: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
}

interface SceneOptions {
  onSelectFielder?: (positionId: string | null) => void;
  lowPower?: boolean;
  /**
   * Builds the ground of the stadium tour, to stand the fielders on. Without
   * it the scene draws its own simple ground (Rules in 3D).
   */
  stadium?: StadiumBuilder;
}

const disposeObject = (root: THREE.Object3D) => {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    const materials = Array.isArray(material) ? material : material ? [material] : [];
    materials.forEach((m) => {
      const textured = m as THREE.MeshStandardMaterial;
      if (textured.map) textured.map.dispose();
      m.dispose();
    });
    if (obj instanceof CSS2DObject) obj.element.remove();
  });
};

const seeded = (seed: number) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const hashString = (text: string) =>
  Array.from(text).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7);

const makeCanvasTexture = (
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const featureDir = (angleDeg: number) => {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: Math.sin(rad), z: -Math.cos(rad) };
};

const angleOf = (x: number, z: number) => {
  const deg = (Math.atan2(x, -z) * 180) / Math.PI;
  return (deg + 360) % 360;
};

const angularDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/**
 * Vertical field of view for a viewer of this width/height.
 *
 * Every camera position (the views and each Rules-in-3D lesson) was framed
 * on a wide, landscape viewer. three.js keeps the *vertical* angle fixed, so
 * on a tall phone screen the sides were cut off: the pitch filled the screen
 * and the creases, stumps and fielders fell outside it. Below the reference
 * shape we widen the vertical angle instead, so the side-to-side view stays
 * the same as on desktop (just with more sky and grass above and below).
 */
const BASE_FOV = 45;
const REFERENCE_ASPECT = 1.6;
const MAX_FOV = 80;
function fovForAspect(aspect: number): number {
  if (!aspect || aspect >= REFERENCE_ASPECT) return BASE_FOV;
  const halfH = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * REFERENCE_ASPECT;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / aspect));
  return Math.min(MAX_FOV, fov);
}

export class GroundScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private groundRoot = new THREE.Group();
  private fieldRoot = new THREE.Group();
  private fielders: FielderFigure[] = [];
  private ground: CricketGround | null = null;
  private handedness: Handedness = "right";
  private selectedId: string | null = null;
  private showLabels = true;
  private frame = 0;
  private running = false;
  private moveStart = 0;
  private cameraTween: {
    start: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null = null;
  private resizeObserver: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = { x: 0, y: 0 };
  private options: SceneOptions;
  private slopeK = 0;
  private stadium: StadiumParts | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private inView = true;
  private viewWatcher: IntersectionObserver | null = null;
  private ratio: number;
  private slow = { frames: 0, time: 0, last: 0 };
  private clock = new THREE.Clock();

  constructor(container: HTMLElement, options: SceneOptions = {}) {
    this.container = container;
    this.options = options;
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 400;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !options.lowPower || !!options.stadium,
      powerPreference: "high-performance",
    });
    this.ratio = Math.min(window.devicePixelRatio || 1, options.lowPower ? 1.5 : 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !options.lowPower;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (options.stadium) {
      this.renderer.toneMapping = THREE.NeutralToneMapping;
      this.renderer.toneMappingExposure = 1;
      // The stadium stands still: shadows are drawn again only while fielders run.
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.autoUpdate = false;
    }
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(width, height);
    const labelEl = this.labelRenderer.domElement;
    labelEl.style.position = "absolute";
    labelEl.style.inset = "0";
    labelEl.style.pointerEvents = "none";
    labelEl.style.overflow = "hidden";
    container.appendChild(labelEl);

    this.camera = new THREE.PerspectiveCamera(fovForAspect(width / height), width / height, 0.5, 4000);
    this.camera.position.set(0, 70, -150);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 420;
    this.controls.target.set(0, 0, 0);
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.45;
    this.controls.addEventListener("start", () => {
      this.controls.autoRotate = false;
      if (this.currentView === "batter" && this.camera.position.y > 6) {
        this.currentView = "broadcast";
        this.applyStrikerVisibility();
      }
      this.cameraTween = null;
    });

    if (options.stadium) this.buildStadiumSky();
    else this.buildEnvironment();
    this.scene.add(this.groundRoot);
    this.scene.add(this.fieldRoot);

    this.renderer.domElement.addEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    document.addEventListener("visibilitychange", this.handleVisibility);
    if (typeof IntersectionObserver !== "undefined") {
      this.viewWatcher = new IntersectionObserver((entries) => {
        this.inView = entries[entries.length - 1].isIntersecting;
        this.handleVisibility();
      });
      this.viewWatcher.observe(container);
    }
    this.start();
  }

  // ------------------------------------------------------------------ public

  setGround(ground: CricketGround) {
    this.ground = ground;
    disposeObject(this.groundRoot);
    this.groundRoot.clear();
    const drop = ground.scene.slopeDrop || 0;
    const width = ground.boundary.square[0] + ground.boundary.square[1] + FENCE_GAP * 2;
    this.slopeK = drop ? (drop * SLOPE_EXAGGERATION) / width : 0;
    if (this.options.stadium) this.placeStadium(ground, this.options.stadium);
    else this.buildGround(ground);
    // Reposition the current field to the new boundary shape.
    this.fielders.forEach((f) => {
      f.from.copy(f.group.position);
    });
  }

  setField(preset: FieldPreset, handedness: Handedness) {
    if (!this.ground) return;
    this.handedness = handedness;
    const ground = this.ground;
    const wanted = preset.fielders
      .map((entry) => {
        const position = positionById(entry.id);
        if (!position) return null;
        const p = resolveFieldPosition(ground, position, handedness, entry.distance);
        return { position, p };
      })
      .filter(Boolean) as {
      position: NonNullable<ReturnType<typeof positionById>>;
      p: { x: number; z: number };
    }[];

    // Reuse figures so players run to their new spots.
    while (this.fielders.length > wanted.length) {
      const f = this.fielders.pop();
      if (f) {
        this.fieldRoot.remove(f.group);
        disposeObject(f.group);
      }
    }
    while (this.fielders.length < wanted.length) {
      this.fielders.push(this.createFielder());
    }

    const reused = new Map<string, FielderFigure>();
    this.fielders.forEach((f) => reused.set(f.positionId, f));
    const assigned = new Set<FielderFigure>();
    const order: FielderFigure[] = [];
    wanted.forEach(({ position }) => {
      const same = reused.get(position.id);
      if (same && !assigned.has(same)) {
        assigned.add(same);
        order.push(same);
      } else order.push(undefined as unknown as FielderFigure);
    });
    const free = this.fielders.filter((f) => !assigned.has(f));
    for (let i = 0; i < order.length; i += 1) {
      if (!order[i]) order[i] = free.shift() as FielderFigure;
    }

    const compact = wanted.length > 14;
    order.forEach((figure, index) => {
      const { position, p } = wanted[index];
      figure.positionId = position.id;
      figure.from.copy(figure.group.position);
      figure.to.set(p.x, this.heightAt(p.x, p.z), p.z);
      if (figure.from.lengthSq() === 0) figure.from.copy(figure.to);
      const zoneColor = ZONE_COLORS[position.zone];
      (figure.ring.material as THREE.MeshBasicMaterial).color.set(zoneColor);
      const outside = !isInsideCircle(p.x, p.z);
      figure.labelEl.textContent = position.name;
      figure.labelEl.dataset.zone = position.zone;
      figure.labelEl.style.borderColor = zoneColor;
      figure.labelEl.style.fontSize = compact ? "10px" : "11px";
      figure.labelEl.title = outside ? "Outside the 30-yard circle" : "Inside the 30-yard circle";
      figure.group.userData.positionId = position.id;
      // Keeper wears different kit.
      const shirt = figure.group.getObjectByName("shirt") as THREE.Mesh | undefined;
      if (shirt) {
        (shirt.material as THREE.MeshStandardMaterial).color.set(
          position.id === "wk" ? "#f1d68a" : "#f4f6f8",
        );
      }
    });

    this.placeMatchFigures();
    this.moveStart = performance.now();
    this.applySelection();
    this.applyLabelVisibility();
  }

  setSelected(positionId: string | null) {
    this.selectedId = positionId;
    this.applySelection();
  }

  setLabelsVisible(visible: boolean) {
    this.showLabels = visible;
    this.applyLabelVisibility();
  }

  setView(view: CameraView, instant = false) {
    this.controls.autoRotate = false;
    this.currentView = view;
    this.applyStrikerVisibility();
    const ground = this.ground;
    const far = ground ? Math.max(...ground.boundary.straight, ...ground.boundary.square) : 80;
    let pos: THREE.Vector3;
    let target: THREE.Vector3;
    switch (view) {
      case "top":
        pos = new THREE.Vector3(0, far * 2.75, 0.01);
        target = new THREE.Vector3(0, 0, 0);
        break;
      case "batter":
        pos = new THREE.Vector3(0, 1.9, PITCH_HALF - POPPING_CREASE_GAP + 0.2);
        target = new THREE.Vector3(0, 1.2, -20);
        break;
      case "bowler":
        pos = new THREE.Vector3(-0.8, 2.2, -PITCH_HALF - 6);
        target = new THREE.Vector3(0, 0.6, PITCH_HALF + 2);
        break;
      case "side":
        // Just inside the fence, high up, so the stands never block the view.
        pos = new THREE.Vector3((ground ? ground.boundary.square[0] : far) + 2, far * 0.38, 0);
        target = new THREE.Vector3(0, 0, 0);
        break;
      case "broadcast":
      default:
        pos = new THREE.Vector3(0, far * 0.42, -((ground ? ground.boundary.straight[0] : far) + 2));
        target = new THREE.Vector3(0, 0, 6);
        break;
    }
    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.cameraTween = null;
      this.controls.update();
      return;
    }
    this.cameraTween = {
      start: performance.now(),
      fromPos: this.camera.position.clone(),
      toPos: pos,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
    };
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
  }

  /** Render one frame and return it as a data URL (used for share/download). */
  snapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.9);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.viewWatcher?.disconnect();
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.renderer.domElement.removeEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.handlePointerUp);
    this.controls.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelRenderer.domElement.remove();
  }

  // ----------------------------------------------------------------- loop

  private start() {
    if (this.running) return;
    this.running = true;
    this.clock.getDelta();
    this.slow = { frames: 0, time: 0, last: 0 };
    const tick = () => {
      if (!this.running) return;
      this.frame = requestAnimationFrame(tick);
      this.update();
      if (this.stadium) this.keepUp();
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private handleVisibility = () => {
    if (document.hidden || !this.inView) this.stop();
    else this.start();
  };

  private update() {
    const now = performance.now();
    const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

    if (this.cameraTween) {
      const t = ease((now - this.cameraTween.start) / 900);
      this.camera.position.lerpVectors(this.cameraTween.fromPos, this.cameraTween.toPos, t);
      this.controls.target.lerpVectors(this.cameraTween.fromTarget, this.cameraTween.toTarget, t);
      if (t >= 1) this.cameraTween = null;
    }

    const moveT = ease((now - this.moveStart) / 900);
    if (this.stadium) {
      this.stadium.ribbon.offset.x = (now / 24000) % 1;
      const running = now - this.moveStart < 1100;
      // Phones: once, when everyone has arrived.
      if (running && (!this.options.lowPower || moveT >= 1)) this.renderer.shadowMap.needsUpdate = true;
    }
    const bob = Math.sin(now / 260);
    this.fielders.forEach((f, i) => {
      f.group.position.lerpVectors(f.from, f.to, moveT);
      if (moveT < 1) {
        const dx = f.to.x - f.from.x;
        const dz = f.to.z - f.from.z;
        if (dx * dx + dz * dz > 1) f.group.rotation.y = Math.atan2(dx, dz);
        f.group.position.y += Math.abs(bob) * 0.08;
      } else {
        // Face the striker when settled.
        const dx = 0 - f.group.position.x;
        const dz = PITCH_HALF - f.group.position.z;
        f.group.rotation.y = Math.atan2(dx, dz);
      }
      if (f.positionId === this.selectedId) {
        const pulse = 1 + 0.18 * Math.sin(now / 180 + i);
        f.ring.scale.setScalar(pulse * 1.5);
      } else {
        f.ring.scale.setScalar(1);
      }
    });

    if (this.lessonBalls.length || this.lessonPulse.length) this.updateLesson(now);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  /** A device that draws too slowly gets fewer pixels. */
  private keepUp() {
    const now = performance.now();
    const past = now - this.slow.last;
    this.slow.last = now;
    if (past > 400) return;
    this.slow.frames += 1;
    this.slow.time += past;
    if (this.slow.frames < 45) return;
    const average = this.slow.time / this.slow.frames;
    this.slow = { frames: 0, time: 0, last: now };
    if (average > 34 && this.ratio > 0.8) {
      this.ratio = Math.max(0.8, this.ratio * 0.78);
      this.renderer.setPixelRatio(this.ratio);
      this.renderer.render(this.scene, this.camera); // a new size wipes the picture
    }
  }

  private resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.fov = fovForAspect(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.labelRenderer.setSize(width, height);
  }

  // ----------------------------------------------------------- selection

  private handlePointerDown = (event: PointerEvent) => {
    this.pointerDown = { x: event.clientX, y: event.clientY };
  };

  private handlePointerUp = (event: PointerEvent) => {
    const moved = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
    if (moved > 6) return; // a drag, not a tap
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.fielders.map((f) => f.group),
      true,
    );
    let id: string | null = null;
    if (hits.length) {
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData.positionId) obj = obj.parent;
      id = obj ? (obj.userData.positionId as string) : null;
    } else {
      // Generous tap target: nearest fielder on screen within 28px.
      let best = 28;
      this.fielders.forEach((f) => {
        const v = f.group.position.clone();
        v.y += 1;
        v.project(this.camera);
        const sx = ((v.x + 1) / 2) * rect.width;
        const sy = ((1 - v.y) / 2) * rect.height;
        const d = Math.hypot(sx - (event.clientX - rect.left), sy - (event.clientY - rect.top));
        if (v.z < 1 && d < best) {
          best = d;
          id = f.positionId;
        }
      });
    }
    this.selectedId = id;
    this.applySelection();
    this.options.onSelectFielder?.(id);
  };

  private applySelection() {
    this.fielders.forEach((f) => {
      const active = f.positionId === this.selectedId;
      f.labelEl.style.background = active ? "#D9B45A" : "rgba(10,31,26,0.82)";
      f.labelEl.style.color = active ? "#0A1F1A" : "#ffffff";
      f.labelEl.style.zIndex = active ? "2" : "1";
      f.label.visible = this.showLabels || active;
    });
  }

  private applyLabelVisibility() {
    this.fielders.forEach((f) => {
      f.label.visible = this.showLabels || f.positionId === this.selectedId;
    });
  }

  // ------------------------------------------------------------- builders

  private heightAt(x: number, _z: number) {
    return this.slopeK * x;
  }

  private buildStadiumSky() {
    this.scene.add(makeSky().dome);
    this.scene.add(new THREE.HemisphereLight(DAY.air, DAY.ground, DAY.airStrength));
    this.sun = new THREE.DirectionalLight(DAY.sun, DAY.sunStrength);
    this.scene.add(this.sun);
  }

  /** The ground of the stadium tour, with its field left empty for our fielders. */
  private placeStadium(ground: CricketGround, build: StadiumBuilder) {
    const parts = build(!!this.options.lowPower, false);
    this.stadium = parts;
    // The slope (Lord's): everything goes up with it, walls stay upright.
    const slope = new THREE.Matrix4();
    slope.elements[1] = this.slopeK;
    this.groundRoot.matrixAutoUpdate = false;
    this.groundRoot.matrix.copy(slope);
    this.groundRoot.matrixWorldNeedsUpdate = true;
    this.groundRoot.add(parts.root);
    this.addEndNames(ground, this.groundRoot);
    if (this.sun) placeSun(this.sun, parts.sun, parts.reach.x, this.options.lowPower ? 2048 : 4096);
    this.renderer.shadowMap.needsUpdate = true;
    // Further away than this the stands hide the field.
    const far = Math.max(...ground.boundary.straight, ...ground.boundary.square);
    this.controls.maxDistance = far * 2.8;
  }

  private buildEnvironment() {
    // Sky dome with a soft vertical gradient.
    const skyTexture = makeCanvasTexture(4, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#3f7fc7");
      g.addColorStop(0.45, "#8fc2ea");
      g.addColorStop(0.62, "#d8ecf7");
      g.addColorStop(1, "#e8efe9");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
    });
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1800, 32, 16),
      new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog("#cfe3ee", 650, 1700);

    this.scene.add(new THREE.HemisphereLight("#dff1ff", "#4a6b3a", 1.15));
    const sun = new THREE.DirectionalLight("#fff4df", 2.1);
    sun.position.set(140, 220, 90);
    sun.castShadow = !this.options.lowPower;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 150;
    sun.shadow.camera.left = -s;
    sun.shadow.camera.right = s;
    sun.shadow.camera.top = s;
    sun.shadow.camera.bottom = -s;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 600;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
  }

  private buildGround(ground: CricketGround) {
    const root = this.groundRoot;
    const rnd = seeded(Math.abs(hashString(ground.slug)) + 11);

    // Boundary outline (rope) and fence outline.
    const rope: THREE.Vector3[] = [];
    const fence: THREE.Vector3[] = [];
    for (let i = 0; i < SEGMENTS; i += 1) {
      const t = (i / SEGMENTS) * Math.PI * 2;
      const ux = Math.sin(t);
      const uz = -Math.cos(t);
      const r = boundaryRadius(ground, ux, uz);
      rope.push(new THREE.Vector3(ux * r, 0, uz * r));
      fence.push(new THREE.Vector3(ux * (r + FENCE_GAP), 0, uz * (r + FENCE_GAP)));
    }

    // Surroundings: land beyond the stadium.
    const land = new THREE.Mesh(
      new THREE.CircleGeometry(1700, 64),
      new THREE.MeshStandardMaterial({ color: "#7d8f66", roughness: 1 }),
    );
    land.rotation.x = -Math.PI / 2;
    land.position.y = -0.6;
    land.receiveShadow = true;
    root.add(land);

    // Outfield with mowing stripes.
    const stripes = makeCanvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = "#3f8f3a";
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#4ea445";
      ctx.fillRect(0, 0, 128, 256);
      const noise = seeded(3);
      for (let i = 0; i < 2600; i += 1) {
        ctx.fillStyle = noise() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
        ctx.fillRect(noise() * 256, noise() * 256, 2, 2);
      }
    });
    stripes.wrapS = THREE.RepeatWrapping;
    stripes.wrapT = THREE.RepeatWrapping;
    stripes.repeat.set(1 / 14, 1 / 14);
    const outfieldShape = new THREE.Shape(fence.map((p) => new THREE.Vector2(p.x, -p.z)));
    const outfieldGeo = new THREE.ShapeGeometry(outfieldShape, 1);
    outfieldGeo.rotateX(-Math.PI / 2);
    this.applySlope(outfieldGeo);
    const outfield = new THREE.Mesh(
      outfieldGeo,
      new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.95 }),
    );
    outfield.receiveShadow = true;
    root.add(outfield);

    // The square and the pitch.
    const square = this.flatRect(22, 28, "#6c9b4d", 0.015);
    root.add(square);
    const pitch = this.flatRect(3.05, PITCH_HALF * 2 + 4, "#d2b98a", 0.03);
    root.add(pitch);
    const worn = this.flatRect(1.6, PITCH_HALF * 2 - 2, "#c4a674", 0.035);
    root.add(worn);
    this.addCreases(root);
    this.addStumps(root, PITCH_HALF);
    this.addStumps(root, -PITCH_HALF);

    // 30-yard circle: white discs along two semicircles joined by lines.
    const circlePoints: THREE.Vector2[] = [];
    const step = 3.2;
    for (let z = -PITCH_HALF; z <= PITCH_HALF; z += step) {
      circlePoints.push(new THREE.Vector2(CIRCLE_RADIUS, z), new THREE.Vector2(-CIRCLE_RADIUS, z));
    }
    const arcSteps = Math.round((Math.PI * CIRCLE_RADIUS) / step);
    for (let i = 0; i <= arcSteps; i += 1) {
      const a = (i / arcSteps) * Math.PI;
      const x = Math.cos(a) * CIRCLE_RADIUS;
      const dz = Math.sin(a) * CIRCLE_RADIUS;
      circlePoints.push(new THREE.Vector2(x, PITCH_HALF + dz), new THREE.Vector2(x, -PITCH_HALF - dz));
    }
    const disc = new THREE.CircleGeometry(0.32, 12);
    disc.rotateX(-Math.PI / 2);
    const discs = new THREE.InstancedMesh(
      disc,
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      circlePoints.length,
    );
    const m = new THREE.Matrix4();
    circlePoints.forEach((p, i) => {
      m.makeTranslation(p.x, this.heightAt(p.x, p.y) + 0.05, p.y);
      discs.setMatrixAt(i, m);
    });
    root.add(discs);

    // Boundary rope.
    const ropeCurve = new THREE.CatmullRomCurve3(
      rope.map((p) => new THREE.Vector3(p.x, this.heightAt(p.x, p.z) + 0.16, p.z)),
      true,
    );
    const ropeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(ropeCurve, SEGMENTS * 2, 0.2, 6, true),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }),
    );
    ropeMesh.castShadow = true;
    root.add(ropeMesh);

    // Advertising boards (generic, no real brands).
    const boardTexture = makeCanvasTexture(1024, 64, (ctx) => {
      ctx.fillStyle = "#0F2E25";
      ctx.fillRect(0, 0, 1024, 64);
      ctx.fillStyle = "#D9B45A";
      ctx.font = "bold 34px Arial, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("CRICKET SCORE COUNTER", 24, 34);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("LIVE SCORES", 560, 34);
      ctx.fillStyle = "#2f7a62";
      ctx.fillRect(820, 8, 180, 48);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 28px Arial, sans-serif";
      ctx.fillText("4 · 6 · OUT", 836, 34);
    });
    boardTexture.wrapS = THREE.RepeatWrapping;
    root.add(this.band(fence, 0, 1.1, boardTexture, 26));

    // Sightscreens behind both ends.
    [ -1, 1 ].forEach((sign) => {
      const r = boundaryRadius(ground, 0, sign) + FENCE_GAP + 1.5;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(16, 7, 0.6),
        new THREE.MeshStandardMaterial({ color: "#f7f7f2", roughness: 0.8 }),
      );
      screen.position.set(0, 3.5 + this.heightAt(0, 0), sign * r);
      screen.castShadow = true;
      root.add(screen);
    });

    // Stands / banks around the field.
    this.addStands(ground, fence, rnd);

    this.addEndNames(ground, root);

    // Features (pavilion, landmarks, scenery).
    ground.scene.features.forEach((feature) => this.addFeature(ground, feature, rnd));

    // Floodlights.
    this.addFloodlights(ground, fence);
  }

  /** End names floating behind each end. */
  private addEndNames(ground: CricketGround, root: THREE.Object3D) {
    ground.ends?.forEach((end, i) => {
      const sign = i === 0 ? -1 : 1;
      const r = boundaryRadius(ground, 0, sign) + FENCE_GAP + 4;
      const el = document.createElement("div");
      el.textContent = end;
      Object.assign(el.style, {
        padding: "3px 9px",
        borderRadius: "999px",
        background: "rgba(217,180,90,0.92)",
        color: "#0A1F1A",
        fontWeight: "800",
        fontSize: "11px",
        fontFamily: "inherit",
        whiteSpace: "nowrap",
        boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
      });
      const label = new CSS2DObject(el);
      label.position.set(0, 10, sign * r);
      root.add(label);
    });
  }

  private applySlope(geo: THREE.BufferGeometry) {
    if (!this.slopeK) return;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setY(i, pos.getY(i) + this.heightAt(pos.getX(i), pos.getZ(i)));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private flatRect(w: number, l: number, color: string, y: number) {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  }

  private addCreases(root: THREE.Group) {
    const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const line = (w: number, l: number, x: number, z: number) => {
      const geo = new THREE.PlaneGeometry(w, l);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0.045, z);
      root.add(mesh);
    };
    [-1, 1].forEach((sign) => {
      const stumpsZ = sign * PITCH_HALF;
      const poppingZ = sign * (PITCH_HALF - POPPING_CREASE_GAP);
      line(2.64, 0.05, 0, stumpsZ); // bowling crease
      line(3.66 * 1.4, 0.05, 0, poppingZ); // popping crease (marked wide)
      [-1.32, 1.32].forEach((x) => {
        const start = poppingZ;
        const end = sign * (PITCH_HALF + 1.22);
        line(0.05, Math.abs(end - start), x, (start + end) / 2); // return creases
      });
    });
  }

  private addStumps(root: THREE.Group, z: number) {
    const wood = new THREE.MeshStandardMaterial({ color: "#f3e7c9", roughness: 0.6 });
    [-0.0965, 0, 0.0965].forEach((x) => {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.711, 8), wood);
      stump.position.set(x, 0.711 / 2, z);
      stump.castShadow = true;
      root.add(stump);
    });
    const bail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.02), wood);
    bail.position.set(0, 0.72, z);
    root.add(bail);
  }

  /** A vertical band following a closed outline (advertising boards). */
  private band(
    outline: THREE.Vector3[],
    y0: number,
    h: number,
    texture: THREE.Texture,
    repeats: number,
  ) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const n = outline.length;
    for (let i = 0; i <= n; i += 1) {
      const p = outline[i % n];
      const base = this.heightAt(p.x, p.z) + y0;
      positions.push(p.x, base, p.z, p.x, base + h, p.z);
      const u = (i / n) * repeats;
      uvs.push(u, 0, u, 1);
      if (i < n) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: texture,
        side: THREE.DoubleSide,
        emissive: new THREE.Color("#ffffff"),
        emissiveMap: texture,
        emissiveIntensity: 0.35,
      }),
    );
  }

  private crowdTexture(base: string, seed: number, bank: boolean) {
    return makeCanvasTexture(256, 128, (ctx) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 128);
      const r = seeded(seed);
      if (bank) {
        for (let i = 0; i < 900; i += 1) {
          ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)";
          ctx.fillRect(r() * 256, r() * 128, 3, 3);
        }
        const people = ["#e94f37", "#f6f7eb", "#3f88c5", "#ffba08", "#1c3144", "#d00000"];
        for (let i = 0; i < 260; i += 1) {
          ctx.fillStyle = people[Math.floor(r() * people.length)];
          ctx.fillRect(r() * 256, r() * 128, 2, 2);
        }
        return;
      }
      // Seat rows.
      for (let y = 0; y < 128; y += 8) {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(0, y, 256, 2);
      }
      const people = ["#e94f37", "#f6f7eb", "#3f88c5", "#ffba08", "#1c3144", "#2a9d8f", "#f4a261", "#ffffff"];
      for (let i = 0; i < 2600; i += 1) {
        if (r() < 0.25) continue; // empty seats
        ctx.fillStyle = people[Math.floor(r() * people.length)];
        ctx.fillRect(Math.floor(r() * 128) * 2, Math.floor(r() * 16) * 8 + 3, 2, 3);
      }
    });
  }

  private addStands(ground: CricketGround, fence: THREE.Vector3[], rnd: () => number) {
    const { scene } = ground;
    const blocked = scene.features
      .filter((f) => f.spanDeg && (f.type === "pavilion" || f.type === "mediaCentre" || f.type === "scoreboard"))
      .map((f) => ({ center: f.angleDeg, half: (f.spanDeg || 0) / 2 }));
    // Open sectors for 'feature' scenery such as sea, fort or mountain views.
    const openings = scene.features
      .filter((f) => f.type === "sea" || f.type === "fort")
      .map((f) => ({ center: f.angleDeg, half: 38 }));
    // Gaps behind the sightscreens in mixed grounds.
    const screenGaps =
      scene.style === "bowl"
        ? []
        : [
            { center: 0, half: 7 },
            { center: 180, half: 7 },
          ];
    const isGap = (deg: number) =>
      [...blocked, ...openings, ...screenGaps].some((g) => angularDistance(deg, g.center) < g.half);

    const tiers = Math.max(1, scene.tiers);
    const bank = scene.style === "bank";
    const tierDepth = bank ? 16 : 14;
    const rise = bank ? 0.28 : 0.55;
    let offset = 2;
    let baseHeight = bank ? 0.2 : 2.4;

    for (let t = 0; t < tiers; t += 1) {
      const texture = this.crowdTexture(
        bank ? "#6e8f4e" : scene.standColor,
        Math.floor(rnd() * 100000) + t,
        bank,
      );
      texture.wrapS = THREE.RepeatWrapping;
      const geo = this.standGeometry(fence, offset, tierDepth, baseHeight, rise, isGap, bank ? 18 : 40);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95, side: THREE.DoubleSide }),
      );
      mesh.castShadow = !bank;
      mesh.receiveShadow = true;
      this.groundRoot.add(mesh);

      if (!bank) {
        // Front wall below each tier.
        const wall = this.wallGeometry(fence, offset, baseHeight, isGap);
        const wallMesh = new THREE.Mesh(
          wall,
          new THREE.MeshStandardMaterial({ color: "#d9dde0", roughness: 0.9, side: THREE.DoubleSide }),
        );
        this.groundRoot.add(wallMesh);
      }
      offset += tierDepth + (bank ? 0 : 1.5);
      baseHeight += tierDepth * rise + (bank ? 0 : 3.5);
    }

    if (!bank && scene.roof) {
      const roofGeo = this.standGeometry(fence, offset - 14 * tiers * 0.65, 14 * tiers * 0.75, baseHeight + 7, 0.08, isGap, 1);
      const roof = new THREE.Mesh(
        roofGeo,
        new THREE.MeshStandardMaterial({
          color: scene.roofColor || "#e6e6e6",
          roughness: 0.5,
          metalness: 0.1,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        }),
      );
      roof.castShadow = true;
      this.groundRoot.add(roof);
    }

    if (scene.style !== "bowl") {
      // A few trees behind grass banks and around the gaps.
      this.addTrees(fence, offset + 6, bank ? 70 : 26, rnd, (deg) => !isGap(deg) || bank);
    }
  }

  /** Sloped seating band following the outline. */
  private standGeometry(
    fence: THREE.Vector3[],
    offset: number,
    depth: number,
    baseHeight: number,
    rise: number,
    isGap: (deg: number) => boolean,
    repeats: number,
  ) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const n = fence.length;
    let vertex = 0;
    let prevOk = false;
    for (let i = 0; i <= n; i += 1) {
      const p = fence[i % n];
      const len = Math.hypot(p.x, p.z);
      const ux = p.x / len;
      const uz = p.z / len;
      const deg = angleOf(p.x, p.z);
      const ok = !isGap(deg);
      const h = this.heightAt(p.x, p.z);
      const inner = { x: p.x + ux * offset, z: p.z + uz * offset };
      const outer = { x: p.x + ux * (offset + depth), z: p.z + uz * (offset + depth) };
      positions.push(inner.x, h + baseHeight, inner.z, outer.x, h + baseHeight + depth * rise, outer.z);
      const u = (i / n) * repeats;
      uvs.push(u, 0, u, 1);
      if (i > 0 && ok && prevOk) {
        const a = vertex - 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      prevOk = ok;
      vertex += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private wallGeometry(
    fence: THREE.Vector3[],
    offset: number,
    height: number,
    isGap: (deg: number) => boolean,
  ) {
    const positions: number[] = [];
    const indices: number[] = [];
    const n = fence.length;
    let prevOk = false;
    for (let i = 0; i <= n; i += 1) {
      const p = fence[i % n];
      const len = Math.hypot(p.x, p.z);
      const x = p.x + (p.x / len) * offset;
      const z = p.z + (p.z / len) * offset;
      const h = this.heightAt(p.x, p.z);
      positions.push(x, h - 0.5, z, x, h + height, z);
      const ok = !isGap(angleOf(p.x, p.z));
      if (i > 0 && ok && prevOk) {
        const a = (i - 1) * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      prevOk = ok;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private addTrees(
    fence: THREE.Vector3[],
    offset: number,
    count: number,
    rnd: () => number,
    allowed: (deg: number) => boolean,
  ) {
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 4, 6);
    const crownGeo = new THREE.IcosahedronGeometry(3.6, 0);
    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: "#5b4632" }),
      count,
    );
    const crowns = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: "#3d6b35", flatShading: true }),
      count,
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    let placed = 0;
    for (let tries = 0; tries < count * 6 && placed < count; tries += 1) {
      const p = fence[Math.floor(rnd() * fence.length)];
      const deg = angleOf(p.x, p.z);
      if (!allowed(deg)) continue;
      const len = Math.hypot(p.x, p.z);
      const d = offset + rnd() * 18;
      const x = p.x + (p.x / len) * d;
      const z = p.z + (p.z / len) * d;
      const scale = 0.8 + rnd() * 0.9;
      const h = this.heightAt(x, z);
      s.setScalar(scale);
      m.compose(new THREE.Vector3(x, h + 2 * scale, z), q, s);
      trunks.setMatrixAt(placed, m);
      m.compose(new THREE.Vector3(x, h + 6 * scale, z), q, s);
      crowns.setMatrixAt(placed, m);
      placed += 1;
    }
    trunks.count = placed;
    crowns.count = placed;
    crowns.castShadow = true;
    this.groundRoot.add(trunks, crowns);
  }

  private addFeature(ground: CricketGround, feature: GroundFeature, rnd: () => number) {
    const dir = featureDir(feature.angleDeg);
    const edge = boundaryRadius(ground, dir.x, dir.z) + FENCE_GAP;
    const facing = Math.atan2(dir.x, dir.z);
    const root = this.groundRoot;
    const at = (d: number) => new THREE.Vector3(dir.x * (edge + d), 0, dir.z * (edge + d));
    const tag = (text: string | undefined, pos: THREE.Vector3) => {
      if (!text) return;
      const el = document.createElement("div");
      el.textContent = text;
      Object.assign(el.style, {
        padding: "2px 8px",
        borderRadius: "6px",
        background: "rgba(255,255,255,0.9)",
        color: "#0F2E25",
        fontWeight: "700",
        fontSize: "10px",
        whiteSpace: "nowrap",
      });
      const label = new CSS2DObject(el);
      label.position.copy(pos);
      root.add(label);
    };

    switch (feature.type) {
      case "pavilion":
      case "scoreboard":
      case "mediaCentre": {
        const span = ((feature.spanDeg || 30) * Math.PI) / 180;
        const width = Math.max(14, span * edge * 0.95);
        const group = new THREE.Group();
        if (feature.type === "mediaCentre") {
          const pod = new THREE.Mesh(
            new THREE.CapsuleGeometry(5, width * 0.6, 8, 16),
            new THREE.MeshStandardMaterial({ color: feature.color || "#f2f2f2", metalness: 0.4, roughness: 0.3 }),
          );
          pod.rotation.z = Math.PI / 2;
          pod.position.y = 16;
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.62, 2.4, 0.4),
            new THREE.MeshStandardMaterial({ color: "#1d2a35", metalness: 0.6, roughness: 0.2 }),
          );
          glass.position.set(0, 16.5, -5);
          const legA = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 12, 8), new THREE.MeshStandardMaterial({ color: "#b8bcc0" }));
          legA.position.set(-width * 0.18, 6, 0);
          const legB = legA.clone();
          legB.position.x = width * 0.18;
          group.add(pod, glass, legA, legB);
        } else if (feature.type === "scoreboard") {
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(width, 12, 3),
            new THREE.MeshStandardMaterial({ color: feature.color || "#2f5d46", roughness: 0.8 }),
          );
          board.position.y = 8;
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(width * 0.62, 4, 4, 1),
            new THREE.MeshStandardMaterial({ color: "#e9e4d6" }),
          );
          roof.rotation.y = Math.PI / 4;
          roof.scale.set(1, 1, 0.2);
          roof.position.y = 16;
          group.add(board, roof);
        } else {
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(width, 14, 18),
            new THREE.MeshStandardMaterial({ color: feature.color || "#e6e0d2", roughness: 0.85 }),
          );
          body.position.y = 7;
          const balcony = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.96, 0.6, 3),
            new THREE.MeshStandardMaterial({ color: "#ffffff" }),
          );
          balcony.position.set(0, 7.5, -9.5);
          const roof = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 11, 6, 4, 1),
            new THREE.MeshStandardMaterial({ color: "#5d6b62", roughness: 0.7 }),
          );
          roof.rotation.y = Math.PI / 4;
          roof.scale.set(width / 15, 1, 1.15);
          roof.position.y = 17;
          group.add(body, balcony, roof);
          // Twin towers on the pavilion, a common look for old pavilions.
          [-1, 1].forEach((side) => {
            const tower = new THREE.Mesh(
              new THREE.BoxGeometry(4, 20, 4),
              new THREE.MeshStandardMaterial({ color: feature.color || "#e6e0d2" }),
            );
            tower.position.set(side * (width / 2 - 2), 10, -6);
            group.add(tower);
          });
        }
        group.traverse((o) => {
          o.castShadow = true;
          o.receiveShadow = true;
        });
        group.position.copy(at(10));
        group.position.y = this.heightAt(group.position.x, group.position.z);
        group.rotation.y = facing;
        root.add(group);
        tag(feature.label, group.position.clone().add(new THREE.Vector3(0, 26, 0)));
        break;
      }
      case "cathedral": {
        const group = new THREE.Group();
        const stone = new THREE.MeshStandardMaterial({ color: "#c9b796", roughness: 0.9 });
        const nave = new THREE.Mesh(new THREE.BoxGeometry(18, 16, 40), stone);
        nave.position.y = 8;
        group.add(nave);
        [-6, 6].forEach((x) => {
          const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 34, 6), stone);
          tower.position.set(x, 17, -18);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(3.6, 16, 4), stone);
          spire.position.set(x, 42, -18);
          group.add(tower, spire);
        });
        group.position.copy(at(70));
        group.rotation.y = facing;
        root.add(group);
        tag(feature.label, group.position.clone().add(new THREE.Vector3(0, 56, 0)));
        break;
      }
      case "mountain": {
        const shape = new THREE.Shape();
        shape.moveTo(-520, 0);
        shape.lineTo(-300, 140);
        shape.lineTo(-210, 205);
        shape.lineTo(210, 210);
        shape.lineTo(290, 150);
        shape.lineTo(520, 0);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 120, bevelEnabled: false });
        const mountain = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({ color: "#7a8a83", roughness: 1, flatShading: true }),
        );
        mountain.position.copy(at(650));
        mountain.rotation.y = facing;
        root.add(mountain);
        tag(feature.label, mountain.position.clone().add(new THREE.Vector3(0, 230, 0)));
        break;
      }
      case "sea": {
        const seaGeo = new THREE.CircleGeometry(900, 48, -0.9, 1.8);
        seaGeo.rotateX(-Math.PI / 2);
        const sea = new THREE.Mesh(
          seaGeo,
          new THREE.MeshStandardMaterial({ color: "#2f7fb5", roughness: 0.25, metalness: 0.2 }),
        );
        // The fan opens towards +x; turn it to face the feature direction.
        sea.rotation.y = Math.atan2(-dir.z, dir.x);
        const center = at(40);
        sea.position.set(center.x, -0.4, center.z);
        root.add(sea);
        tag(feature.label, at(140).add(new THREE.Vector3(0, 6, 0)));
        break;
      }
      case "fort": {
        const wallMat = new THREE.MeshStandardMaterial({ color: "#b9a77f", roughness: 1 });
        const group = new THREE.Group();
        const wall = new THREE.Mesh(new THREE.BoxGeometry(150, 10, 8), wallMat);
        wall.position.y = 5;
        group.add(wall);
        [-75, -25, 25, 75].forEach((x) => {
          const bastion = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 13, 6), wallMat);
          bastion.position.set(x, 6.5, -2);
          group.add(bastion);
        });
        const clock = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 5), new THREE.MeshStandardMaterial({ color: "#efe8d8" }));
        clock.position.set(10, 11, 2);
        group.add(clock);
        group.position.copy(at(26));
        group.rotation.y = facing;
        root.add(group);
        tag(feature.label, group.position.clone().add(new THREE.Vector3(0, 28, 0)));
        break;
      }
      case "gasholder": {
        const frame = new THREE.Mesh(
          new THREE.CylinderGeometry(26, 26, 42, 20, 5, true),
          new THREE.MeshStandardMaterial({ color: "#6b7a8c", wireframe: true }),
        );
        frame.position.copy(at(70));
        frame.position.y = 21;
        root.add(frame);
        tag(feature.label, frame.position.clone().add(new THREE.Vector3(0, 30, 0)));
        break;
      }
      case "hills": {
        const mat = new THREE.MeshStandardMaterial({ color: "#5f7f4b", roughness: 1, flatShading: true });
        for (let i = 0; i < 4; i += 1) {
          const hill = new THREE.Mesh(new THREE.ConeGeometry(160 + rnd() * 120, 80 + rnd() * 90, 7), mat);
          const spread = (rnd() - 0.5) * 1.1;
          const ang = Math.atan2(dir.x, dir.z) + spread;
          const dist = edge + 420 + rnd() * 260;
          hill.position.set(Math.sin(ang) * dist, 30, Math.cos(ang) * dist);
          root.add(hill);
        }
        break;
      }
      case "trees": {
        const fence: THREE.Vector3[] = [];
        for (let i = 0; i < 60; i += 1) {
          const a = (feature.angleDeg - 35 + (i / 60) * 70) * (Math.PI / 180);
          const ux = Math.sin(a);
          const uz = -Math.cos(a);
          const r = boundaryRadius(ground, ux, uz) + FENCE_GAP;
          fence.push(new THREE.Vector3(ux * r, 0, uz * r));
        }
        this.addTrees(fence, 40, 22, rnd, () => true);
        break;
      }
      case "city": {
        const mat = new THREE.MeshStandardMaterial({ color: "#9aa7b4", roughness: 0.6, metalness: 0.2 });
        const count = 18;
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const towers = new THREE.InstancedMesh(geo, mat, count);
        const m = new THREE.Matrix4();
        for (let i = 0; i < count; i += 1) {
          const spread = (rnd() - 0.5) * 1.2;
          const ang = Math.atan2(dir.x, dir.z) + spread;
          const dist = edge + 260 + rnd() * 280;
          const h = 30 + rnd() * 110;
          const w = 16 + rnd() * 22;
          m.compose(
            new THREE.Vector3(Math.sin(ang) * dist, h / 2, Math.cos(ang) * dist),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang),
            new THREE.Vector3(w, h, w),
          );
          towers.setMatrixAt(i, m);
        }
        root.add(towers);
        break;
      }
      case "river": {
        const riverGeo = new THREE.PlaneGeometry(1400, 60);
        riverGeo.rotateX(-Math.PI / 2);
        const river = new THREE.Mesh(
          riverGeo,
          new THREE.MeshStandardMaterial({ color: "#3d86a8", roughness: 0.3 }),
        );
        // Long side runs across the feature direction.
        river.rotation.y = Math.atan2(-dir.z, dir.x) + Math.PI / 2;
        river.position.copy(at(170));
        river.position.y = -0.4;
        root.add(river);
        break;
      }
      default:
        break;
    }
  }

  private addFloodlights(ground: CricketGround, fence: THREE.Vector3[]) {
    const kind = ground.scene.floodlights;
    if (kind === "none") return;
    const glow = new THREE.MeshStandardMaterial({
      color: "#fffbe8",
      emissive: new THREE.Color("#fff6cf"),
      emissiveIntensity: 1.2,
    });
    const steel = new THREE.MeshStandardMaterial({ color: "#a9b0b6", metalness: 0.6, roughness: 0.4 });
    const depth = ground.scene.style === "bank" ? 30 : 20 + ground.scene.tiers * 16;
    if (kind === "towers") {
      const count = ground.scene.style === "bank" ? 4 : 6;
      for (let i = 0; i < count; i += 1) {
        const deg = 30 + (360 / count) * i;
        const dir = featureDir(deg);
        const r = boundaryRadius(ground, dir.x, dir.z) + FENCE_GAP + depth;
        const height = 62;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, height, 8), steel);
        pole.position.set(dir.x * r, height / 2, dir.z * r);
        const head = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 1.4), glow);
        head.position.set(dir.x * r, height + 2, dir.z * r);
        head.lookAt(0, 0, 0);
        pole.castShadow = true;
        this.groundRoot.add(pole, head);
      }
    } else {
      // Ring of lights along the roof rim.
      const pts = fence.map((p) => {
        const len = Math.hypot(p.x, p.z);
        const off = 4 + ground.scene.tiers * 9;
        return new THREE.Vector3(p.x + (p.x / len) * off, 10 + ground.scene.tiers * 12, p.z + (p.z / len) * off);
      });
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const ring = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.7, 6, true), glow);
      this.groundRoot.add(ring);
    }
  }


  // ------------------------------------------------------------- lessons

  private lessonRoot = new THREE.Group();
  private lessonBalls: {
    curve: THREE.CatmullRomCurve3;
    ball: THREE.Mesh;
    duration: number;
    delay: number;
  }[] = [];
  private lessonStart = 0;
  private lessonPulse: THREE.Material[] = [];

  /** Show (or clear) a "Rules in 3D" lesson: camera, overlays and animated balls. */
  setLesson(lesson: RuleLesson | null) {
    if (!this.lessonRoot.parent) this.scene.add(this.lessonRoot);
    disposeObject(this.lessonRoot);
    this.lessonRoot.clear();
    this.lessonBalls = [];
    this.lessonPulse = [];
    this.figureMode = "all";
    this.applyStrikerVisibility();
    if (!lesson || !this.ground) return;

    this.controls.autoRotate = false;
    this.currentView = "broadcast";
    this.applyStrikerVisibility();
    this.cameraTween = {
      start: performance.now(),
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(...lesson.camera.pos),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(...lesson.camera.target),
    };
    this.figureMode = lesson.figures || "all";
    this.applyStrikerVisibility();
    lesson.overlays.forEach((overlay) => this.addOverlay(overlay));
    this.lessonStart = performance.now();
  }

  setFieldersVisible(visible: boolean) {
    this.fielders.forEach((f) => {
      f.group.visible = visible;
      f.label.visible = visible && (this.showLabels || f.positionId === this.selectedId);
    });
  }

  private lessonLabel(text: string, pos: THREE.Vector3, tone: "good" | "bad" | "info" = "info") {
    const el = document.createElement("div");
    el.textContent = text;
    const colors = {
      good: { bg: "#2e7d32", fg: "#ffffff" },
      bad: { bg: "#c62828", fg: "#ffffff" },
      info: { bg: "rgba(10,31,26,0.88)", fg: "#F1D68A" },
    }[tone];
    Object.assign(el.style, {
      padding: "3px 8px",
      borderRadius: "8px",
      background: colors.bg,
      color: colors.fg,
      fontWeight: "800",
      fontSize: "11px",
      whiteSpace: "nowrap",
      boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
      fontFamily: "inherit",
    });
    const label = new CSS2DObject(el);
    label.position.copy(pos);
    this.lessonRoot.add(label);
  }

  private flatMaterial(color: string, opacity: number) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return material;
  }

  private flatPolygon(points: [number, number][], color: string, opacity: number, y = 0.07) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.flatMaterial(color, opacity));
    mesh.position.y = y;
    mesh.renderOrder = 2;
    this.lessonRoot.add(mesh);
    return mesh;
  }

  private glowLine(points: THREE.Vector3[], color: string, radius: number, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(8, points.length * 3), radius, 6, closed),
      mat,
    );
    this.lessonPulse.push(mat);
    this.lessonRoot.add(mesh);
  }

  private addOverlay(overlay: RuleOverlay) {
    const ground = this.ground;
    if (!ground) return;
    switch (overlay.type) {
      case "rect": {
        this.flatPolygon(
          [
            [overlay.x0, overlay.z0],
            [overlay.x1, overlay.z0],
            [overlay.x1, overlay.z1],
            [overlay.x0, overlay.z1],
          ],
          overlay.color,
          overlay.opacity ?? 0.35,
        );
        if (overlay.label) {
          const cx = overlay.labelAt ? overlay.labelAt[0] : (overlay.x0 + overlay.x1) / 2;
          const cz = overlay.labelAt ? overlay.labelAt[1] : (overlay.z0 + overlay.z1) / 2;
          this.lessonLabel(overlay.label, new THREE.Vector3(cx, 0.4, cz));
        }
        break;
      }
      case "ball": {
        const points = overlay.path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
        const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
        const color = overlay.color || "#e53935";
        if (overlay.dashed) {
          const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(40));
          const line = new THREE.Line(
            geo,
            new THREE.LineDashedMaterial({ color, dashSize: 0.18, gapSize: 0.12 }),
          );
          line.computeLineDistances();
          this.lessonRoot.add(line);
          const end = points[points.length - 1];
          this.lessonLabel("Would hit the stumps", end.clone().add(new THREE.Vector3(0.9, 0.5, 0)), "bad");
          break;
        }
        const long = curve.getLength() > 30;
        const trail = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 80, long ? 0.12 : 0.025, 6, false),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }),
        );
        this.lessonRoot.add(trail);
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(long ? 0.45 : 0.11, 16, 12),
          new THREE.MeshStandardMaterial({ color: "#b71c1c", emissive: new THREE.Color(color), emissiveIntensity: 0.6 }),
        );
        ball.castShadow = true;
        this.lessonRoot.add(ball);
        this.lessonBalls.push({
          curve,
          ball,
          duration: overlay.durationMs || 1400,
          delay: overlay.delayMs || 0,
        });
        if (overlay.label) {
          const tone = color === "#43a047" ? "good" : color === "#ffb300" ? "info" : "bad";
          this.lessonLabel(overlay.label, points[points.length - 1].clone().add(new THREE.Vector3(0, long ? 3 : 0.55, 0)), tone);
        }
        break;
      }
      case "shot": {
        const rad = (overlay.angle * Math.PI) / 180;
        const dx = Math.sin(rad);
        const dz = -Math.cos(rad);
        // Distance from the striker to the rope along this line.
        let lo = 0;
        let hi = 200;
        for (let i = 0; i < 40; i += 1) {
          const mid = (lo + hi) / 2;
          const x = dx * mid;
          const z = PITCH_HALF + dz * mid;
          const r = Math.hypot(x, z);
          if (r < boundaryRadius(ground, x / (r || 1), z / (r || 1))) lo = mid;
          else hi = mid;
        }
        const at = (d: number, y: number): P3 => [dx * d, y, PITCH_HALF + dz * d];
        const start = at(1, 0.6);
        let path: P3[];
        let label: string;
        if (overlay.kind === "six") {
          path = this.arcPoints(start, at(lo + 9, 0.1), lo * 0.32, 28);
          label = "SIX: over the rope on the full";
        } else if (overlay.kind === "boundaryCatch") {
          path = this.arcPoints(start, at(lo - 0.5, 3), lo * 0.25, 28);
          label = "Caught on the rope";
        } else {
          const b1 = at(lo * 0.35, 0.11);
          path = [
            ...this.arcPoints(start, b1, 1.2, 10),
            ...this.arcPoints(b1, at(lo * 0.6, 0.11), 0.6, 8).slice(1),
            ...this.arcPoints(at(lo * 0.6, 0.11), at(lo + 0.5, 0.11), 0, 8).slice(1),
          ];
          label = "FOUR: reaches the rope along the ground";
        }
        this.addOverlay({
          type: "ball",
          path,
          color: overlay.color,
          durationMs: 1500,
          delayMs: overlay.delayMs,
          label,
        });
        break;
      }
      case "run": {
        const [x0, z0] = overlay.from;
        const [x1, z1] = overlay.to;
        const len = Math.hypot(x1 - x0, z1 - z0);
        const dirX = (x1 - x0) / len;
        const dirZ = (z1 - z0) / len;
        // Dashes along the ground.
        for (let d = 0; d < len - 0.8; d += 0.9) {
          const ax = x0 + dirX * d;
          const az = z0 + dirZ * d;
          const bx = x0 + dirX * Math.min(d + 0.55, len);
          const bz = z0 + dirZ * Math.min(d + 0.55, len);
          const nx = -dirZ * 0.07;
          const nz = dirX * 0.07;
          this.flatPolygon(
            [
              [ax + nx, az + nz],
              [bx + nx, bz + nz],
              [bx - nx, bz - nz],
              [ax - nx, az - nz],
            ],
            overlay.color,
            0.95,
            0.08,
          );
        }
        const head = new THREE.Mesh(
          new THREE.ConeGeometry(0.25, 0.6, 12),
          new THREE.MeshBasicMaterial({ color: overlay.color }),
        );
        head.position.set(x1, 0.12, z1);
        head.rotation.set(Math.PI / 2, Math.atan2(dirX, dirZ), 0, "YXZ");
        this.lessonRoot.add(head);
        if (overlay.label) {
          const tone = overlay.color === "#43a047" ? "good" : overlay.color === "#ffffff" ? "info" : "bad";
          this.lessonLabel(overlay.label, new THREE.Vector3((x0 + x1) / 2 + Math.sign(x1 || 1) * 0.9, 0.6, (z0 + z1) / 2), tone);
        }
        break;
      }
      case "foot": {
        const geo = new THREE.CircleGeometry(0.5, 20);
        geo.scale(0.11, 0.3, 1);
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, this.flatMaterial(overlay.ok ? "#43a047" : "#e53935", 0.95));
        mesh.position.set(overlay.at[0], 0.09, overlay.at[1]);
        mesh.rotation.y = overlay.angle || 0;
        mesh.renderOrder = 3;
        this.lessonRoot.add(mesh);
        if (overlay.label) {
          this.lessonLabel(
            overlay.label,
            new THREE.Vector3(overlay.at[0], 0.45, overlay.at[1]),
            overlay.ok ? "good" : "bad",
          );
        }
        break;
      }
      case "marker": {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 10, 8),
          new THREE.MeshBasicMaterial({ color: "#F1D68A" }),
        );
        dot.position.set(...overlay.at);
        this.lessonRoot.add(dot);
        this.lessonLabel(overlay.label, new THREE.Vector3(...overlay.at).add(new THREE.Vector3(0, 0.25, 0)), overlay.tone);
        break;
      }
      case "helmet": {
        const helmet = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: "#1b2a4a", metalness: 0.3, roughness: 0.4 }),
        );
        helmet.position.set(overlay.at[0], 0, overlay.at[1]);
        helmet.scale.setScalar(1.6);
        this.lessonRoot.add(helmet);
        this.lessonLabel("Spare helmet", new THREE.Vector3(overlay.at[0] + 1.4, 0.2, overlay.at[1] + 1));
        break;
      }
      case "highlight": {
        const gold = "#ffd54f";
        const y = 0.09;
        if (overlay.target === "creases") {
          [-1, 1].forEach((sign) => {
            const pz = sign * (PITCH_HALF - POPPING_CREASE_GAP);
            this.glowLine([new THREE.Vector3(-2.56, y, pz), new THREE.Vector3(2.56, y, pz)], gold, 0.035);
            this.glowLine(
              [new THREE.Vector3(-1.32, y, pz), new THREE.Vector3(-1.32, y, sign * (PITCH_HALF + 1.22))],
              gold,
              0.03,
            );
            this.glowLine(
              [new THREE.Vector3(1.32, y, pz), new THREE.Vector3(1.32, y, sign * (PITCH_HALF + 1.22))],
              gold,
              0.03,
            );
            this.glowLine(
              [new THREE.Vector3(-1.32, y, sign * PITCH_HALF), new THREE.Vector3(1.32, y, sign * PITCH_HALF)],
              "#ffffff",
              0.03,
            );
          });
        } else if (overlay.target === "stumps") {
          [-1, 1].forEach((sign) => {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.28, 0.4, 24),
              this.flatMaterial(gold, 0.9),
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(0, 0.08, sign * PITCH_HALF);
            this.lessonPulse.push(ring.material as THREE.Material);
            this.lessonRoot.add(ring);
          });
        } else if (overlay.target === "wideLines" || overlay.target === "protectedMarkers") {
          const x = overlay.target === "wideLines" ? 0.89 : 0.305;
          const color = overlay.target === "wideLines" ? "#ffffff" : "#90caf9";
          [-1, 1].forEach((side) => {
            [-1, 1].forEach((end) => {
              const pz = end * (PITCH_HALF - POPPING_CREASE_GAP);
              this.glowLine(
                [new THREE.Vector3(side * x, y, pz), new THREE.Vector3(side * x, y, pz - end * 0.8)],
                color,
                0.025,
              );
            });
          });
          // Wide-line label on the off side, protected-marker label on the leg side.
          this.lessonLabel(
            overlay.target === "wideLines" ? "Wide guide line" : "Protected-area marker",
            new THREE.Vector3(
              overlay.target === "wideLines" ? x + 0.45 : -x - 0.45,
              0.35,
              PITCH_HALF - POPPING_CREASE_GAP - 0.5,
            ),
          );
        } else if (overlay.target === "circle") {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 48; i += 1) {
            const a = (i / 48) * Math.PI;
            pts.push(new THREE.Vector3(Math.cos(a) * CIRCLE_RADIUS, y, PITCH_HALF + Math.sin(a) * CIRCLE_RADIUS));
          }
          for (let i = 0; i <= 48; i += 1) {
            const a = Math.PI + (i / 48) * Math.PI;
            pts.push(new THREE.Vector3(Math.cos(a) * CIRCLE_RADIUS, y, -PITCH_HALF + Math.sin(a) * CIRCLE_RADIUS));
          }
          this.glowLine(pts, gold, 0.35, true);
          this.lessonLabel("30-yard circle", new THREE.Vector3(CIRCLE_RADIUS + 4, 1, 0));
        } else if (overlay.target === "boundary") {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i < 120; i += 1) {
            const t = (i / 120) * Math.PI * 2;
            const ux = Math.sin(t);
            const uz = -Math.cos(t);
            const r = boundaryRadius(ground, ux, uz);
            pts.push(new THREE.Vector3(ux * r, this.heightAt(ux * r, uz * r) + 0.3, uz * r));
          }
          this.glowLine(pts, gold, 0.35, true);
        }
        break;
      }
      case "region": {
        // Leg side (-x for a right-hander), behind the striker's popping crease.
        const pc = PITCH_HALF - POPPING_CREASE_GAP;
        const pts: [number, number][] = [[0, pc]];
        const samples: [number, number][] = [];
        for (let i = 0; i <= 90; i += 1) {
          const deg = 270 - i; // from -x round to +z
          const rad = (deg * Math.PI) / 180;
          const ux = Math.sin(rad);
          const uz = -Math.cos(rad);
          const r = boundaryRadius(ground, ux, uz);
          const x = ux * r;
          const z = uz * r;
          if (z >= pc) samples.push([x, z]);
        }
        if (samples.length) pts.push([samples[0][0], pc], ...samples, [0, samples[samples.length - 1][1]]);
        this.flatPolygon(pts, "#ff7043", 0.3);
        this.lessonLabel("Max 2 fielders here", new THREE.Vector3(-35, 1, pc + 30), "bad");
        break;
      }
      default:
        break;
    }
  }

  private arcPoints(a: P3, b: P3, apex: number, steps: number): P3[] {
    const pts: P3[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      pts.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t + 4 * apex * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ]);
    }
    return pts;
  }

  private updateLesson(now: number) {
    const elapsed = now - this.lessonStart;
    const cycle = this.lessonBalls.reduce((m, b) => Math.max(m, b.delay + b.duration), 0) + 1100;
    const t = cycle > 0 ? elapsed % cycle : 0;
    this.lessonBalls.forEach((b) => {
      const local = (t - b.delay) / b.duration;
      if (local < 0) {
        b.ball.visible = false;
        return;
      }
      b.ball.visible = true;
      b.ball.position.copy(b.curve.getPoint(Math.min(local, 1)));
    });
    const pulse = 0.55 + 0.4 * Math.abs(Math.sin(now / 420));
    this.lessonPulse.forEach((m) => {
      (m as THREE.MeshBasicMaterial).opacity = pulse;
    });
  }

  // --------------------------------------------------------- people

  private personGroup(shirt: string, trousers: string, hat?: string) {
    const group = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: "#c68b59", roughness: 0.8 });
    const legs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: trousers, roughness: 0.8 }),
    );
    legs.position.y = 0.45;
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.55, 4, 10),
      new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7 }),
    );
    torso.name = "shirt";
    torso.position.y = 1.25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), skin);
    head.position.y = 1.78;
    group.add(legs, torso, head);
    if (hat) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: hat }),
      );
      cap.position.y = 1.9;
      group.add(cap);
    }
    group.traverse((o) => {
      o.castShadow = true;
    });
    // Figures are scaled up a little so they stay visible from the stands.
    group.scale.setScalar(1.35);
    return group;
  }

  private createFielder(): FielderFigure {
    const group = this.personGroup("#f4f6f8", "#f4f6f8", "#0F2E25");
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: "#4fc3f7", side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);

    const labelEl = document.createElement("div");
    Object.assign(labelEl.style, {
      padding: "2px 7px",
      borderRadius: "999px",
      background: "rgba(10,31,26,0.82)",
      color: "#ffffff",
      border: "1.5px solid #4fc3f7",
      fontSize: "11px",
      fontWeight: "700",
      lineHeight: "1.3",
      whiteSpace: "nowrap",
      pointerEvents: "auto",
      cursor: "pointer",
      userSelect: "none",
      fontFamily: "inherit",
    });
    const label = new CSS2DObject(labelEl);
    label.position.set(0, 2.2, 0);
    group.add(label);

    const figure: FielderFigure = {
      group,
      ring,
      label,
      labelEl,
      positionId: "",
      from: new THREE.Vector3(),
      to: new THREE.Vector3(),
    };
    labelEl.addEventListener("click", (event) => {
      event.stopPropagation();
      this.selectedId = figure.positionId;
      this.applySelection();
      this.options.onSelectFielder?.(figure.positionId);
    });
    this.fieldRoot.add(group);
    return figure;
  }

  private matchFigures: THREE.Group | null = null;
  private currentView: CameraView = "broadcast";

  /** In the batter's-eye view the camera stands where the striker is. */
  private figureMode: "all" | "striker" | "none" = "all";

  private applyStrikerVisibility() {
    const figures = this.matchFigures;
    if (!figures) return;
    figures.children.forEach((child) => {
      if (child.name === "striker") {
        child.visible = this.currentView !== "batter" && this.figureMode !== "none";
      } else {
        child.visible = this.figureMode === "all";
      }
    });
  }

  /** Batters, bowler and umpires: they stay put whatever the field. */
  private placeMatchFigures() {
    if (this.matchFigures) {
      this.fieldRoot.remove(this.matchFigures);
      disposeObject(this.matchFigures);
    }
    const group = new THREE.Group();
    const side = this.handedness === "right" ? 1 : -1;

    const striker = this.personGroup("#1f4f9a", "#1f4f9a");
    striker.name = "striker";
    striker.position.set(-0.35 * side, 0, PITCH_HALF - POPPING_CREASE_GAP + 0.3);
    striker.rotation.y = side * Math.PI / 2;
    const bat = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.85, 0.05),
      new THREE.MeshStandardMaterial({ color: "#e2c690" }),
    );
    bat.position.set(0.25, 0.55, 0.15);
    bat.rotation.z = 0.25;
    striker.add(bat);

    const nonStriker = this.personGroup("#1f4f9a", "#1f4f9a");
    nonStriker.position.set(1.5 * side, 0, -PITCH_HALF + POPPING_CREASE_GAP);

    const bowler = this.personGroup("#f4f6f8", "#f4f6f8");
    bowler.position.set(0.9 * side, 0, -PITCH_HALF - 6);

    const umpire = this.personGroup("#111111", "#2b2b2b", "#f2f2f2");
    umpire.position.set(0, 0, -PITCH_HALF - 1.6);

    const legUmpire = this.personGroup("#111111", "#2b2b2b", "#f2f2f2");
    legUmpire.position.set(-17 * side, 0, PITCH_HALF + 1);
    legUmpire.rotation.y = side * Math.PI / 2;

    group.add(striker, nonStriker, bowler, umpire, legUmpire);
    group.children.forEach((child) => {
      child.position.y = this.heightAt(child.position.x, child.position.z);
    });

    const tag = (text: string, target: THREE.Object3D) => {
      const el = document.createElement("div");
      el.textContent = text;
      Object.assign(el.style, {
        padding: "1px 6px",
        borderRadius: "6px",
        background: "rgba(255,255,255,0.88)",
        color: "#0F2E25",
        fontSize: "10px",
        fontWeight: "700",
        whiteSpace: "nowrap",
      });
      const label = new CSS2DObject(el);
      label.position.set(0, 2.1, 0);
      target.add(label);
    };
    tag(this.handedness === "right" ? "Striker (RH)" : "Striker (LH)", striker);
    tag("Bowler", bowler);
    tag("Umpire", legUmpire);

    this.matchFigures = group;
    this.fieldRoot.add(group);
    this.applyStrikerVisibility();
  }
}

export const supportsWebGL = (): boolean => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
};
