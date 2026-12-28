// The stadium tour: camera, day and night, walking and the plan. The model
// itself comes from stadiumModel.ts or groundModel.ts. Kept outside React, like GroundScene.ts.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { StadiumParts } from "./stadiumParts";

export type StadiumMode = "model" | "walk" | "plan";
export type StadiumSpot = "overview" | "entrance" | "pitch" | "pavilion" | "seat";
export type WalkSpot = "tunnel" | "middle" | "stands";
export type StadiumPart = "lights" | "roof" | "screens" | "crowd";

interface Options {
  /** Builds the ground. `phone`: with less in it. */
  build: (phone: boolean) => StadiumParts;
  phone?: boolean;
  still?: boolean;
  /** Where the walker is: metres from the middle, and the way they look. */
  onWalk?: (x: number, z: number, heading: number) => void;
}

const EYE = 1.7;
const WALK_SPEED = 6.5;
const RUN_SPEED = 13;
const LAMP_OFF = new THREE.Color("#8e8b84");
const LAMP_ON = new THREE.Color("#fffaf0");

const smooth = (n: number) => {
  const c = Math.min(Math.max(n, 0), 1);
  return c * c * (3 - 2 * c);
};

export class StadiumScene {
  private container: HTMLElement;
  private options: Options;
  private renderer: THREE.WebGLRenderer;
  private labels = new CSS2DRenderer();
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 1, 5200);
  private controls: OrbitControls;
  private parts: StadiumParts;
  private planLabels: CSS2DObject[] = [];
  private sky: THREE.ShaderMaterial;
  private sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  private air = new THREE.HemisphereLight("#eef3fb", "#cdbfa8", 1.7);
  private beams: THREE.SpotLight[] = [];
  private mode: StadiumMode = "model";
  private spot: StadiumSpot = "overview";
  private wants = { lights: false, roof: true, screens: true, crowd: false };
  private night = 0;
  private trip: {
    began: number; time: number; lift: number;
    from: THREE.Vector3; to: THREE.Vector3; fromAt: THREE.Vector3; toAt: THREE.Vector3;
  } | null = null;
  private walker = { x: 0, z: 0, yaw: Math.PI, pitch: 0, y: EYE, step: 0 };
  private keys: { [code: string]: boolean } = {};
  private stick = { x: 0, y: 0 };
  private look: { id: number; x: number; y: number } | null = null;
  private frame = 0;
  private active = false;
  private last = 0;
  private slow = { frames: 0, time: 0 };
  private ratio: number;
  private watcher: ResizeObserver;

  constructor(container: HTMLElement, options: Options) {
    this.container = container;
    this.options = options;
    const phone = !!options.phone;

    this.ratio = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Nothing that casts a shadow moves: drawn again only when a part changes.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    const canvas = this.renderer.domElement;
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    container.appendChild(canvas);
    Object.assign(this.labels.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
    container.appendChild(this.labels.domElement);

    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { night: { value: 0 } },
      vertexShader: "varying vec3 way; void main(){ way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        varying vec3 way; uniform float night;
        void main(){
          float h = clamp(normalize(way).y, 0.0, 1.0);
          vec3 day = mix(vec3(0.925, 0.890, 0.835), vec3(0.58, 0.745, 0.88), smoothstep(0.02, 0.6, h));
          vec3 dark = mix(vec3(0.105, 0.135, 0.205), vec3(0.018, 0.03, 0.075), smoothstep(0.0, 0.5, h));
          gl_FragColor = vec4(mix(day, dark, night), 1.0);
        }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 24), this.sky));
    // The table the model stands on: only its shadow is seen.
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ opacity: 0.24 }),
    );
    table.position.y = -11;
    table.receiveShadow = true;
    this.scene.add(table);

    this.parts = options.build(phone);
    const { sun, reach, beamAt } = this.parts;
    const spread = Math.max(330, reach.x * 1.35);
    this.sun.position.set(Math.sin(sun) * spread * 0.95, spread, -Math.cos(sun) * spread * 0.95);
    this.sun.castShadow = true;
    const map = phone ? 2048 : 4096;
    this.sun.shadow.mapSize.set(map, map);
    Object.assign(this.sun.shadow.camera, { left: -spread, right: spread, top: spread, bottom: -spread, near: 60, far: spread * 2.8 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.5;
    this.scene.add(this.sun, this.air);

    // The roof lamps, as a few wide beams.
    const count = phone ? 2 : 4;
    for (let i = 0; i < count; i += 1) {
      const p = beamAt(((i + 0.5) / count) * Math.PI * 2);
      const beam = new THREE.SpotLight("#fff6e4", 0, 265, 1.25, 0.7, 0);
      beam.position.set(p.x, 49, p.z);
      beam.target.position.set(-p.x * 0.25, 0, -p.z * 0.25);
      this.beams.push(beam);
      this.scene.add(beam, beam.target);
    }

    this.scene.add(this.parts.root);
    this.parts.labels.forEach(([words, x, z]) => {
      const el = document.createElement("div");
      el.textContent = words;
      Object.assign(el.style, {
        padding: "4px 10px", borderRadius: "999px", background: "rgba(10,31,26,0.9)", color: "#ffffff",
        fontWeight: "700", fontSize: "12px", fontFamily: "inherit", whiteSpace: "nowrap",
      });
      const label = new CSS2DObject(el);
      label.position.set(x, 3, z);
      label.visible = false;
      this.planLabels.push(label);
      this.scene.add(label);
    });

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 0.5;
    this.controls.addEventListener("start", this.touched);

    canvas.addEventListener("pointerdown", this.lookStart);
    canvas.addEventListener("pointermove", this.lookMove);
    canvas.addEventListener("pointerup", this.lookEnd);
    canvas.addEventListener("pointercancel", this.lookEnd);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.letGo);

    this.watcher = new ResizeObserver(() => {
      this.resize();
      if (this.active) this.draw();
    });
    this.watcher.observe(container);
    this.resize();
    this.applyLight();
    this.goTo("overview", true);
  }

  // -------------------------------------------------------------- from React

  /** Draws only while someone can see it. */
  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    cancelAnimationFrame(this.frame);
    this.letGo();
    if (!on) return;
    this.last = performance.now();
    this.slow = { frames: 0, time: 0 };
    const tick = (now: number) => {
      if (!this.active) return;
      this.frame = requestAnimationFrame(tick);
      const past = now - this.last;
      this.last = now;
      this.update(Math.min(past / 1000, 0.1), now);
      this.keepUp(past);
    };
    this.frame = requestAnimationFrame(tick);
  }

  setPart(part: StadiumPart, on: boolean) {
    this.wants[part] = on;
    this.applyParts();
  }

  setMode(mode: StadiumMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.trip = null;
    this.letGo();
    this.controls.enabled = mode === "model";
    this.controls.autoRotate = false;
    this.planLabels.forEach((label) => {
      label.visible = mode === "plan";
    });
    // Labels are placed only while in Plan, so take the whole layer away outside it.
    this.labels.domElement.style.display = mode === "plan" ? "block" : "none";
    // Close up needs a nearer start, far away a sharper depth.
    this.camera.near = mode === "walk" ? 0.12 : 1;
    this.applyParts();
    this.resize();
    if (mode === "walk") this.walkTo("tunnel");
    else if (mode === "plan") this.placePlan();
    else this.goTo("overview", true);
  }

  goTo(spot: StadiumSpot, instant = false) {
    this.spot = spot;
    const { from, at } = this.parts.views[spot];
    const target = new THREE.Vector3(...at);
    const place = new THREE.Vector3(...from);
    // A tall phone screen sees less from side to side: stand further back.
    if (spot === "overview" || spot === "entrance") {
      place.sub(target).multiplyScalar(Math.max(1, Math.min(2.4, 1.36 / this.camera.aspect))).add(target);
    }
    const inside = (p: THREE.Vector3) => Math.hypot(p.x, p.z) < 134 && p.y < 60;
    this.controls.minDistance = 8;
    this.controls.maxDistance = inside(place) ? 95 : 1700;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotate = false;
    if (instant || this.options.still) {
      this.trip = null;
      this.camera.position.copy(place);
      this.controls.target.copy(target);
      this.controls.autoRotate = spot === "overview" && !this.options.still;
      this.controls.update();
      return;
    }
    this.controls.enabled = false;
    // Over the roof, not through the seats.
    const lift = inside(place) !== inside(this.camera.position) ? 95 : 0;
    this.trip = {
      began: performance.now(), time: lift ? 2600 : 1700, lift,
      from: this.camera.position.clone(), to: place,
      fromAt: this.controls.target.clone(), toAt: target,
    };
  }

  walkTo(spot: WalkSpot) {
    const { x, z, yaw, pitch } = this.parts.walk.starts[spot];
    this.walker = { ...this.walker, x, z, yaw, pitch, y: this.parts.walk.floorAt(x, z) + EYE };
    this.placeWalker();
  }

  /** The on-screen stick: -1..1 each way, y forwards. */
  setStick(x: number, y: number) {
    this.stick = { x, y };
  }

  /** The small map in walk mode, drawn once. Gives back how many pixels a metre is on a map `size` wide. */
  drawMap(canvas: HTMLCanvasElement, size: number) {
    const ctx = canvas.getContext("2d");
    const middle = canvas.width / 2;
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.parts.drawMap(ctx, middle, middle / this.parts.mapReach);
    }
    return size / 2 / this.parts.mapReach;
  }

  /** One frame at once, with the lights already settled (pictures, tests). */
  drawNow() {
    this.night = this.wants.lights ? 1 : 0;
    this.applyLight();
    if (this.trip) this.trip.began = -1e9;
    this.update(0, performance.now());
  }

  dispose() {
    this.active = false;
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.controls.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.lookStart);
    canvas.removeEventListener("pointermove", this.lookMove);
    canvas.removeEventListener("pointerup", this.lookEnd);
    canvas.removeEventListener("pointercancel", this.lookEnd);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.letGo);
    this.scene.traverse((item) => {
      const mesh = item as THREE.Mesh;
      if (item instanceof THREE.InstancedMesh) item.dispose();
      mesh.geometry?.dispose?.();
      const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      list.forEach((material) => {
        (material as THREE.MeshLambertMaterial).map?.dispose();
        material.dispose();
      });
    });
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
    this.labels.domElement.remove();
  }

  // -------------------------------------------------------------- every frame

  private update(seconds: number, now: number) {
    const goal = this.wants.lights ? 1 : 0;
    if (this.night !== goal) {
      const change = this.options.still ? 1 : seconds / 2.4;
      this.night = goal ? Math.min(1, this.night + change) : Math.max(0, this.night - change);
      this.applyLight();
    }
    this.parts.ribbon.offset.x = this.options.still ? 0 : (now / 24000) % 1;

    if (this.trip) {
      const { began, time, from, to, fromAt, toAt, lift } = this.trip;
      const n = smooth((now - began) / time);
      this.camera.position.lerpVectors(from, to, n);
      this.camera.position.y += Math.sin(n * Math.PI) * lift;
      this.controls.target.lerpVectors(fromAt, toAt, n);
      if (n >= 1) {
        this.trip = null;
        this.controls.enabled = this.mode === "model";
        this.controls.autoRotate = this.spot === "overview" && !this.options.still;
      }
      this.camera.lookAt(this.controls.target);
    } else if (this.mode === "walk") this.walk(seconds);
    else if (this.mode === "model") this.controls.update();

    this.draw();
  }

  private draw() {
    this.renderer.render(this.scene, this.camera);
    if (this.mode === "plan") this.labels.render(this.scene, this.camera);
  }

  /** A device that draws too slowly gets fewer pixels. */
  private keepUp(past: number) {
    if (past > 400) return;
    this.slow.frames += 1;
    this.slow.time += past;
    if (this.slow.frames < 45) return;
    const average = this.slow.time / this.slow.frames;
    this.slow = { frames: 0, time: 0 };
    if (average > 34 && this.ratio > 0.8) {
      this.ratio = Math.max(0.8, this.ratio * 0.78);
      this.renderer.setPixelRatio(this.ratio);
      this.draw(); // a new size wipes the picture
    }
  }

  private applyParts() {
    const { roof, screens, crowd } = this.parts;
    roof.visible = this.wants.roof && this.mode !== "plan";
    screens.visible = this.wants.screens && this.mode !== "plan";
    crowd.visible = this.wants.crowd;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Dusk first, then the lamps come on one after another round the roof. */
  private applyLight() {
    const n = this.night;
    const dusk = smooth(n / 0.55);
    this.sky.uniforms.night.value = dusk;
    this.sun.color.set("#fff0d6").lerp(new THREE.Color("#7f9bd8"), dusk);
    this.sun.intensity = THREE.MathUtils.lerp(2.5, 0.5, dusk);
    this.air.color.set("#eef3fb").lerp(new THREE.Color("#6f86bd"), dusk);
    this.air.groundColor.set("#cdbfa8").lerp(new THREE.Color("#6a5a48"), dusk);
    this.air.intensity = THREE.MathUtils.lerp(1.75, 1.35, dusk);

    const { lamps, glow, nightGlow, root } = this.parts;
    const lit = Math.max(0, (n - 0.4) / 0.6);
    const shine = glow.geometry.attributes.color as THREE.BufferAttribute;
    const mix = new THREE.Color();
    const strength: number[] = [];
    for (let i = 0; i < lamps.count; i += 1) {
      // Two runs meet on the far side.
      const turn = Math.abs((i / lamps.count) * 2 - 1);
      const on = Math.min(Math.max((lit - turn * 0.8) / 0.2, 0), 1);
      lamps.setColorAt(i, mix.copy(LAMP_OFF).lerp(LAMP_ON, on));
      strength[i] = on;
    }
    const lampOf = glow.userData.lampOf as number[] | undefined;
    for (let i = 0; i < shine.count; i += 1) {
      const on = strength[lampOf ? lampOf[i] ?? 0 : i];
      shine.setXYZ(i, on, on * 0.96, on * 0.86);
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    shine.needsUpdate = true;
    glow.visible = lit > 0;
    const street = root.getObjectByName("streetGlow");
    if (street) street.visible = n > 0.35;
    nightGlow.forEach(({ material, strength }) => {
      material.emissiveIntensity = strength * smooth((n - 0.25) / 0.5);
    });
    const each = (this.options.phone ? 3.6 : 2) * this.parts.beam;
    this.beams.forEach((beam) => {
      beam.intensity = each * smooth(lit);
    });
  }

  private resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.fov = this.mode === "walk" ? (width < height ? 74 : 62) : 42;
    this.camera.updateProjectionMatrix();
    const size = this.renderer.getSize(new THREE.Vector2());
    // Setting a size wipes the picture, even when it is the same one.
    if (size.x !== width || size.y !== height) {
      this.renderer.setSize(width, height);
      this.labels.setSize(width, height);
    }
    if (this.mode === "plan") this.placePlan();
  }

  private placePlan() {
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const { x, z, middle } = this.parts.reach;
    const high = Math.max(z / half, x / (half * this.camera.aspect));
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(0, high, middle + 0.1);
    this.camera.lookAt(0, 0, middle);
    this.spreadLabels((2 * high * half) / this.container.clientHeight, middle);
  }

  /** Moves names apart that would lie over each other, or under the buttons at the top left. */
  private spreadLabels(metre: number, middle: number) {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const high = 28;
    const used = [{ x: 88, y: 60, w: 172, h: 120 }, { x: 64, y: 144, w: 132, h: 48 }];
    const free = (x: number, y: number, w: number) =>
      used.every((u) => Math.abs(u.x - x) * 2 > u.w + w || Math.abs(u.y - y) * 2 > u.h + high);
    this.parts.labels.forEach(([words, lx, lz], i) => {
      const label = this.planLabels[i];
      if (!label) return;
      const w = label.element.offsetWidth || words.length * 7 + 24;
      const x = Math.min(Math.max(width / 2 + lx / metre, w / 2 + 4), width - w / 2 - 4);
      const y = height / 2 + (lz - middle) / metre;
      // The nearest free place.
      let best = { x, y, far: Infinity };
      for (let dx = -80; dx <= 80; dx += 8) {
        for (let dy = -120; dy <= 120; dy += 6) {
          const far = Math.hypot(dx, dy);
          const [px, py] = [x + dx, y + dy];
          if (far >= best.far || px < w / 2 + 4 || px > width - w / 2 - 4 || py < high || py > height - 50) continue;
          if (free(px, py, w)) best = { x: px, y: py, far };
        }
      }
      used.push({ x: best.x, y: best.y, w: w + 4, h: high });
      label.position.set((best.x - width / 2) * metre, 3, (best.y - height / 2) * metre + middle);
    });
  }

  private touched = () => {
    this.controls.autoRotate = false;
  };

  // -------------------------------------------------------------- walking

  private walk(seconds: number) {
    const k = this.keys;
    let side = this.stick.x + (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let ahead = this.stick.y + (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const size = Math.hypot(side, ahead);
    const w = this.walker;
    if (size > 0.05) {
      if (size > 1) {
        side /= size;
        ahead /= size;
      }
      const reach = (k.ShiftLeft || k.ShiftRight ? RUN_SPEED : WALK_SPEED) * seconds;
      const dx = (-Math.sin(w.yaw) * ahead + Math.cos(w.yaw) * side) * reach;
      const dz = (-Math.cos(w.yaw) * ahead - Math.sin(w.yaw) * side) * reach;
      // Something in the way: slide along it.
      [0, 0.5, -0.5, 1, -1, 1.4, -1.4].some((turn) => {
        const slow = Math.cos(turn);
        const x = w.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * slow;
        const z = w.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * slow;
        if (!this.parts.walk.canStand(x, z)) return false;
        w.x = x;
        w.z = z;
        return true;
      });
      w.step += reach;
    }
    const floor = this.parts.walk.floorAt(w.x, w.z) + EYE;
    w.y += (floor - w.y) * Math.min(1, seconds * 9);
    this.placeWalker();
  }

  private placeWalker() {
    const w = this.walker;
    const bob = this.options.still ? 0 : Math.sin(w.step * 2.1) * 0.03;
    this.camera.position.set(w.x, w.y + bob, w.z);
    this.camera.quaternion.setFromEuler(new THREE.Euler(w.pitch, w.yaw, 0, "YXZ"));
    this.options.onWalk?.(w.x, w.z, w.yaw);
  }

  private lookStart = (event: PointerEvent) => {
    if (this.mode !== "walk" || this.look) return;
    this.look = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.renderer.domElement.setPointerCapture?.(event.pointerId);
  };

  private lookMove = (event: PointerEvent) => {
    if (!this.look || event.pointerId !== this.look.id) return;
    const w = this.walker;
    w.yaw += (event.clientX - this.look.x) * 0.0045;
    w.pitch = Math.min(1.2, Math.max(-1.2, w.pitch + (event.clientY - this.look.y) * 0.0038));
    this.look.x = event.clientX;
    this.look.y = event.clientY;
  };

  private lookEnd = (event: PointerEvent) => {
    if (this.look?.id === event.pointerId) this.look = null;
  };

  private keyDown = (event: KeyboardEvent) => {
    if (this.mode !== "walk" || !this.active || event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement | null)?.tagName ?? "")) return;
    if (!/^(Key[WASD]|Arrow|Shift)/.test(event.code)) return;
    this.keys[event.code] = true;
    if (event.code.indexOf("Shift") !== 0) event.preventDefault(); // the page must not scroll
  };

  private keyUp = (event: KeyboardEvent) => {
    this.keys[event.code] = false;
  };

  private letGo = () => {
    this.keys = {};
    this.stick = { x: 0, y: 0 };
    this.look = null;
  };
}

export const hasWebGL = () => {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext("webgl2");
  } catch {
    return false;
  }
};
