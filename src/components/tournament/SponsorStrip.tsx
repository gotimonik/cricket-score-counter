import React from "react";
import { Box, Typography } from "@mui/material";
import { statCardBackground } from "../../utils/cardSurface";
import { bigSponsors, sponsorTitle, type Sponsor } from "../../utils/sponsors";
import SponsorLogo from "./SponsorLogo";

const Item: React.FC<{ sponsor: Sponsor; main?: boolean; compact?: boolean }> = ({ sponsor, main = false, compact = false }) => {
  const height = compact ? 44 : main ? 92 : 64;
  const body = (
    <>
      <SponsorLogo sponsor={sponsor} height={height} pad={main ? 8 : 6} style={{ border: "1px solid rgba(15,46,37,0.12)" }} />
      {sponsor.logoUrl && !compact && (
        <Typography component="span" sx={{ display: "block", mt: 0.5, textAlign: "center", fontWeight: 800, fontSize: 12.5, lineHeight: 1.2, color: "#26343f", overflowWrap: "anywhere" }}>
          {sponsor.name}
        </Typography>
      )}
      {!compact && sponsorTitle(sponsor) && (
        <Typography component="span" sx={{ display: "block", mt: 0.25, textAlign: "center", fontWeight: 700, fontSize: 12, lineHeight: 1.2, color: "#7a5300", overflowWrap: "anywhere" }}>
          {sponsorTitle(sponsor)}
        </Typography>
      )}
    </>
  );
  const width = { width: compact ? (main ? 128 : 96) : main ? 240 : 132, maxWidth: "100%" };
  return sponsor.link ? (
    <Box
      component="a"
      href={sponsor.link}
      target="_blank"
      rel="noopener noreferrer nofollow sponsored"
      aria-label={sponsor.name}
      data-ga-click="tournament_sponsor"
      sx={{ ...width, display: "block", textDecoration: "none", borderRadius: 2, "&:hover": { opacity: 0.85 }, "&:focus-visible": { outline: "2px solid #1f7a5c", outlineOffset: 2 } }}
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
  const label = { fontWeight: 900, fontSize: 11.5, letterSpacing: 0.8, textTransform: "uppercase", color: "#55665f", textAlign: "center" } as const;
  if (compact) {
    return (
      <Box
        component="section"
        aria-label="Sponsors"
        sx={{ boxSizing: "border-box", p: 1, borderRadius: 3, background: statCardBackground, border: "1px solid rgba(15,46,37,0.1)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 1 }}
      >
        <Typography sx={label}>{heading}</Typography>
        {[...big, ...others].map((s) => (
          <Item key={s.id} sponsor={s} main={big.includes(s)} compact />
        ))}
      </Box>
    );
  }
  return (
    <Box
      component="section"
      aria-label="Sponsors"
      sx={{ width: "100%", boxSizing: "border-box", p: { xs: 1.5, sm: 2 }, borderRadius: 4, background: statCardBackground, border: "1px solid rgba(15,46,37,0.1)" }}
    >
      <Typography sx={{ ...label, mb: 0.75 }}>{heading}</Typography>
      {big.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5 }}>
          {big.map((s) => (
            <Item key={s.id} sponsor={s} main />
          ))}
        </Box>
      )}
      {others.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.25, mt: big.length ? 1.5 : 0 }}>
          {others.map((s) => (
            <Item key={s.id} sponsor={s} />
          ))}
        </Box>
      )}
    </Box>
  );
};

export default SponsorStrip;
