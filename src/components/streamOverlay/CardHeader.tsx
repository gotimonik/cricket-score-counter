import type React from "react";
import Fit from "./Fit";
import { cutRight, HI_BAR, ON_HI } from "./look";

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
    <Fit
      style={{
        flex: "0 1 auto",
        maxWidth: "72%",
        boxSizing: "border-box",
        padding: `0 44px 0 ${pad}px`,
        lineHeight: `${height}px`,
        fontSize: 23,
        fontWeight: 900,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        background: HI_BAR,
        color: ON_HI,
        clipPath: cutRight(22),
      }}
    >
      {title}
    </Fit>
    {right && (
      <Fit style={{ flex: 1, paddingRight: pad, lineHeight: `${height}px`, textAlign: "right", fontSize: 17, fontWeight: 800, opacity: 0.92 }}>
        {right}
      </Fit>
    )}
  </div>
);

export default CardHeader;
