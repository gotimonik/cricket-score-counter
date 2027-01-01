/**
 * The gold trophy at the top of the home page, drawn with three.js.
 * Loaded on its own, after the page: `HomeTrophy.tsx` shows a picture of it
 * until this is ready. An original design; don't model a real trophy.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointLight,
  Quaternion,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

const BALL_HOME = 3.32;
const CONFETTI = 90;
const DUST = 70;
/** Below this many frames a second the drawing gets simpler, then stops. */
const SLOW_FPS = 24;

export interface TrophyOptions {
  /** The first picture is on the screen. */
  onReady?: () => void;
  /** This device can't keep up, or lost its graphics: show the picture. */
  onGiveUp?: () => void;
  phone?: boolean;
}

/** Bright panels in a dark room: what the gold mirrors. */
const makeStudio = (): Scene => {
  const room = new Scene();
  const panel = (w: number, h: number, at: [number, number, number], color: string, power: number) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  room.background = new Color("#6b5426");
  panel(3, 10, [-7, 2, 4], "#fff6dc", 9);
  panel(1.2, 10, [-3.4, 1, 8], "#ffffff", 5);
  panel(4, 9, [8, 1, 2], "#ffe2a0", 6);
  panel(1, 10, [4.5, 1, 7.5], "#ffffff", 8);
  panel(9, 5, [0, 9, 1], "#ffffff", 5);
  panel(3, 9, [-6, 0, -7], "#ffd27a", 5);
  panel(3, 9, [6, 1, -7], "#9fe0c0", 3);
  panel(14, 3, [0, -7, 3], "#e0a040", 2.4);
  return room;
};



/** Smooth line through the given points, for round shapes. */
const smooth = (points: number[][], steps: number) =>
  new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, "centripetal")
    .getPoints(steps)
    .map((p) => new Vector2(Math.max(0, p.x), p.y));

const batShape = () => {
  const s = new Shape();
  s.moveTo(-0.035, 0.42);
  s.lineTo(0.035, 0.42);
  s.lineTo(0.035, 0.16);
  s.quadraticCurveTo(0.085, 0.13, 0.085, 0.08);
  s.lineTo(0.085, -0.34);
  s.quadraticCurveTo(0.07, -0.42, 0, -0.42);
  s.quadraticCurveTo(-0.07, -0.42, -0.085, -0.34);
  s.lineTo(-0.085, 0.08);
  s.quadraticCurveTo(-0.085, 0.13, -0.035, 0.16);
  s.closePath();
  return s;
};

const plateTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#e9c25f";
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = "#3a2604";
    g.font = "900 66px Inter, Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    [256, 768].forEach((x) => g.fillText("CHAMPIONS", x, 68, 330));
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

export class TrophyScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(28, 1, 0.1, 60);
  private studio: WebGLRenderTarget;
  private trophy = new Group();
  private ball = new Group();
  private rings: { mesh: Mesh; material: ShaderMaterial; speed: number }[] = [];
  private dust: Points<BufferGeometry, ShaderMaterial>;
  private confetti: InstancedMesh;
  private bits: { at: Vector3; speed: Vector3; turn: Vector3; angle: Vector3; size: number }[] = [];
  private glow: PointLight;

  private frame = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private disposed = false;
  private wanted = false;

  private spin = 0;
  private speed = 0.55;
  private ballY = 0;
  private ballUp = 0;
  private confettiLife = 0;
  private lean = new Vector2();
  private leanTo = new Vector2();
  private slowFrames = 0;
  private frames = 0;
  private simple = false;

  constructor(private mount: HTMLElement, private options: TrophyOptions = {}) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.phone ? 1.75 : 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%";
    canvas.addEventListener("webglcontextlost", this.giveUp);
    mount.appendChild(canvas);

    const pmrem = new PMREMGenerator(this.renderer);
    const room = makeStudio();
    this.studio = pmrem.fromScene(room, 0.02);
    this.scene.environment = this.studio.texture;
    disposeAll(room);
    pmrem.dispose();

    const key = new DirectionalLight("#fff3d0", 2.2);
    key.position.set(-3, 6, 5);
    this.glow = new PointLight("#ffd36b", 14, 9);
    this.glow.position.set(0, 1.2, 3.2);
    this.scene.add(key, this.glow);

    this.buildTrophy();
    this.buildBall();
    this.buildRings();
    this.dust = this.buildDust();
    this.confetti = this.buildConfetti();
    this.scene.add(this.trophy, this.ball, this.dust, this.confetti);

    this.resize();
    this.pose();
  }

  // ----- shapes -----

  private buildTrophy() {
    const gold = new MeshStandardMaterial({ color: "#f2bd45", metalness: 1, roughness: 0.16, side: DoubleSide });
    const satin = new MeshStandardMaterial({ color: "#e0a52f", metalness: 1, roughness: 0.38, side: DoubleSide });
    const dark = new MeshPhysicalMaterial({ color: "#0c2b21", metalness: 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
    // Flat pieces mirror one spot of the room, often a dark one: a glow of their own.
    const relief = new MeshStandardMaterial({ color: "#ffd873", metalness: 0.7, roughness: 0.4, emissive: "#c98a1c", emissiveIntensity: 0.55 });
    const green = new MeshPhysicalMaterial({ color: "#0b6b45", metalness: 0.2, roughness: 0.25, clearcoat: 1 });
    const add = (geometry: BufferGeometry, material: Material, y = 0) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.y = y;
      this.trophy.add(mesh);
      return mesh;
    };

    // Plinth: two dark steps with gold edges and a gold band with the word on it.
    add(new CylinderGeometry(1.02, 1.1, 0.2, 96), dark, 0.1);
    add(new TorusGeometry(1.03, 0.035, 12, 96).rotateX(Math.PI / 2), gold, 0.21);
    add(new CylinderGeometry(0.86, 0.94, 0.42, 96), dark, 0.42);
    const plate = new MeshStandardMaterial({ map: plateTexture(), metalness: 0.75, roughness: 0.3 });
    const band = add(new CylinderGeometry(0.892, 0.93, 0.25, 96, 1, true), plate, 0.42);
    band.rotation.y = Math.PI / 2;
    add(new TorusGeometry(0.87, 0.035, 12, 96).rotateX(Math.PI / 2), gold, 0.63);

    // Foot and stem.
    add(new LatheGeometry(smooth([[0.8, 0.64], [0.74, 0.72], [0.42, 0.82], [0.2, 0.96], [0.13, 1.1], [0.15, 1.16]], 48), 96), gold);
    add(new SphereGeometry(0.21, 48, 32).scale(1, 0.72, 1), satin, 1.24);
    add(new TorusGeometry(0.2, 0.03, 10, 64).rotateX(Math.PI / 2), gold, 1.24);
    add(new LatheGeometry(smooth([[0.14, 1.34], [0.13, 1.42], [0.24, 1.5], [0.3, 1.52]], 24), 72), gold);

    // The cup. Its lower half has ribs, so the light runs over it as it turns.
    const outside = smooth([[0.1, 1.49], [0.36, 1.53], [0.66, 1.72], [0.8, 2.0], [0.79, 2.3], [0.78, 2.6], [0.86, 2.84], [0.98, 2.96]], 90);
    const inside = smooth([[0.95, 2.95], [0.82, 2.82], [0.74, 2.58], [0.75, 2.2], [0.6, 1.8], [0.001, 1.62]], 40);
    const cup = new LatheGeometry([...outside, ...inside], 240);
    const at = cup.attributes.position as BufferAttribute;
    for (let i = 0; i < at.count; i += 1) {
      const x = at.getX(i);
      const y = at.getY(i);
      const z = at.getZ(i);
      const row = i % (outside.length + inside.length);
      if (row < outside.length && y < 2.12) {
        const strength = Math.min(1, (y - 1.49) / 0.12) * Math.min(1, (2.12 - y) / 0.14);
        const swell = 1 + 0.05 * strength * Math.abs(Math.cos(Math.atan2(z, x) * 12));
        at.setX(i, x * swell);
        at.setZ(i, z * swell);
      }
    }
    cup.computeVertexNormals();
    closeSeam(cup, outside.length + inside.length);
    add(cup, gold);
    add(new TorusGeometry(0.965, 0.045, 16, 120).rotateX(Math.PI / 2), gold, 2.96);
    add(new TorusGeometry(0.79, 0.028, 12, 120).rotateX(Math.PI / 2), satin, 2.16);
    add(new TorusGeometry(0.79, 0.028, 12, 120).rotateX(Math.PI / 2), satin, 2.66);

    // Two handles, thicker in the middle, with a curl at the bottom.
    [1, -1].forEach((side) => {
      const path = new CatmullRomCurve3(
        [[0.78, 2.66], [1.08, 2.82], [1.4, 2.7], [1.46, 2.36], [1.26, 2.02], [0.98, 1.84], [0.74, 1.84]].map(([x, y]) => new Vector3(x * side, y, 0)),
      );
      const tube = new TubeGeometry(path, 72, 0.066, 16);
      add(tube, gold);
      const knob = add(new SphereGeometry(0.1, 24, 18), gold, 2.76);
      knob.position.x = 1.34 * side;
    });

    // Badge on both sides: crossed bats and a ball on green enamel.
    [0, Math.PI].forEach((turn) => {
      const badge = new Group();
      const disc = new Mesh(new CylinderGeometry(0.33, 0.33, 0.06, 64).rotateX(Math.PI / 2), green);
      const edge = new Mesh(new TorusGeometry(0.335, 0.036, 14, 72), gold);
      edge.position.z = 0.03;
      badge.add(disc, edge);
      [1, -1].forEach((side) => {
        const bat = new Mesh(new ExtrudeGeometry(batShape(), { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }), relief);
        bat.scale.setScalar(0.62);
        bat.rotation.z = (Math.PI / 4.4) * side;
        bat.position.set(0, 0.02, side > 0 ? 0.035 : 0.055);
        badge.add(bat);
      });
      const dot = new Mesh(new SphereGeometry(0.055, 20, 16), new MeshPhysicalMaterial({ color: "#c3161c", roughness: 0.3, clearcoat: 1 }));
      dot.position.set(0, -0.22, 0.05);
      badge.add(dot);
      const holder = new Group();
      badge.position.set(0, 2.41, 0.79);
      holder.add(badge);
      holder.rotation.y = turn;
      this.trophy.add(holder);
    });
  }

  private buildBall() {
    const leather = new MeshPhysicalMaterial({ color: "#8f0a10", roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.3 });
    const thread = new MeshStandardMaterial({ color: "#fff1d2", roughness: 0.7 });
    this.ball.add(new Mesh(new SphereGeometry(0.42, 64, 48), leather));
    this.ball.add(new Mesh(new TorusGeometry(0.42, 0.014, 8, 96), thread));
    const count = 44;
    const stitches = new InstancedMesh(new BoxGeometry(0.012, 0.04, 0.05), thread, count * 2);
    const helper = new Object3D();
    for (let i = 0; i < count; i += 1) {
      [1, -1].forEach((side, s) => {
        const angle = (i / count) * Math.PI * 2;
        const tilt = 0.12 * side;
        helper.position.set(Math.cos(angle) * Math.cos(tilt), Math.sin(angle) * Math.cos(tilt), Math.sin(tilt)).multiplyScalar(0.421);
        helper.lookAt(0, 0, 0);
        helper.rotateZ(angle);
        helper.updateMatrix();
        stitches.setMatrixAt(i * 2 + s, helper.matrix);
      });
    }
    this.ball.add(stitches);
  }

  /** Streaks of light that run around the cup. */
  private buildRings() {
    const make = (radius: number, y: number, tilt: [number, number], color: string, speed: number) => {
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uColor: { value: new Color(color) } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "varying vec2 vUv; uniform float uTime; uniform vec3 uColor; void main(){ float t = fract(vUv.x - uTime); float a = pow(t, 5.0); float head = smoothstep(0.985, 1.0, t); gl_FragColor = vec4(uColor * (a + head * 2.0), a); }",
      });
      const mesh = new Mesh(new TorusGeometry(radius, 0.024, 8, 200).rotateX(Math.PI / 2), material);
      mesh.position.y = y;
      mesh.rotation.set(tilt[0], 0, tilt[1]);
      this.rings.push({ mesh, material, speed });
      this.scene.add(mesh);
    };
    make(1.72, 2.2, [0.22, 0.34], "#ffd977", 0.24);
    make(1.62, 2.0, [-0.12, -0.42], "#7dffc4", -0.17);
    make(1.4, 0.06, [0, 0], "#ffd977", 0.12);
  }

  private buildDust() {
    const place = new Float32Array(DUST * 3);
    const seed = new Float32Array(DUST);
    for (let i = 0; i < DUST; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const r = 0.9 + Math.random() * 1.3;
      place.set([Math.cos(angle) * r, Math.random() * 4.6, Math.sin(angle) * r], i * 3);
      seed[i] = Math.random();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(place, 3));
    geometry.setAttribute("seed", new BufferAttribute(seed, 1));
    return new Points(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
        vertexShader:
          "attribute float seed; uniform float uTime; uniform float uScale; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + uTime * (0.12 + seed * 0.22), 4.6); p.x += sin(uTime * 0.6 + seed * 20.0) * 0.12; vA = (0.35 + 0.65 * abs(sin(uTime * (1.0 + seed * 2.0) + seed * 30.0))) * smoothstep(0.0, 0.5, p.y) * smoothstep(4.6, 3.6, p.y); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uScale * (0.035 + 0.05 * seed) / -mv.z; gl_Position = projectionMatrix * mv; }",
        fragmentShader:
          "varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA; gl_FragColor = vec4(vec3(1.0, 0.84, 0.45) * 1.4, a); }",
      }),
    );
  }

  private buildConfetti() {
    const mesh = new InstancedMesh(new PlaneGeometry(0.09, 0.055), new MeshStandardMaterial({ side: DoubleSide, metalness: 0.5, roughness: 0.35, transparent: true }), CONFETTI);
    const colors = ["#ffd766", "#ffffff", "#f2b632", "#37c98a", "#e0393e"].map((c) => new Color(c));
    for (let i = 0; i < CONFETTI; i += 1) {
      mesh.setColorAt(i, colors[i % colors.length]);
      this.bits.push({ at: new Vector3(), speed: new Vector3(), turn: new Vector3(), angle: new Vector3(), size: 1 });
    }
    mesh.visible = false;
    mesh.frustumCulled = false;
    return mesh;
  }

  // ----- what the page can ask for -----

  /** Run only while it can be seen. */
  setActive(on: boolean) {
    this.wanted = on;
    if (on && !this.running && !this.disposed) {
      this.running = true;
      this.last = 0;
      this.frame = requestAnimationFrame(this.tick);
    } else if (!on) {
      this.running = false;
      cancelAnimationFrame(this.frame);
    }
  }

  /** A fast turn, the ball jumps out of the cup, and confetti. */
  celebrate() {
    this.speed = Math.min(this.speed + 11, 13);
    this.ballUp = Math.max(this.ballUp, 3.6);
    this.confettiLife = 1;
    this.bits.forEach((bit) => {
      const angle = Math.random() * Math.PI * 2;
      const out = 0.4 + Math.random() * 1.5;
      bit.at.set(Math.cos(angle) * 0.4, 2.9, Math.sin(angle) * 0.4);
      bit.speed.set(Math.cos(angle) * out, 1.6 + Math.random() * 2, Math.sin(angle) * out);
      bit.turn.set(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 9 - 4.5);
      bit.angle.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      bit.size = 0.7 + Math.random() * 0.8;
    });
    this.confetti.visible = true;
  }

  /** Turned by hand: how far the finger moved, in pixels. */
  drag(dx: number) {
    this.spin += dx * 0.011;
    this.speed = Math.max(-9, Math.min(9, dx * 0.6));
  }

  /** Where the pointer is, -1 to 1 both ways: the view leans that way. */
  lookAt(x: number, y: number) {
    this.leanTo.set(x, y);
  }

  resize() {
    const width = this.mount.clientWidth || 1;
    const height = this.mount.clientHeight || 1;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Everything stays in view, in a tall box and in a wide one.
    const tall = 2.42 / Math.tan((this.camera.fov * Math.PI) / 360);
    const wide = 1.86 / Math.tan((this.camera.fov * Math.PI) / 360) / this.camera.aspect;
    this.camera.userData.away = Math.max(tall, wide);
    this.camera.updateProjectionMatrix();
    this.dust.material.uniforms.uScale.value = (height * this.renderer.getPixelRatio()) / Math.tan((this.camera.fov * Math.PI) / 360) / 2;
    if (!this.running) this.draw();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.setActive(false);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.giveUp);
    disposeAll(this.scene);
    this.studio.dispose();
    this.renderer.dispose();
    // Browsers allow only a few of these at a time: give it back now.
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  // ----- every frame -----

  private giveUp = (event?: Event) => {
    event?.preventDefault();
    this.setActive(false);
    this.options.onGiveUp?.();
  };

  private tick = (now: number) => {
    if (!this.running) return;
    const gap = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    this.step(Math.min(gap, 0.05));
    this.draw();
    this.frames += 1;
    if (this.frames === 1) this.options.onReady?.();
    if (this.frames > 10) this.watchSpeed(gap);
    if (this.running && this.wanted) this.frame = requestAnimationFrame(this.tick);
  };

  /** Slow for a while: draw fewer dots; still slow: stop. */
  private watchSpeed(gap: number) {
    // One very slow picture counts for all those it kept from being drawn
    // (coming back to the page starts with a gap of 0: see setActive).
    this.slowFrames = Math.max(0, this.slowFrames + (gap > 1 / SLOW_FPS ? Math.min(Math.ceil(gap * SLOW_FPS), 20) : -1));
    if (this.slowFrames < 25) return;
    this.slowFrames = 0;
    if (this.simple) {
      this.giveUp();
      return;
    }
    this.simple = true;
    this.renderer.setPixelRatio(1);
    this.dust.visible = false;
    this.resize();
  }

  private step(dt: number) {
    this.time += dt;
    this.spin += this.speed * dt;
    const rest = 0.55;
    this.speed += (rest - this.speed) * Math.min(1, dt * 1.7);

    this.ballUp -= 9.4 * dt;
    this.ballY += this.ballUp * dt;
    if (this.ballY < 0) {
      this.ballY = 0;
      this.ballUp = this.ballUp < -1 ? -this.ballUp * 0.45 : 0;
    }

    this.lean.lerp(this.leanTo, Math.min(1, dt * 5));

    if (this.confettiLife > 0) {
      this.confettiLife = Math.max(0, this.confettiLife - dt / 3.4);
      const matrix = new Matrix4();
      const turn = new Quaternion();
      const euler = new Euler();
      const size = new Vector3();
      this.bits.forEach((bit, i) => {
        bit.speed.y -= 3.6 * dt;
        bit.speed.multiplyScalar(1 - 0.9 * dt);
        bit.at.addScaledVector(bit.speed, dt);
        bit.angle.addScaledVector(bit.turn, dt);
        turn.setFromEuler(euler.set(bit.angle.x, bit.angle.y, bit.angle.z));
        matrix.compose(bit.at, turn, size.setScalar(bit.size));
        this.confetti.setMatrixAt(i, matrix);
      });
      this.confetti.instanceMatrix.needsUpdate = true;
      (this.confetti.material as MeshStandardMaterial).opacity = Math.min(1, this.confettiLife * 3);
      this.confetti.visible = this.confettiLife > 0;
    }
    this.pose();
  }

  private pose() {
    this.trophy.rotation.y = this.spin;
    // Always a little off the cup, so it seems to float.
    this.ball.position.y = BALL_HOME + this.ballY + Math.sin(this.time * 1.6) * 0.035;
    this.ball.rotation.set(0.5 + this.time * 0.7, this.time * 0.9, 0.35);
    this.rings.forEach(({ material, speed }) => {
      material.uniforms.uTime.value = 0.12 + this.time * speed;
    });
    this.dust.material.uniforms.uTime.value = this.time;
    // The room turns slowly as well: highlights slide over the gold.
    this.scene.environmentRotation.y = Math.sin(this.time * 0.5) * 0.7;
    this.glow.position.x = Math.sin(this.time * 0.9) * 2.4;

    const away = this.camera.userData.away as number;
    const side = this.lean.x * 0.38;
    this.camera.position.set(Math.sin(side) * away, 2.75 - this.lean.y * 1.1, Math.cos(side) * away);
    this.camera.lookAt(0, 1.98, 0);
  }

  private draw() {
    this.pose();
    this.renderer.render(this.scene, this.camera);
  }
}

/** The first and last lines of a turned shape meet: give them one normal. */
const closeSeam = (geometry: BufferGeometry, rows: number) => {
  const normal = geometry.attributes.normal as BufferAttribute;
  const last = normal.count - rows;
  const a = new Vector3();
  const b = new Vector3();
  for (let i = 0; i < rows; i += 1) {
    a.fromBufferAttribute(normal, i);
    b.fromBufferAttribute(normal, last + i);
    a.add(b).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(last + i, a.x, a.y, a.z);
  }
};

const disposeAll = (root: Object3D) => {
  root.traverse((item) => {
    const mesh = item as Mesh;
    mesh.geometry?.dispose();
    ([] as (Material | undefined)[]).concat(mesh.material).forEach((material) => {
      (material as MeshStandardMaterial | undefined)?.map?.dispose();
      material?.dispose();
    });
    if (item instanceof InstancedMesh) item.dispose();
  });
};
