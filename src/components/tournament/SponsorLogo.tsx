import React from "react";
import type { Sponsor } from "../../utils/sponsors";
import Fit from "../streamOverlay/Fit";

const DARK_TILE = "#14201c";

/** The sponsor's logo in full on a white or dark tile, or the name when there is no picture. */
const SponsorLogo: React.FC<{ sponsor: Sponsor; height: number; width?: number | string; pad?: number; name?: React.ReactNode; style?: React.CSSProperties }> = ({
  sponsor,
  height,
  width = "100%",
  pad = 6,
  name,
  style,
}) => {
  const [failed, setFailed] = React.useState("");
  const picture = sponsor.logoUrl && failed !== sponsor.logoUrl;
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        height,
        width,
        padding: pad,
        borderRadius: 8,
        background: sponsor.dark && picture ? DARK_TILE : "#fff",
        boxShadow: sponsor.dark && picture ? "inset 0 0 0 1px rgba(255,255,255,0.22)" : undefined,
        ...style,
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
          <Fit lines={2} style={{ width: "100%", color: "#0F2E25", fontWeight: 900, fontSize: 15, textAlign: "center" }}>
            {sponsor.name}
          </Fit>
        )
      )}
    </span>
  );
};

export default SponsorLogo;
