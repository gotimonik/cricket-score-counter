import type React from "react";

const cell: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };

/**
 * Title bar of every broadcast card: the title on a gold tab with a slanted
 * edge (like the team on the score bar), the tournament on the right.
 */
const CardHeader: React.FC<{ title: string; right?: string; background: string; pad: number; height?: number }> = ({
  title,
  right,
  background,
  pad,
  height = 50,
}) => (
  <div style={{ display: "flex", alignItems: "stretch", gap: 16, height, background, color: "#fff" }}>
    <span
      style={{
        ...cell,
        flex: "0 1 auto",
        maxWidth: "72%",
        boxSizing: "border-box",
        padding: `0 44px 0 ${pad}px`,
        lineHeight: `${height}px`,
        fontSize: 23,
        fontWeight: 900,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        background: "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)",
        color: "#0F2E25",
        clipPath: "polygon(0 0, 100% 0, calc(100% - 22px) 100%, 0 100%)",
      }}
    >
      {title}
    </span>
    {right && (
      <span style={{ ...cell, flex: 1, paddingRight: pad, lineHeight: `${height}px`, textAlign: "right", fontSize: 17, fontWeight: 800, opacity: 0.92 }}>
        {right}
      </span>
    )}
  </div>
);

export default CardHeader;
