/*
 * The sponsor's stage on the ground's big screen: its name in solid metal
 * letters that fly in, sway and turn over a glossy floor. Plain WebGL 2, no
 * library: the name is drawn once as text, turned into a distance field, and
 * every letter is a stack of thin slices of it, so any language works.
 * One unit is one CSS pixel at the depth of the letters.
 */

import type { SponsorLook } from "../../utils/sponsorLooks";

export interface StageName {
  text: string;
  /** Where the name goes, in pixels of the stage: its middle and the room it has. */
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface SponsorStage {
  /** Another name: the letters that are there leave first. */
  show: (name: StageName) => void;
  /** The same name in another place or size (the window changed). */
  resize: (width: number, height: number, name: StageName) => void;
  /** Other colours, at once. */
  colour: (look: StageColours) => void;
  stop: () => void;
}
type StageColours = Pick<SponsorLook, "face" | "side" | "glow" | "hall">;

const FONT = "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SLICES = 44;
const OUT_S = 0.5;
/** Two triangles. */
const CORNERS = [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]];
/** The widest the field of the text gets, in pixels. */
const FIELD_W = 1500;

const LETTER_VS = `#version 300 es
layout(location=0) in vec4 aPos;   // x, y from the letter's middle; slice -1..1; letter
layout(location=1) in vec4 aMid;   // middle of the letter in the block; uv
uniform vec4 uView;                // width, height, distance of the camera, 1 = mirrored
uniform vec4 uBlock;               // x, y, half depth, size of the letters
uniform vec4 uTime;                // since it came, since it leaves (<0: stays), 1 = stand still, letters
uniform float uFloor;
out vec2 vUv; out float vZ; out vec3 vPos; out mat3 vRot; 
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){
  float n=aPos.w, t=uTime.x;
  float k=clamp((t-n*min(.055,1.1/uTime.w))/1.05,0.,1.);
  float q=k-1.; float e=1.+2.4*q*q*q+1.4*q*q;          // comes a little too far, then back
  if(uTime.z>.5) e=1.;
  float turn=(1.-e)*5.6;
  float lap=mod(t-7.5,16.)-n*min(.035,.6/uTime.w);     // once while it is there: a wave of turns
  if(t>7.5&&uTime.z<.5) turn+=6.28318*smoothstep(0.,.95,lap);
  vec3 off=vec3(aMid.x*(1.-e)*1.6, (1.-e)*uView.y*.16*sin(n*2.1), -(1.-e)*uView.z*2.6);
  float tilt=(1.-e)*1.4;
  if(uTime.y>=0.){float o=clamp((uTime.y-n*.008)/${OUT_S.toFixed(2)},0.,1.);o*=o;off+=vec3(aMid.x*o*1.2,sin(n*1.7)*uView.y*.25*o,uView.z*1.02*o);turn+=o*2.6;}
  mat3 own=ry(turn)*rx(tilt);
  float sway=uTime.z>.5?.22:.30*sin(t*.62+.5);
  mat3 all=ry(sway)*rx(uTime.z>.5?0.:.05*sin(t*.47));
  vec3 p=own*vec3(aPos.xy,aPos.z*uBlock.z);
  p=all*(p+vec3(aMid.xy,0.)+off);
  p.xy+=uBlock.xy;
  vRot=all*own; vPos=p; vUv=aMid.zw; vZ=aPos.z;
  if(uView.w>.5) p.y=2.*uFloor-p.y;
  float w=uView.z-p.z;
  float near=uView.z*.04, far=uView.z*8.;
  gl_Position=vec4(p.x*2.*uView.z/uView.x,p.y*2.*uView.z/uView.y,(far+near)/(far-near)*w-2.*far*near/(far-near),w);
}`;
const LETTER_FS = `#version 300 es
precision highp float;
in vec2 vUv; in float vZ; in vec3 vPos; in mat3 vRot;
uniform sampler2D uField; uniform vec4 uView; uniform vec4 uBlock; uniform vec4 uTime; uniform float uFloor; uniform vec3 uField2; // texel x, y; pixels of a letter's edge
out vec4 o;
uniform vec3 uFace,uSide,uGlow;
// What the metal mirrors: a dark hall with bright panels that move past.
vec3 hall(vec3 r,float t){
  float a=atan(r.x,r.z);
  float up=smoothstep(-.25,.75,r.y);
  float panels=pow(.5+.5*sin(a*4.+t*.5),5.)*(.35+up);
  float line=smoothstep(.16,.0,abs(r.y-.10-.06*sin(a*2.)));
  float top=smoothstep(.45,.95,r.y);
  return mix(vec3(.085),uGlow*.1,.5)+mix(vec3(1.),uFace,.3)*(panels*1.15+line*.55+top*1.1)+uGlow*.3*smoothstep(0.,-.8,r.y);
}
void main(){
  float d=texture(uField,vUv).r, bevel=uField2.z;
  float z=abs(vZ), start=.62;
  float k=clamp((z-start)/(1.-start),0.,1.);
  float inset=bevel*(1.-sqrt(max(1.-k*k,0.)));
  float edge=d-inset, aa=max(fwidth(d),.0001);
  float cover=clamp(edge/aa+.5,0.,1.);
  if(cover<.02) discard;
  vec2 s=uField2.xy*1.6;
  vec2 g=vec2(texture(uField,vUv+vec2(s.x,0.)).r-texture(uField,vUv-vec2(s.x,0.)).r,texture(uField,vUv-vec2(0.,s.y)).r-texture(uField,vUv+vec2(0.,s.y)).r);
  g=length(g)>1e-4?normalize(g):vec2(0.);
  float face=clamp(d/bevel,0.,1.);
  float flatness=smoothstep(.86,1.,z)*smoothstep(0.,1.,face);
  vec3 nrm=normalize(vec3(-g*(1.-flatness*.94),sign(vZ)*(.02+flatness*1.6)));
  nrm=normalize(vRot*nrm);
  vec3 eye=normalize(vec3(0.,0.,uView.z)-vPos);
  vec3 r=reflect(-eye,nrm);
  vec3 gold=mix(uSide,uFace,flatness);
  float tall=clamp((vPos.y-uBlock.y)/uBlock.w*.5+.5,0.,1.);
  vec3 c=gold*hall(r,uTime.x)*1.12;
  c+=gold*flatness*(.30+.36*tall)*max(nrm.z,0.);
  c+=gold*pow(max(dot(nrm,normalize(vec3(-.4,.8,.6))),0.),3.)*.55;
  // Light that runs over the name.
  float at=vPos.x+vPos.y*.45, run=(fract(uTime.x*.17-.18)*2.6-1.3)*uView.x*.6;
  c+=mix(vec3(1.),uFace,.35)*exp(-pow((at-run)/(uView.x*.022),2.))*(.25+flatness*.75)*.9;
  c+=mix(vec3(1.),uFace,.2)*pow(max(dot(r,normalize(vec3(.35,.55,.75))),0.),60.)*1.3;
  c=c/(1.+max(c-.75,0.)*.55);
  if(uView.w>.5){
    float down=(vPos.y-uFloor)/(uView.y*.34);
    o=vec4(c*vec3(.9,.95,.9),cover*.42*pow(clamp(1.-down,0.,1.),1.6)); o.rgb*=o.a;
  } else o=vec4(c,cover);
}`;
const HALL_VS = `#version 300 es
layout(location=0) in vec4 aPos; void main(){gl_Position=vec4(aPos.xy,.9999,1.);}`;
const HALL_FS = `#version 300 es
precision highp float;
uniform vec4 uView; uniform float uFloor; uniform vec4 uTime; uniform vec4 uBlock; uniform vec2 uPixels; uniform vec3 uGlow,uHall;
out vec4 o;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  vec2 p=(gl_FragCoord.xy/uPixels-.5)*uView.xy; float H=uView.y, W=uView.x, t=uTime.x+20.;
  vec2 q=(p-uBlock.xy)/H;
  vec3 c=(uHall+.08)*mix(.022,.125,smoothstep(-.5,.45,p.y/H));
  c+=uGlow*uGlow*.40*exp(-dot(q*vec2(.85,1.5),q*vec2(.85,1.5))*4.2)*.62;
  // Floodlights high above, their beams moving slowly.
  for(int i=0;i<6;i++){
    float f=float(i); vec2 from=vec2((f-2.5)/2.5*W*.52,H*.66);
    float a=-(f-2.5)*.17+.20*sin(t*.33+f*1.9); vec2 v=p-from; float l=length(v)/H;
    float off=abs(atan(v.x,-v.y)-a);
    c+=mix(mix(vec3(1.),uGlow,.6),mix(vec3(1.),uHall,.85)*1.35,.35+.65*h(f+2.))*(exp(-off*off*260.)*.30+exp(-off*off*2600.)*.16)*exp(-l*1.35);
  }
  // Far lights, out of focus.
  for(int i=0;i<22;i++){
    float f=float(i); vec2 at=vec2((h(f)-.5)*W*1.06,H*(.02+h(f+9.)*.34)); float s=H*(.010+h(f+5.)*.024);
    float l=length(p-at); c+=mix(uGlow,vec3(1.),.12)*smoothstep(s,s*.72,l)*(.05+.07*(.5+.5*sin(t*(.6+h(f)*1.4)+f*3.)));
  }
  // The floor: dark glass with gold rings of light around the name.
  if(p.y<0.){
    float s=uFloor/p.y; vec2 w=vec2(p.x*s-uBlock.x,(uView.z-uView.z*s)*1.);
    float r=length(w)/H, a=atan(w.y,w.x);
    float seen=smoothstep(0.,-H*.10,p.y);
    vec3 g=(uHall+.12)*mix(.018,.045,exp(-r*1.2));
    g+=uGlow*uGlow*.85*exp(-r*r*1.7)*.26;
    float px=fwidth(r)+.0025;
    g+=uGlow*(exp(-pow((r-.62)/(px*1.6),2.))*.8+exp(-pow((r-.62)/.05,2.))*.16);
    g+=uGlow*exp(-pow((r-.80)/(px*2.4),2.))*.75*smoothstep(.35,.5,abs(fract(a*24./6.28318+t*.35)-.5)*1.6);
    g+=uGlow*exp(-pow((r-1.12)/(px*1.6),2.))*.35;
    // A ring of light that runs outwards when the letters have landed.
    float hit=uTime.x-1.15; if(hit>0.&&hit<2.2&&uTime.z<.5) g+=mix(uGlow,vec3(1.),.15)*exp(-pow((r-.25-hit*1.5)/.05,2.))*(1.-hit/2.2)*.9;
    c=mix(c,g,seen);
  }
  c*=1.-.55*smoothstep(.35,.85,length(p/uView.xy));
  c+=(h(dot(gl_FragCoord.xy,vec2(.129,.782)))-.5)/255.;
  o=vec4(c,1.);
}`;
const DUST_VS = `#version 300 es
layout(location=0) in vec4 aPos; uniform vec4 uView; uniform vec4 uTime; uniform vec2 uPixels; out float vA;
void main(){
  float t=uTime.x+30.; vec3 p=vec3((aPos.x-.5)*uView.x*1.5,(fract(aPos.y+t*(.012+.03*aPos.w))-.5)*uView.y*1.15,(aPos.z-.6)*uView.z*.9);
  p.x+=sin(t*(.3+aPos.w)+aPos.y*20.)*uView.x*.02;
  float w=uView.z-p.z; gl_Position=vec4(p.x*2.*uView.z/uView.x,p.y*2.*uView.z/uView.y,0.,w);
  gl_PointSize=uPixels.y*(.0035+.007*aPos.w*aPos.w)*uView.z/w; vA=.25+.75*pow(.5+.5*sin(t*(1.+3.*aPos.w)+aPos.x*40.),4.);
}`;
const DUST_FS = `#version 300 es
precision highp float; in float vA; uniform vec3 uGlow; out vec4 o;
void main(){float l=length(gl_PointCoord-.5)*2.; float a=(exp(-l*l*5.)*.5+smoothstep(.35,.0,l)*.7)*vA*step(l,1.); o=vec4(mix(uGlow,vec3(1.),.12)*a,0.);}`;

// ---- The name as a distance field ------------------------------------------
/** Squared distances along one line (Felzenszwalb and Huttenlocher). */
const line = (grid: Float64Array, start: number, step: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array) => {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  f[0] = grid[start];
  for (let q = 1, k = 0; q < n; q++) {
    f[q] = grid[start + q * step];
    let s = 0;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    grid[start + q * step] = f[r] + (q - r) * (q - r);
  }
};
const distances = (grid: Float64Array, w: number, h: number) => {
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const v = new Uint16Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) line(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) line(grid, y * w, 1, w, f, v, z);
};

/** The words on so many lines that they get as big as the room allows. */
export const bestLines = (text: string, measure: (line: string) => number, width: number, height: number, leading = 1.12): { lines: string[]; size: number } => {
  const words = text.split(/\s+/).filter(Boolean);
  let best = { lines: [text], size: 0 };
  for (let count = 1; count <= Math.min(words.length, 4); count++) {
    // The narrowest width that needs no more lines than this.
    const widths = words.flatMap((_, i) => words.slice(i).map((__, j) => measure(words.slice(i, i + j + 1).join(" ")))).sort((a, b) => a - b);
    for (const limit of widths) {
      const lines: string[] = [];
      let now = "";
      for (const word of words) {
        const next = now ? `${now} ${word}` : word;
        if (now && measure(next) > limit) {
          lines.push(now);
          now = word;
        } else now = next;
      }
      lines.push(now);
      if (lines.length > count) continue;
      const size = Math.min(width / Math.max(...lines.map(measure)), height / (lines.length * leading));
      if (size > best.size) best = { lines, size };
      break;
    }
  }
  return best;
};

interface Letters {
  field: Float32Array;
  fieldW: number;
  fieldH: number;
  /** Edge of the letters in pixels of the field. */
  bevel: number;
  verts: Float32Array;
  count: number;
  letters: number;
  size: number;
  height: number;
}

const makeLetters = (name: StageName): Letters | null => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const text = name.text.trim().toLocaleUpperCase();
  const font = (size: number) => `900 ${size}px ${FONT}`;
  ctx.font = font(100);
  const measure = (s: string) => ctx.measureText(s).width / 100;
  const { lines, size } = bestLines(text, measure, name.width, name.height);
  if (!size) return null;
  const leading = 1.12;
  const blockW = Math.max(...lines.map(measure)) * size;
  const blockH = lines.length * leading * size;
  // The field is drawn at its own scale: sharp enough for a wall, quick to make.
  const k = Math.min(FIELD_W / blockW, 2);
  const pad = Math.ceil(size * k * 0.12);
  const w = Math.ceil(blockW * k) + 2 * pad;
  const h = Math.ceil(blockH * k) + 2 * pad;
  canvas.width = w;
  canvas.height = h;
  ctx.font = font(size * k);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  const cells: { x0: number; x1: number; y0: number; y1: number }[] = [];
  lines.forEach((s, row) => {
    const wide = ctx.measureText(s).width;
    const left = (w - wide) / 2;
    const y0 = pad + row * leading * size * k;
    ctx.fillText(s, left, y0 + leading * size * k * 0.5 + size * k * 0.36);
    // Letters that join up or change with their neighbours stay together as a word.
    const simple = /^[\u0020-\u024f\u0370-\u052f]*$/.test(s);
    const parts = simple ? Array.from(s) : s.split(/(\s+)/);
    let before = "";
    parts.forEach((part) => {
      const x0 = left + ctx.measureText(before).width;
      before += part;
      if (part.trim()) cells.push({ x0, x1: left + ctx.measureText(before).width, y0: row ? y0 : 0, y1: row === lines.length - 1 ? h : y0 + leading * size * k });
    });
  });
  const data = ctx.getImageData(0, 0, w, h).data;
  const outer = new Float64Array(w * h);
  const inner = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3] / 255;
    outer[i] = a === 1 ? 0 : a === 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2;
    inner[i] = a === 1 ? 1e20 : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  distances(outer, w, h);
  distances(inner, w, h);
  const field = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) field[i] = Math.sqrt(inner[i]) - Math.sqrt(outer[i]);

  const verts = new Float32Array(cells.length * SLICES * 6 * 8);
  // Front slices first: what they cover isn't painted again.
  for (let s = 0; s < SLICES; s++) {
    // Closer together at the rounded edges.
    const u = 1 - (2 * s) / (SLICES - 1);
    const z = Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.7);
    cells.forEach((c, n) => {
      const grow = pad * 0.25;
      const x0 = c.x0 - (n === 0 ? grow : 0);
      const x1 = c.x1 + (n === cells.length - 1 ? grow : 0);
      const mx = (x0 + x1) / 2;
      const my = (c.y0 + c.y1) / 2;
      CORNERS.forEach(([cx, cy], i) => {
        const x = cx ? x1 : x0;
        const y = cy ? c.y1 : c.y0;
        verts.set([(x - mx) / k, (my - y) / k, z, n, (mx - w / 2) / k, (h / 2 - my) / k, x / w, y / h], ((s * cells.length + n) * 6 + i) * 8);
      });
    });
  }
  return { field, fieldW: w, fieldH: h, bevel: Math.max(size * k * 0.034, 1.5), verts, count: verts.length / 8, letters: cells.length, size, height: blockH };
};

// ---- Drawing ------------------------------------------------------------------
const program = (gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram => {
  const p = gl.createProgram() as WebGLProgram;
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type) as WebGLShader;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
  return p;
};

/** null: this browser can't (the board shows the name as text then). `onLost`: it stopped working. */
export const startSponsorStage = (canvas: HTMLCanvasElement, width: number, height: number, first: StageName, colours: StageColours, onLost: () => void): SponsorStage | null => {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch {
    // none
  }
  if (!gl) return null;
  const g = gl;
  let hall: WebGLProgram;
  let letter: WebGLProgram;
  let dust: WebGLProgram;
  try {
    hall = program(g, HALL_VS, HALL_FS);
    letter = program(g, LETTER_VS, LETTER_FS);
    dust = program(g, DUST_VS, DUST_FS);
  } catch {
    return null;
  }
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? 1 : 0;
  const buffer = (data: Float32Array) => {
    const b = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    return b;
  };
  const full = buffer(new Float32Array([-1, -1, 0, 0, 3, -1, 0, 0, -1, 3, 0, 0]));
  const DUST = 170;
  const specks = buffer(Float32Array.from({ length: DUST * 4 }, (_, i) => Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1));
  const letters = g.createBuffer();
  const field = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, field);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);

  let size = { w: width, h: height };
  let quality = 1;
  let name = first;
  let look = colours;
  let next: StageName | null = null;
  let made: Letters | null = null;
  let came = 0;
  let leaves = 0;
  let stopped = false;
  let frame = 0;

  const fit = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 1920 / size.w, 1.5) * quality;
    canvas.width = Math.max(Math.round(size.w * Math.max(scale, 0.3)), 2);
    canvas.height = Math.max(Math.round(size.h * Math.max(scale, 0.3)), 2);
  };
  const load = (now: StageName) => {
    name = now;
    made = makeLetters(now);
    if (!made) return;
    g.bindBuffer(g.ARRAY_BUFFER, letters);
    g.bufferData(g.ARRAY_BUFFER, made.verts, g.STATIC_DRAW);
    g.bindTexture(g.TEXTURE_2D, field);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texImage2D(g.TEXTURE_2D, 0, g.R16F, made.fieldW, made.fieldH, 0, g.RED, g.FLOAT, made.field);
  };
  const use = (p: WebGLProgram, b: WebGLBuffer | null, stride: number) => {
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 4, g.FLOAT, false, stride, 0);
    if (stride === 32) {
      g.enableVertexAttribArray(1);
      g.vertexAttribPointer(1, 4, g.FLOAT, false, stride, 16);
    } else g.disableVertexAttribArray(1);
  };

  // A computer without a good graphics card draws fewer pixels.
  let slow = 0;
  let last = 0;
  const draw = (ms: number) => {
    if (stopped) return;
    frame = requestAnimationFrame(draw);
    if (last && ms - last < 400) slow = slow * 0.94 + (ms - last) * 0.06;
    last = ms;
    if (slow > 30 && quality > 0.45) {
      quality *= 0.75;
      slow = 16;
      fit();
    }
    if (leaves && ms - leaves > (OUT_S + 0.15) * 1000 && next) {
      load(next);
      next = null;
      leaves = 0;
      came = ms;
    }
    if (!came) came = ms;
    const { w, h } = size;
    const eye = Math.max(h * 1.5, w * 0.8);
    const time = [(ms - came) / 1000, leaves ? (ms - leaves) / 1000 : -1, still, made?.letters ?? 1] as const;
    const block = [name.x - w / 2, h / 2 - name.y, (made?.size ?? 1) * 0.13, Math.max(made?.height ?? 1, 1)] as const;
    // The floor lies just under the name.
    const floor = Math.min(Math.max(block[1] - block[3] / 2 - h * 0.055, -h * 0.36), -h * 0.2);
    const common = (p: WebGLProgram, mirrored = 0) => {
      g.uniform4f(g.getUniformLocation(p, "uView"), w, h, eye, mirrored);
      g.uniform4f(g.getUniformLocation(p, "uTime"), ...time);
      g.uniform4f(g.getUniformLocation(p, "uBlock"), ...block);
      g.uniform1f(g.getUniformLocation(p, "uFloor"), floor);
      g.uniform2f(g.getUniformLocation(p, "uPixels"), canvas.width, canvas.height);
      g.uniform3f(g.getUniformLocation(p, "uFace"), ...look.face);
      g.uniform3f(g.getUniformLocation(p, "uSide"), ...look.side);
      g.uniform3f(g.getUniformLocation(p, "uGlow"), ...look.glow);
      g.uniform3f(g.getUniformLocation(p, "uHall"), ...look.hall);
    };
    g.viewport(0, 0, canvas.width, canvas.height);
    g.depthMask(true);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    use(hall, full, 16);
    common(hall);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (made) {
      g.enable(g.DEPTH_TEST);
      use(letter, letters, 32);
      g.uniform3f(g.getUniformLocation(letter, "uField2"), 1 / made.fieldW, 1 / made.fieldH, made.bevel);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      common(letter, 1);
      g.drawArrays(g.TRIANGLES, 0, made.count);
      g.disable(g.BLEND);
      g.clear(g.DEPTH_BUFFER_BIT);
      g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
      common(letter);
      g.drawArrays(g.TRIANGLES, 0, made.count);
      g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    }
    g.disable(g.DEPTH_TEST);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE);
    use(dust, specks, 16);
    common(dust);
    g.drawArrays(g.POINTS, 0, DUST);
  };
  const lost = (e: Event) => {
    e.preventDefault();
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);
  fit();
  const begin = () => {
    if (stopped) return;
    load(next ?? name);
    next = null;
    frame = requestAnimationFrame(draw);
  };
  // The letters are drawn once, so their font has to be there.
  Promise.race([document.fonts?.load(`900 100px Inter`) ?? Promise.resolve(), new Promise((done) => window.setTimeout(done, 1200))]).then(begin, begin);

  return {
    show: (now) => {
      if (now.text === name.text && !next) return;
      next = now;
      if (!leaves) leaves = performance.now();
    },
    resize: (w, h, now) => {
      size = { w, h };
      fit();
      if (next) next = now;
      else if (made) load(now);
      else name = now;
    },
    colour: (now) => {
      look = now;
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      [full, specks, letters].forEach((b) => g.deleteBuffer(b));
      g.deleteTexture(field);
      [hall, letter, dust].forEach((p) => g.deleteProgram(p));
    },
  };
};
