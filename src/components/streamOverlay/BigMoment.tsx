import React from "react";
import type { SponsorCue } from "../../utils/sponsors";
import Fit from "./Fit";
import { ACCENT, HI, HI_BAR, ON_HI } from "./look";

/**
 * The full-screen animation of a four, six, wicket, drinks break or milestone
 * on the big screen. Every one has its own scene: the ball racing to the
 * rope, the ball over a floodlit stand, the stumps flying, a glass filling
 * up, a gold burst. Drawn with CSS and SVG only, moving nothing but
 * transform and opacity, so it stays smooth on an old laptop at the ground.
 */

export type BigCue = SponsorCue | "milestone";
/** How long a scene takes before the sponsor comes, or it ends. */
export const SCENE_MS = 2800;

const WORDS: Record<SponsorCue, string> = { four: "FOUR", six: "SIX", wicket: "WICKET", drinks: "DRINKS BREAK" };
export const cueWord = (cue: SponsorCue) => WORDS[cue];

/** The same "random" numbers every time, so nothing jumps when the score is drawn again. */
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const list = (n: number) => Array.from({ length: n }, (_, i) => i);

export const SCENE_KEYFRAMES = `
.cscFx svg{position:absolute;inset:0;width:100%;height:100%;display:block}
@keyframes fxTurn{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes fxFade{from{opacity:0}to{opacity:1}}
@keyframes fxFlash{0%{opacity:0}12%{opacity:.65}100%{opacity:0}}
@keyframes fxBeam{0%,100%{transform:rotate(var(--a))}50%{transform:rotate(var(--b))}}
@keyframes fxFloat{0%{opacity:0;transform:translate3d(0,0,0) scale(.6)}20%{opacity:var(--o,.7)}80%{opacity:var(--o,.7)}100%{opacity:0;transform:translate3d(var(--x),var(--y),0) scale(1)}}
@keyframes fxBurst{0%{opacity:0;transform:translate3d(0,0,0) scale(.3)}10%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translate3d(var(--x),var(--y),0) scale(.5)}}
@keyframes fxConfetti{0%{opacity:0;transform:translate3d(0,-12vh,0) rotate(0)}10%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translate3d(var(--x),var(--y),0) rotate(var(--r))}}
@keyframes fxRing{0%{opacity:0;transform:translate(-50%,-50%) scale(.05)}6%{opacity:.9;transform:translate(-50%,-50%) scale(.05)}100%{opacity:0;transform:translate(-50%,-50%) scale(1)}}
@keyframes fxShine{from{transform:translateX(-160%) skewX(-20deg)}to{transform:translateX(560%) skewX(-20deg)}}
@keyframes fxNumber{0%{opacity:0;transform:translate(-50%,-50%) scale(1.7)}25%{opacity:.16}100%{opacity:.1;transform:translate(-50%,-50%) scale(1)}}
@keyframes fxChip{0%{opacity:0;transform:translateY(90%) scale(.9)}70%{opacity:1;transform:translateY(-6%) scale(1.02)}100%{opacity:1;transform:none}}
@keyframes fxFour{0%{opacity:0;transform:translateX(130%) skewX(-28deg)}60%{opacity:1;transform:translateX(-7%) skewX(9deg)}80%{transform:translateX(2%) skewX(-3deg)}100%{opacity:1;transform:none}}
@keyframes fxSix{0%{opacity:0;transform:translateY(-190%) rotate(-14deg) scale(1.25)}52%{opacity:1;transform:translateY(0) scale(1.12,.84)}70%{transform:translateY(-16%) scale(.96,1.06)}86%{transform:translateY(0) scale(1.03,.97)}100%{opacity:1;transform:none}}
@keyframes fxStamp{0%{opacity:0;transform:scale(3.4) rotate(10deg)}55%{opacity:1;transform:scale(.9) rotate(-2deg)}78%{transform:scale(1.05)}100%{opacity:1;transform:none}}
@keyframes fxBob{0%{opacity:0;transform:translateY(120%)}60%{opacity:1;transform:translateY(-14%)}100%{opacity:1;transform:none}}
@keyframes fxGrow{0%{opacity:0;transform:scale(.2)}60%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:none}}
@keyframes fxShake{0%,100%{transform:none}15%{transform:translate(-1.6%,1.1%) rotate(-.5deg)}30%{transform:translate(1.4%,-.9%) rotate(.45deg)}45%{transform:translate(-1%,.7%)}60%{transform:translate(.8%,-.5%)}80%{transform:translate(-.3%,.2%)}}
@keyframes fxRoll{0%{transform:translate(-120px,760px) scale(1.7)}100%{transform:translate(1372px,470px) scale(.8)}}
@keyframes fxGone{to{opacity:0}}
@keyframes fxTrail{0%{stroke-dashoffset:1;opacity:1}70%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
@keyframes fxRope{0%,100%{transform:none}30%{transform:translateX(26px)}60%{transform:translateX(-10px)}80%{transform:translateX(5px)}}
@keyframes fxSpin{to{transform:rotate(1080deg)}}
@keyframes fxLoftX{from{transform:translateX(420px)}to{transform:translateX(1330px)}}
@keyframes fxLoftY{0%{transform:translateY(880px) scale(2.6)}60%{transform:translateY(90px) scale(1)}100%{transform:translateY(190px) scale(.35)}}
@keyframes fxLamp{0%{opacity:0}8%{opacity:1}14%{opacity:.25}22%,100%{opacity:1}}
@keyframes fxTwinkle{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1.2)}}
@keyframes fxBowled{0%{transform:translate(1500px,-160px) scale(4.6)}100%{transform:translate(800px,400px) scale(1)}}
@keyframes fxFly{0%{transform:none}100%{transform:translate(var(--x),var(--y)) rotate(var(--r))}}
@keyframes fxCrack{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes fxFill{from{transform:translateY(100%)}to{transform:translateY(34%)}}
@keyframes fxWave{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes fxOut{to{opacity:0;transform:scale(1.06)}}
@media (prefers-reduced-motion: reduce){.cscFx,.cscFx *{animation-duration:1ms!important;animation-delay:0ms!important;animation-iteration-count:1!important}}
`;

const full: React.CSSProperties = { position: "absolute", inset: 0 };
type Vars = React.CSSProperties & Record<`--${string}`, string>;

/** Slow light beams from above, like floodlights through dust. */
export const Beams: React.FC<{ color?: string; strength?: number }> = ({ color = "255,255,255", strength = 0.16 }) => (
  <div aria-hidden style={{ ...full, overflow: "hidden" }}>
    {list(3).map((i) => (
      <div
        key={i}
        style={{ position: "absolute", top: "-30%", left: `${12 + i * 30}%`, width: "16%", height: "190%", transformOrigin: "50% 0", background: `linear-gradient(180deg, rgba(${color},${strength}) 0%, rgba(${color},0) 75%)`, clipPath: "polygon(42% 0, 58% 0, 100% 100%, 0 100%)", willChange: "transform", "--a": `${-22 + i * 15}deg`, "--b": `${-6 + i * 13}deg`, transform: `rotate(${-22 + i * 15}deg)`, animation: `fxBeam ${7 + i * 1.3}s ${-i * 1.7}s ease-in-out infinite` } as Vars}
      />
    ))}
  </div>
);

/** Soft specks of light drifting up. */
export const Specks: React.FC<{ count?: number; size: number; color?: string }> = ({ count = 26, size, color = HI }) => (
  <div aria-hidden style={{ ...full, overflow: "hidden" }}>
    {list(count).map((i) => {
      const s = size * (0.35 + rnd(i, 1) * 0.9);
      return (
        <span
          key={i}
          style={{ position: "absolute", left: `${rnd(i, 2) * 100}%`, top: `${35 + rnd(i, 3) * 70}%`, width: s, height: s, borderRadius: "50%", background: color, opacity: 0, "--o": String(0.15 + rnd(i, 4) * 0.45), "--x": `${(rnd(i, 5) - 0.5) * size * 12}px`, "--y": `${-size * (10 + rnd(i, 6) * 18)}px`, animation: `fxFloat ${5 + rnd(i, 7) * 6}s ${-rnd(i, 8) * 9}s linear infinite` } as Vars}
        />
      );
    })}
  </div>
);

/** Sparks flying out of one point (percent of the box). */
export const Burst: React.FC<{ x: number; y: number; size: number; wait: number; count?: number; colors: string[]; salt?: number }> = ({ x, y, size, wait, count = 22, colors, salt = 0 }) => (
  <div aria-hidden style={{ position: "absolute", left: `${x}%`, top: `${y}%` }}>
    {list(count).map((i) => {
      const angle = (i / count) * Math.PI * 2 + rnd(i, 11 + salt) * 0.3;
      const far = size * (0.55 + rnd(i, 12 + salt) * 0.55);
      const s = size * (0.05 + rnd(i, 13 + salt) * 0.05);
      return <span key={i} style={{ position: "absolute", width: s, height: s, margin: -s / 2, borderRadius: "50%", background: colors[i % colors.length], opacity: 0, "--x": `${Math.cos(angle) * far}px`, "--y": `${Math.sin(angle) * far + size * 0.18}px`, animation: `fxBurst 1150ms ${wait}ms cubic-bezier(.12,.75,.3,1) both` } as Vars} />;
    })}
  </div>
);

export const Confetti: React.FC<{ width: number; height: number; wait: number; colors: string[]; count?: number }> = ({ width, height, wait, colors, count = 46 }) => {
  const s = Math.min(width, height) * 0.022;
  return (
    <div aria-hidden style={{ ...full, overflow: "hidden" }}>
      {list(count).map((i) => (
        <span
          key={i}
          style={{ position: "absolute", top: 0, left: `${rnd(i, 21) * 100}%`, width: s * (0.5 + rnd(i, 22) * 0.5), height: s * (0.9 + rnd(i, 23)), borderRadius: i % 3 ? 2 : "50%", background: colors[i % colors.length], opacity: 0, "--x": `${(rnd(i, 24) - 0.5) * width * 0.25}px`, "--y": `${height * (0.85 + rnd(i, 25) * 0.3)}px`, "--r": `${(rnd(i, 26) - 0.5) * 1600}deg`, animation: `fxConfetti ${2200 + rnd(i, 27) * 1800}ms ${wait + rnd(i, 28) * 900}ms cubic-bezier(.25,.4,.6,1) both` } as Vars}
        />
      ))}
    </div>
  );
};

const Rings: React.FC<{ x: number; y: number; size: number; wait: number; color: string; line: number }> = ({ x, y, size, wait, color, line }) => (
  <>
    {[0, 160, 320].map((more) => (
      <span key={more} aria-hidden style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: size, height: size, boxSizing: "border-box", borderRadius: "50%", border: `${line}px solid ${color}`, opacity: 0, animation: `fxRing 1100ms ${wait + more}ms cubic-bezier(.15,.7,.3,1) both` }} />
    ))}
  </>
);

/** A cricket ball, 100 units wide around 0,0. */
const Ball: React.FC = () => (
  <g>
    <circle r="50" fill="#c62828" />
    <circle r="50" fill="url(#fxBallShade)" />
    <path d="M-10 -49 Q 14 0 -10 49 M10 -49 Q 34 0 10 49" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="7 6" />
  </g>
);
const BallShade = (
  <radialGradient id="fxBallShade" cx="35%" cy="30%" r="75%">
    <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
    <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
    <stop offset="1" stopColor="#000" stopOpacity="0.55" />
  </radialGradient>
);
const stage = { viewBox: "0 0 1600 900", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true } as const;

/** The ball races over the grass into the rope. */
const FourScene: React.FC = () => (
  <svg {...stage}>
    <defs>
      {BallShade}
      <linearGradient id="fxGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b5a35" /><stop offset="1" stopColor="#1f9a55" /></linearGradient>
      <linearGradient id="fxTrail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#ffe9a8" /></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#fxGrass)" />
    {list(9).map((i) => <polygon key={i} points={`${800 + (i - 4.5) * 90},0 ${800 + (i - 4) * 90},0 ${800 + (i - 4) * 520},900 ${800 + (i - 4.5) * 520},900`} fill="#fff" opacity="0.06" />)}
    <g style={{ animation: "fxRope 620ms 620ms ease-out both" }}>
      <path d="M1330 -40 Q 1500 430 1380 960" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="52" transform="translate(16 14)" />
      <path d="M1330 -40 Q 1500 430 1380 960" fill="none" stroke="#fff" strokeWidth="44" />
      <path d="M1330 -40 Q 1500 430 1380 960" fill="none" stroke="#D9B45A" strokeWidth="44" strokeDasharray="70 70" />
    </g>
    <path d="M-60 770 Q 700 640 1400 480" fill="none" stroke="url(#fxTrail)" strokeWidth="46" strokeLinecap="round" pathLength={1} strokeDasharray="1" style={{ animation: "fxTrail 1000ms cubic-bezier(.3,.5,.6,1) both" }} />
    <g style={{ animation: "fxRoll 640ms cubic-bezier(.3,.5,.7,1) both, fxGone 160ms 700ms both" }}>
      <g style={{ animation: "fxSpin 640ms linear both" }}><Ball /></g>
    </g>
  </svg>
);

/** Out of the ground, under the lights. */
const SixScene: React.FC = () => (
  <svg {...stage}>
    <defs>
      {BallShade}
      <linearGradient id="fxNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a0a2e" /><stop offset="0.6" stopColor="#3b1d73" /><stop offset="1" stopColor="#8a2f7a" /></linearGradient>
      <radialGradient id="fxGlow"><stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.35" stopColor="#ffeec0" stopOpacity="0.35" /><stop offset="1" stopColor="#ffeec0" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#fxNight)" />
    {list(40).map((i) => <circle key={i} cx={rnd(i, 31) * 1600} cy={rnd(i, 32) * 430} r={1.5 + rnd(i, 33) * 2.5} fill="#fff" opacity={0.25 + rnd(i, 34) * 0.6} />)}
    {[130, 470, 1130, 1470].map((x, i) => (
      <g key={x}>
        <rect x={x - 6} y="230" width="12" height="430" fill="#150b2e" />
        <rect x={x - 62} y="170" width="124" height="70" rx="8" fill="#150b2e" />
        <g style={{ animation: `fxLamp 900ms ${i * 90}ms both` }}>
          {[0, 1, 2, 3, 4, 5].map((n) => <circle key={n} cx={x - 40 + (n % 3) * 40} cy={190 + Math.floor(n / 3) * 30} r="10" fill="#fff" />)}
          <circle cx={x} cy="205" r="230" fill="url(#fxGlow)" opacity="0.75" />
        </g>
      </g>
    ))}
    <path d="M0 640 Q 800 480 1600 640 V900 H0 Z" fill="#1a0f38" />
    <path d="M0 720 Q 800 570 1600 720 V900 H0 Z" fill="#120a29" />
    {list(46).map((i) => (
      <circle key={i} cx={rnd(i, 41) * 1600} cy={655 + rnd(i, 42) * 220} r={4 + rnd(i, 43) * 5} fill="#fff" style={{ transformBox: "fill-box", transformOrigin: "center", animation: `fxTwinkle ${420 + rnd(i, 44) * 500}ms ${rnd(i, 45) * 1500}ms ease-in-out 3 both` }} />
    ))}
    {[0, 45, 90, 135].map((wait, i) => (
      <g key={wait} opacity={1 - i * 0.24} style={{ animation: `fxLoftX 1150ms ${wait}ms linear both, fxGone 200ms ${1000 + wait}ms both` }}>
        <g style={{ animation: `fxLoftY 1150ms ${wait}ms cubic-bezier(.2,.7,.45,1) both` }}>
          {i ? <circle r={48 - i * 8} fill="#ffd97a" /> : <g style={{ animation: "fxSpin 1150ms linear both" }}><Ball /></g>}
        </g>
      </g>
    )).reverse()}
  </svg>
);

const HIT = 430;
/** The ball comes in, the stumps go flying. */
const WicketScene: React.FC = () => (
  <svg {...stage}>
    <defs>
      {BallShade}
      <radialGradient id="fxRed" cx="50%" cy="45%" r="75%"><stop offset="0" stopColor="#e53935" /><stop offset="0.55" stopColor="#8e1212" /><stop offset="1" stopColor="#260404" /></radialGradient>
      <linearGradient id="fxWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8a5a2b" /><stop offset="0.45" stopColor="#f3cf94" /><stop offset="1" stopColor="#9c6a35" /></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#fxRed)" />
    <g stroke="#ffd9d0" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.65">
      {["M800 420 L 560 300 L 430 330 L 180 150", "M800 420 L 1010 250 L 1190 280 L 1450 90", "M800 420 L 640 610 L 470 640 L 260 860", "M800 420 L 990 600 L 1160 590 L 1420 830", "M800 420 L 790 210 L 860 90 L 830 -20"].map((d) => (
        <path key={d} d={d} pathLength={1} strokeDasharray="1" style={{ animation: `fxCrack 380ms ${HIT}ms ease-out both` }} />
      ))}
    </g>
    <ellipse cx="800" cy="770" rx="330" ry="34" fill="#000" opacity="0.3" />
    {([[-78, "-430px", "-210px", "-168deg"], [0, "60px", "-520px", "250deg"], [78, "470px", "-160px", "190deg"]] as const).map(([x, dx, dy, r]) => (
      <g key={x} style={{ transformBox: "fill-box", transformOrigin: "50% 80%", "--x": dx, "--y": dy, "--r": r, animation: `fxFly 1300ms ${HIT}ms cubic-bezier(.15,.7,.4,1) both, fxGone 300ms ${HIT + 900}ms both` } as Vars}>
        <rect x={800 + x - 17} y="330" width="34" height="440" rx="15" fill="url(#fxWood)" />
        <rect x={800 + x - 17} y="395" width="34" height="16" fill="#0F2E25" opacity="0.75" />
      </g>
    ))}
    {([[-40, "-300px", "-460px", "-720deg"], [40, "330px", "-430px", "830deg"]] as const).map(([x, dx, dy, r]) => (
      <g key={x} style={{ transformBox: "fill-box", transformOrigin: "center", "--x": dx, "--y": dy, "--r": r, animation: `fxFly 1300ms ${HIT}ms cubic-bezier(.12,.8,.4,1) both, fxGone 300ms ${HIT + 900}ms both` } as Vars}>
        <rect x={800 + x - 40} y="312" width="80" height="18" rx="9" fill="url(#fxWood)" />
      </g>
    ))}
    <g style={{ animation: `fxBowled ${HIT}ms cubic-bezier(.5,.1,.9,.6) both, fxGone 60ms ${HIT}ms both` }}>
      <g style={{ animation: `fxSpin ${HIT}ms linear both` }}><Ball /></g>
    </g>
  </svg>
);

/** The screen fills up like a glass. */
const DrinksScene: React.FC<{ width: number; height: number }> = ({ width, height }) => (
  <>
    <div style={{ ...full, background: "linear-gradient(180deg, #063b4f 0%, #0a6c82 100%)" }} />
    {[["#1fb6c9", 0.55, 0, 5200], ["#46d6df", 0.6, 140, 3900], ["#8ff0ec", 0.75, 260, 3100]].map(([color, opacity, wait, ms], i) => (
      <div key={String(color)} aria-hidden style={{ ...full, animation: `fxFill 1500ms ${wait}ms cubic-bezier(.2,.75,.3,1) both` }}>
        <div style={{ position: "absolute", top: `${i * 7}%`, left: 0, width: "200%", height: "110%", opacity: Number(opacity), animation: `fxWave ${ms}ms linear infinite ${i % 2 ? "reverse" : ""}` }}>
          <svg viewBox="0 0 3200 900" preserveAspectRatio="none">
            <path d={`M0 60 ${list(8).map((n) => `Q ${n * 400 + 100} 0 ${n * 400 + 200} 60 T ${n * 400 + 400} 60`).join(" ")} V900 H0 Z`} fill={String(color)} />
          </svg>
        </div>
      </div>
    ))}
    {list(34).map((i) => {
      const s = Math.min(width, height) * (0.012 + rnd(i, 51) * 0.045);
      return <span key={i} aria-hidden style={{ position: "absolute", left: `${rnd(i, 52) * 100}%`, bottom: `${-6 + rnd(i, 53) * 20}%`, width: s, height: s, boxSizing: "border-box", borderRadius: "50%", border: `${Math.max(s * 0.09, 1.5)}px solid rgba(255,255,255,0.85)`, background: "rgba(255,255,255,0.18)", opacity: 0, "--o": "0.9", "--x": `${(rnd(i, 54) - 0.5) * width * 0.08}px`, "--y": `${-height * (0.6 + rnd(i, 55) * 0.5)}px`, animation: `fxFloat ${1900 + rnd(i, 56) * 1600}ms ${300 + rnd(i, 57) * 1300}ms ease-out infinite` } as Vars} />;
    })}
  </>
);

const GoldScene: React.FC<{ width: number; height: number }> = ({ width, height }) => (
  <>
    <div style={{ ...full, background: ACCENT }} />
    <div aria-hidden style={{ position: "absolute", left: "50%", top: "50%", width: (width + height) * 1.15, height: (width + height) * 1.15, transform: "translate(-50%,-50%)", background: `repeating-conic-gradient(${HI} 0deg 6deg, transparent 6deg 18deg)`, opacity: 0.3, animation: "fxTurn 26s linear infinite" }} />
    <div aria-hidden style={{ ...full, background: "radial-gradient(circle at 50% 48%, rgba(255,240,190,0.55) 0%, rgba(255,240,190,0) 45%)" }} />
  </>
);

/** How a word arrives, when its first letter starts, and its raised edge. */
const TEXT: Record<BigCue, { anim: string; ms: number; from: number; step: number; edge: string; lines: string[] }> = {
  four: { anim: "fxFour", ms: 520, from: 620, step: 80, edge: "#c8932a", lines: ["#ffffff", "#ffe08a", "#D9B45A"] },
  six: { anim: "fxSix", ms: 760, from: 720, step: 130, edge: "#ff9f1c", lines: ["#ffd166", "#ff6fae", "#7be0ff", "#ffffff"] },
  wicket: { anim: "fxStamp", ms: 460, from: 760, step: 75, edge: "#3a0505", lines: ["#ffb199", "#ffffff", "#f3cf94"] },
  drinks: { anim: "fxBob", ms: 700, from: 520, step: 55, edge: "#06495c", lines: ["#ffffff"] },
  milestone: { anim: "fxGrow", ms: 560, from: 260, step: 45, edge: "#a9781d", lines: ["#F6E1A2", "#D9B45A", "#ffffff"] },
};

/** Raised letters without filters or gradients: cheap to move. */
const raised = (px: number, edge: string) => [1, 2, 3, 4, 5].map((n) => `0 ${((px * n) / 5).toFixed(2)}px 0 ${edge}`).concat(`0 ${(px * 1.9).toFixed(2)}px ${(px * 1.6).toFixed(2)}px rgba(0,0,0,0.5)`).join(",");

const BigMoment: React.FC<{ cue: BigCue; word: string; detail?: string; width: number; height: number }> = ({ cue, word, detail = "", width, height }) => {
  const u = Math.min(width / 16, height / 8);
  const t = TEXT[cue];
  const size = u * (cue === "drinks" ? 2.5 : cue === "milestone" ? 3 : cue === "wicket" ? 3.7 : 4.4);
  const landed = t.from + t.step * word.length + t.ms * 0.6;
  let letter = 0;
  return (
    <div className="cscFx" data-testid="big-moment" style={{ ...full, overflow: "hidden", background: "#07170f", color: "#fff" }}>
      <div style={{ ...full, animation: cue === "wicket" ? `fxShake 560ms ${HIT}ms ease-out both` : undefined }}>
        {cue === "four" && <FourScene />}
        {cue === "six" && <SixScene />}
        {cue === "wicket" && <WicketScene />}
        {cue === "drinks" && <DrinksScene width={width} height={height} />}
        {cue === "milestone" && <GoldScene width={width} height={height} />}
      </div>
      {/* Behind the word it gets darker, so white letters stand out on every scene. */}
      {cue !== "milestone" && <div aria-hidden style={{ ...full, background: "radial-gradient(ellipse 75% 60% at 50% 48%, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 100%)", animation: `fxFade 300ms ${t.from - 80}ms both` }} />}
      {(cue === "four" || cue === "six") && (
        <div aria-hidden style={{ position: "absolute", left: "50%", top: "46%", fontSize: height * 1.25, lineHeight: 1, fontWeight: 900, color: "transparent", WebkitTextStroke: `${Math.max(u * 0.06, 2)}px #fff`, opacity: 0, animation: `fxNumber 1900ms ${t.from}ms cubic-bezier(.1,.7,.3,1) both` }}>{cue === "four" ? 4 : 6}</div>
      )}
      {cue === "four" && <><div aria-hidden style={{ ...full, background: "#fff", opacity: 0, animation: "fxFlash 420ms 620ms ease-out both" }} /><Rings x={87} y={52} size={u * 9} wait={620} color="#ffe9a8" line={u * 0.12} /><Burst x={87} y={52} size={u * 5} wait={620} colors={t.lines} /></>}
      {cue === "six" && <><Burst x={18} y={26} size={u * 4.2} wait={900} colors={t.lines} salt={1} /><Burst x={82} y={22} size={u * 4.8} wait={1150} colors={t.lines} salt={2} /><Burst x={60} y={16} size={u * 3.6} wait={1500} colors={t.lines} salt={3} /><Burst x={32} y={14} size={u * 3.8} wait={1800} colors={t.lines} salt={4} /><Confetti width={width} height={height} wait={1000} colors={t.lines} /></>}
      {cue === "wicket" && <><div aria-hidden style={{ ...full, background: "#fff", opacity: 0, animation: `fxFlash 380ms ${HIT}ms ease-out both` }} /><Burst x={50} y={46} size={u * 6} wait={HIT} count={30} colors={t.lines} /><Rings x={50} y={46} size={u * 13} wait={HIT} color="#ffd9d0" line={u * 0.1} /></>}
      {cue === "milestone" && <><Rings x={50} y={48} size={u * 15} wait={120} color={HI} line={u * 0.12} /><Burst x={50} y={48} size={u * 8} wait={300} count={36} colors={t.lines} /><Confetti width={width} height={height} wait={400} colors={["#F6E1A2", "#D9B45A", "#ffffff", "#43cea2"]} /></>}
      <div style={{ ...full, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: u * 0.55, padding: `0 ${u * 0.7}px`, boxSizing: "border-box" }}>
        <div style={{ position: "relative", width: "100%", overflow: "hidden", padding: `${u * 0.3}px 0 ${u * 0.5}px` }}>
          <Fit style={{ width: "100%", textAlign: "center", fontSize: size, lineHeight: 1.05, fontWeight: 900, letterSpacing: "0.02em", textShadow: raised(size * 0.055, t.edge) }}>
            {word.split(" ").map((part, w) => (
              <React.Fragment key={part + String(w)}>
                {w > 0 && " "}
                <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>
                  {part.split("").map((c, i) => {
                    const wait = t.from + t.step * letter++;
                    return <span key={c + String(i)} style={{ display: "inline-block", animation: `${t.anim} ${t.ms}ms ${wait}ms cubic-bezier(.2,.8,.3,1) both` }}>{c}</span>;
                  })}
                </span>
              </React.Fragment>
            ))}
          </Fit>
          <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "24%", background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)", mixBlendMode: "overlay", transform: "translateX(-160%)", animation: `fxShine 850ms ${landed}ms ease-in-out both` }} />
        </div>
        {detail && (
          <div style={{ maxWidth: "92%", animation: `fxChip 480ms ${landed - 120}ms cubic-bezier(.2,.8,.3,1) both` }}>
            <Fit style={{ padding: `${u * 0.16}px ${u * 0.6}px`, borderRadius: u * 2, background: HI_BAR, color: ON_HI, fontSize: u * 0.72, lineHeight: 1.25, fontWeight: 900, boxShadow: "0 10px 34px rgba(0,0,0,0.4)" }}>{detail}</Fit>
          </div>
        )}
      </div>
    </div>
  );
};

export default BigMoment;
