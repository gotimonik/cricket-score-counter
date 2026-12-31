import React from "react";
import { Box, Typography } from "@mui/material";
import { bigSponsors, sponsorTitle, type Sponsor } from "../../utils/sponsors";
import SponsorLogo, { SPONSOR_GOLD } from "./SponsorLogo";

const STAGE = "radial-gradient(ellipse 90% 130% at 50% 0%, #2f3a24 0%, #12231b 48%, #081310 100%)";

const Item: React.FC<{ sponsor: Sponsor; main?: boolean; compact?: boolean; wait?: number }> = ({ sponsor, main = false, compact = false, wait = 0 }) => {
  const height = compact ? 48 : main ? 104 : 76;
  const body = (
    <>
      <SponsorLogo sponsor={sponsor} height={height} pad={compact ? 4 : main ? 9 : 7} frame={compact ? 2 : main ? 4 : 3} nameSize={compact ? 14 : main ? 22 : 16} wait={wait} />
      {sponsor.logoUrl && !compact && (
        <Typography component="span" sx={{ display: "block", mt: 0.9, textAlign: "center", fontWeight: 800, fontSize: 13, lineHeight: 1.25, color: "#fff !important", overflowWrap: "anywhere" }}>
          {sponsor.name}
        </Typography>
      )}
      {!compact && sponsorTitle(sponsor) && (
        <Typography component="span" sx={{ display: "block", mt: sponsor.logoUrl ? 0.25 : 0.9, textAlign: "center", fontWeight: 700, fontSize: 12.5, lineHeight: 1.25, color: `${SPONSOR_GOLD} !important`, overflowWrap: "anywhere" }}>
          {sponsorTitle(sponsor)}
        </Typography>
      )}
    </>
  );
  const width = { width: compact ? (main ? 132 : 112) : main ? 264 : 158, maxWidth: "100%" };
  return sponsor.link ? (
    <Box
      component="a"
      href={sponsor.link}
      target="_blank"
      rel="noopener noreferrer nofollow sponsored"
      aria-label={sponsor.name}
      data-ga-click="tournament_sponsor"
      sx={{ ...width, display: "block", textDecoration: "none", borderRadius: 2, "&:hover": { opacity: 0.85 }, "&:focus-visible": { outline: "2px solid #F3D27A", outlineOffset: 2 } }}
    >
      {body}
    </Box>
  ) : (
    <Box sx={width}>{body}</Box>
  );
};

/** A tournament's sponsors for people watching: title sponsors first and bigger. Nothing without sponsors. */
const SponsorStrip: React.FC<{ sponsors: Sponsor[]; compact?: boolean }> = ({ sponsors, compact = false }) => {
  if (!sponsors.length) return null;
  const big = bigSponsors(sponsors);
  const others = sponsors.filter((s) => !big.includes(s));
  const heading = sponsors.length > 1 ? "Sponsors" : "Sponsor";
  const label = { fontWeight: 900, fontSize: 11.5, letterSpacing: 0.8, textTransform: "uppercase", color: `${SPONSOR_GOLD} !important`, textAlign: "center" } as const;
  if (compact) {
    return (
      <Box
        component="section"
        aria-label="Sponsors"
        sx={{ boxSizing: "border-box", p: 1, borderRadius: 3, background: STAGE, border: "1px solid rgba(217,180,90,0.55)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 1 }}
      >
        <Typography sx={label}>{heading}</Typography>
        {[...big, ...others].map((s, i) => (
          <Item key={s.id} sponsor={s} main={big.includes(s)} compact wait={i * 0.7} />
        ))}
      </Box>
    );
  }
  return (
    <Box
      component="section"
      aria-label="Sponsors"
      sx={{ width: "100%", boxSizing: "border-box", p: { xs: 1.5, sm: 2 }, borderRadius: 4, background: STAGE, border: "1px solid rgba(217,180,90,0.55)" }}
    >
      <Typography sx={{ ...label, mb: 1.25 }}>{heading}</Typography>
      {big.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5 }}>
          {big.map((s, i) => (
            <Item key={s.id} sponsor={s} main wait={i * 0.7} />
          ))}
        </Box>
      )}
      {others.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.25, mt: big.length ? 1.5 : 0 }}>
          {others.map((s, i) => (
            <Item key={s.id} sponsor={s} wait={1 + i * 0.7} />
          ))}
        </Box>
      )}
    </Box>
  );
};

export default SponsorStrip;
