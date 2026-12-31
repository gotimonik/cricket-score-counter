import React from "react";
import Fit from "./Fit";
import { cutRight, HI_BAR, ON_HI } from "./look";
import { TournamentLogo } from "./tournamentLogo";

/**
 * Title bar of every broadcast card: the title on a gold tab with a slanted
 * edge (like the team on the score bar), the tournament on the right,
 * with its logo when it has one.
 */
const CardHeader: React.FC<{ title: string; right?: string; background: string; pad: number; height?: number }> = ({
  title,
  right,
  background,
  pad,
  height = 50,
}) => {
  const tournament = React.useContext(TournamentLogo);
  const [failed, setFailed] = React.useState("");
  const logo = right && right === tournament.name && tournament.logoUrl !== failed ? tournament.logoUrl : "";
  return (
  <div style={{ display: "flex", alignItems: "stretch", gap: 16, height, background, color: "#fff" }}>
    <Fit
      style={{
        flex: "0 1 auto",
        maxWidth: logo ? "58%" : "72%",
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
      <div style={{ flex: 1, minWidth: 0, paddingRight: pad, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10 }}>
        {logo && <img data-testid="tournament-logo" src={logo} alt="" onError={() => setFailed(logo)} style={{ width: height - 10, height: height - 10, flex: "none", boxSizing: "border-box", borderRadius: "50%", objectFit: "cover", background: "#fff", border: "2px solid #fff" }} />}
        <Fit style={{ flex: "0 1 auto", lineHeight: `${height}px`, textAlign: "right", fontSize: 17, fontWeight: 800, opacity: 0.92 }}>
          {right}
        </Fit>
      </div>
    )}
  </div>
  );
};

export default CardHeader;
