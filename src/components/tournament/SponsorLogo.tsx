import React from "react";
import { channels, SponsorLookContext } from "../../utils/sponsorLooks";
import type { Sponsor } from "../../utils/sponsors";
import Fit from "../streamOverlay/Fit";

const DARK_TILE = "#14201c";
/** On the website's pages; the graphics have the look picked on the control panel. */
export const SPONSOR_GOLD = "#F3D27A";
const SHINE = "@keyframes cscSponsorShine{0%,55%{transform:translateX(-170%) skewX(-18deg)}85%,100%{transform:translateX(640%) skewX(-18deg)}}@media (prefers-reduced-motion:reduce){.cscSponsorShine{animation:none!important}}";

interface Props {
  sponsor: Sponsor;
  height: number;
  width?: number | string;
  pad?: number;
  /** Without a picture: how big the name is at most. */
  nameSize?: number;
  /** Without a picture: this instead of the name. */
  name?: React.ReactNode;
  /** A gold frame this thick around it (part of its height), with a light that runs over it. */
  frame?: number;
  /** Seconds the light waits, so several don't shine at once. */
  wait?: number;
  style?: React.CSSProperties;
}

/** The sponsor's logo in full on a white or dark tile; its name in gold on a black plaque when there is no picture. */
const SponsorLogo: React.FC<Props> = ({ sponsor, height, width = "100%", pad = 6, nameSize = 15, name, frame = 0, wait = 0, style }) => {
  const look = React.useContext(SponsorLookContext);
  const [failed, setFailed] = React.useState("");
  const picture = sponsor.logoUrl && failed !== sponsor.logoUrl;
  const long = sponsor.name.length > 32;
  const size = long ? nameSize * 0.62 : nameSize;
  // Two lines only where they fit: a thin tile has room for one.
  const rows = Math.max(Math.min(Math.floor((height - 2 * frame - 2 * pad) / (size * 1.2)), long ? 3 : 2), 1);
  const radius = Math.min(Math.max(height * 0.09, 6), 18);
  const tile = (
    <span
      style={{
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        height: frame ? height - 2 * frame : height,
        width: frame ? "100%" : width,
        padding: pad,
        borderRadius: frame ? Math.max(radius - frame * 0.6, 3) : radius,
        background: picture ? (sponsor.dark ? DARK_TILE : "#fff") : look.plaque,
        boxShadow: picture ? (sponsor.dark && !frame ? "inset 0 0 0 1px rgba(255,255,255,0.22)" : undefined) : `inset 0 0 0 ${frame ? 0 : 1}px rgba(${channels(look.ink)},0.6)`,
        ...(frame ? {} : style),
      }}
    >
      {picture ? (
        <img
          src={sponsor.logoUrl}
          alt={sponsor.name}
          onError={() => setFailed(sponsor.logoUrl)}
          style={{ display: "block", maxWidth: "100%", maxHeight: "100%", width: "100%", height: "100%", objectFit: "contain" }}
        />
      ) : (
        name ?? (
          // Always in full: a long name gets smaller instead of spilling out.
          <Fit lines={rows} style={{ width: "100%", color: look.ink, fontWeight: 900, fontSize: size, letterSpacing: "0.01em", textAlign: "center", textShadow: `0 ${Math.max(nameSize * 0.05, 1)}px 0 rgba(0,0,0,0.85)` }}>
            {sponsor.name}
          </Fit>
        )
      )}
      {frame > 0 && (
        <span aria-hidden className="cscSponsorShine" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "16%", background: `linear-gradient(90deg, rgba(255,240,200,0), ${picture ? `rgba(${channels(look.shades.light)},0.6)` : "rgba(255,240,200,0.4)"}, rgba(255,240,200,0))`, animation: `cscSponsorShine 6s ${wait}s ease-in-out infinite both` }} />
      )}
    </span>
  );
  if (!frame) return tile;
  return (
    <span style={{ display: "block", boxSizing: "border-box", width, height, padding: frame, borderRadius: radius, background: look.metal, boxShadow: `0 ${height * 0.05}px ${height * 0.16}px rgba(0,0,0,0.45), inset 0 0 0 ${Math.max(frame * 0.18, 0.5)}px rgba(255,248,220,0.7)`, ...style }}>
      <style>{SHINE}</style>
      {tile}
    </span>
  );
};

export default SponsorLogo;
