import React from "react";

// A cricket ground seen from behind the bowler (the TV view), drawn in a
// -100..100 box: the batter is at the centre, the boundary has radius 100,
// the keeper is at the top and straight down the ground is at the bottom,
// so a right-hander's off side is on the left. Shared by the shot picker and
// the wagon wheel. Shot coordinates (utils/matchStats.ts ShotPoint: y = 1
// straight, x = 1 a right-hander's off side) are unchanged and map to it as
// svgX = -x * 100, svgY = y * 100 (a 180° turn of the old keeper's-eye view).

export const GROUND_RADIUS = 100;

export const toSvg = (x: number, y: number) => ({ cx: -x * GROUND_RADIUS || 0, cy: y * GROUND_RADIUS || 0 });

/** A four or a six (off the bat) always reaches the boundary. */
export const isBoundaryRuns = (runs: number) => runs === 4 || runs === 6;

/**
 * Where to draw / store a shot: boundaries are pushed out to the rope along
 * the tapped direction; other shots stay where they were tapped.
 */
export const placeShot = <T extends { x: number; y: number }>(shot: T, runs: number): T => {
  if (!isBoundaryRuns(runs)) return shot;
  const dist = Math.hypot(shot.x, shot.y);
  if (!dist) return shot;
  return {
    ...shot,
    x: Math.round((shot.x / dist) * 1000) / 1000 || 0,
    y: Math.round((shot.y / dist) * 1000) / 1000 || 0,
  };
};

/** Converts a pointer position over the ground into a shot point (clamped to the boundary). */
export const pointFromEvent = (
  event: { clientX: number; clientY: number },
  svg: SVGSVGElement,
): { x: number; y: number } | null => {
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return null;
  // The viewBox is -110..110 on both axes.
  const sx = ((event.clientX - rect.left) / rect.width) * 220 - 110;
  const sy = ((event.clientY - rect.top) / rect.height) * 220 - 110;
  let x = -sx / GROUND_RADIUS;
  let y = sy / GROUND_RADIUS;
  const dist = Math.hypot(x, y);
  if (dist < 0.04) return null; // a tap on the batter is no direction at all
  if (dist > 1) {
    x /= dist;
    y /= dist;
  }
  // `|| 0` turns -0 into 0.
  return { x: Math.round(x * 1000) / 1000 || 0, y: Math.round(y * 1000) / 1000 || 0 };
};

interface GroundProps {
  /** Left-handed batter: swaps the Off / Leg labels. Omit to hide side labels. */
  leftHanded?: boolean;
  showSideLabels?: boolean;
  children?: React.ReactNode;
  svgRef?: React.Ref<SVGSVGElement>;
  onPointerDown?: React.PointerEventHandler<SVGSVGElement>;
  ariaLabel: string;
  style?: React.CSSProperties;
}

const labelStyle: React.CSSProperties = {
  fontSize: 8,
  fontWeight: 800,
  letterSpacing: 0.6,
  fill: "rgba(255,255,255,0.85)",
  textTransform: "uppercase",
  pointerEvents: "none",
};

const Ground: React.FC<GroundProps> = ({
  leftHanded = false,
  showSideLabels = true,
  children,
  svgRef,
  onPointerDown,
  ariaLabel,
  style,
}) => {
  const id = React.useId().replace(/:/g, "");
  // TV view: a right-hander's off side is on the left.
  const offOnRight = leftHanded;
  return (
    <svg
      ref={svgRef}
      viewBox="-110 -110 220 220"
      role="img"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      style={{ width: "100%", height: "auto", display: "block", touchAction: "none", ...style }}
    >
      <defs>
        <radialGradient id={`turf-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#3f9a5e" />
          <stop offset="100%" stopColor="#24683f" />
        </radialGradient>
        <clipPath id={`clip-${id}`}>
          <circle r={GROUND_RADIUS} />
        </clipPath>
      </defs>
      <circle r={GROUND_RADIUS + 6} fill="#1b4d31" />
      <circle r={GROUND_RADIUS} fill={`url(#turf-${id})`} />
      {/* Mowing stripes */}
      <g clipPath={`url(#clip-${id})`} opacity={0.08}>
        {[-90, -54, -18, 18, 54, 90].map((x) => (
          <rect key={x} x={x - 9} y={-110} width={18} height={220} fill="#fff" />
        ))}
      </g>
      <circle r={GROUND_RADIUS} fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.9} />
      <circle r={45} fill="none" stroke="#fff" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.45} />
      {/* Pitch: the batter's end at the centre, the bowler's end down the ground */}
      <rect x={-4} y={-3} width={8} height={33} rx={1} fill="#d8c08a" opacity={0.95} />
      <line x1={-5.5} x2={5.5} y1={0} y2={0} stroke="#fff" strokeWidth={0.7} />
      <line x1={-5.5} x2={5.5} y1={27} y2={27} stroke="#fff" strokeWidth={0.7} />
      <text x={0} y={-84} textAnchor="middle" style={labelStyle}>Keeper</text>
      <text x={0} y={91} textAnchor="middle" style={labelStyle}>Straight</text>
      {showSideLabels && (
        <>
          <text x={offOnRight ? 78 : -78} y={3} textAnchor="middle" style={labelStyle}>Off</text>
          <text x={offOnRight ? -78 : 78} y={3} textAnchor="middle" style={labelStyle}>Leg</text>
        </>
      )}
      {children}
    </svg>
  );
};

export default Ground;
