import React from "react";
import { sponsorTitle, type Sponsor } from "../../utils/sponsors";
import SponsorLogo from "../tournament/SponsorLogo";
import CardHeader from "./CardHeader";
import Fit from "./Fit";
import { CARD_IN, HI_INK } from "./look";

/** Tournament sponsors on the stream overlay and TV view. */

const caps: React.CSSProperties = { fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase" };
const nameIn = (s: Sponsor, size: number) => (
  <Fit lines={2} style={{ width: "100%", textAlign: "center", fontSize: size, fontWeight: 900, color: "#0F2E25" }}>{s.name}</Fit>
);

/** One logo in the corner above the score bar; they take turns. */
export const SponsorTile: React.FC<{ sponsor: Sponsor; panel: string }> = ({ sponsor, panel }) => (
  <div data-testid="overlay-sponsor" style={{ width: 176, padding: 5, boxSizing: "border-box", background: panel, borderRadius: 8, boxShadow: "0 6px 20px rgba(0,0,0,0.35)" }}>
    <div key={sponsor.id} style={{ animation: CARD_IN }}>
      <SponsorLogo sponsor={sponsor} height={74} pad={7} name={nameIn(sponsor, 22)} style={{ borderRadius: 5 }} />
    </div>
  </div>
);

/** One logo in a row of the bar itself: upright frames, and next to a video (nothing may cover it). */
export const SponsorRow: React.FC<{ sponsor: Sponsor; line: string; background: string }> = ({ sponsor, line, background }) => (
  <div data-testid="overlay-sponsor" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, height: 58, background, borderTop: `1px solid ${line}` }}>
    <span style={{ ...caps, fontSize: 13, color: HI_INK }}>{sponsorTitle(sponsor) || "Sponsor"}</span>
    <div key={sponsor.id} style={{ animation: CARD_IN }}>
      <SponsorLogo sponsor={sponsor} height={48} width={190} pad={4} name={nameIn(sponsor, 20)} style={{ borderRadius: 5 }} />
    </div>
  </div>
);

/** Logos along the bottom of the start, innings break and result cards. */
export const SponsorFooter: React.FC<{ sponsors: Sponsor[]; stacked: boolean; line: string }> = ({ sponsors, stacked, line }) => {
  const shown = sponsors.slice(0, stacked ? 4 : 6);
  return (
    <div data-testid="card-sponsors" style={{ display: "flex", justifyContent: "center", gap: 14, padding: "12px 24px", borderTop: `1px solid ${line}` }}>
      {shown.map((s) => (
        <SponsorLogo key={s.id} sponsor={s} height={60} width={stacked ? 160 : 164} pad={6} name={nameIn(s, 19)} style={{ borderRadius: 5, flex: "0 1 auto" }} />
      ))}
    </div>
  );
};

/** All of them, put up by the scorer: the main one on top, bigger. */
export const SponsorsStreamCard: React.FC<{ sponsors: Sponsor[]; stacked: boolean; tournamentName: string; ink: string; accent: string }> = ({
  sponsors,
  stacked,
  tournamentName,
  ink,
  accent,
}) => {
  const [main, ...others] = sponsors;
  const pad = stacked ? 24 : 30;
  const columns = stacked ? 3 : others.length > 8 ? 6 : 4;
  const cell = (s: Sponsor, height: number, width: number | string, size: number) => (
    <div key={s.id} style={{ width, minWidth: 0 }}>
      {sponsorTitle(s) && <Fit as="div" style={{ ...caps, marginBottom: 5, textAlign: "center", fontSize: Math.max(size * 0.5, 13), color: HI_INK }}>{sponsorTitle(s)}</Fit>}
      <SponsorLogo sponsor={s} height={height} pad={10} name={nameIn(s, size)} />
      {s.logoUrl && <Fit as="div" style={{ marginTop: 6, textAlign: "center", fontSize: size * 0.72, fontWeight: 800, color: ink }}>{s.name}</Fit>}
    </div>
  );
  const gap = 18;
  const width = `calc((100% - ${(columns - 1) * gap}px) / ${columns})`;
  return (
    <div>
      <CardHeader title={others.length ? "Our sponsors" : "Our sponsor"} right={tournamentName || "cricket-score-counter.com"} background={accent} pad={pad} />
      <div style={{ padding: `20px ${pad}px 22px` }}>
        <div style={{ display: "flex", justifyContent: "center" }}>{cell(main, 150, stacked ? 420 : 460, 30)}</div>
        {others.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap, marginTop: 20 }}>
            {others.map((s) => cell(s, 88, width, 22))}
          </div>
        )}
      </div>
    </div>
  );
};
