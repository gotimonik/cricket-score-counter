import React from "react";
import { channels, SponsorLookContext } from "../../utils/sponsorLooks";
import type { BannerPlace } from "../../utils/screenSettings";
import { bigSponsors, sponsorTitle, type Sponsor } from "../../utils/sponsors";
import SponsorLogo from "../tournament/SponsorLogo";
import CardHeader from "./CardHeader";
import Fit from "./Fit";

/** Tournament sponsors on the stream overlay and TV view: metal frames in the colours picked for sponsors, see SponsorLogo. */

const caps: React.CSSProperties = { fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase" };
const TURN = "@keyframes cscSponsorTurn{0%{opacity:0;transform:perspective(900px) rotateY(-100deg) scale(.8)}65%{opacity:1;transform:perspective(900px) rotateY(12deg) scale(1.03)}100%{opacity:1;transform:perspective(900px) rotateY(0) scale(1)}}";
const turnIn = (wait = 0) => `cscSponsorTurn 850ms ${wait}ms cubic-bezier(.2,.75,.3,1) both`;

/** One in the corner above the score bar; they take turns. */
export const SponsorTile: React.FC<{ sponsor: Sponsor }> = ({ sponsor }) => (
  <div data-testid="overlay-sponsor" style={{ width: 186 }}>
    <style>{TURN}</style>
    <div key={sponsor.id} className="cscFx" style={{ animation: turnIn() }}>
      <SponsorLogo sponsor={sponsor} height={86} pad={7} frame={5} nameSize={23} wait={1} />
    </div>
  </div>
);

/** One in a row of the bar itself: upright frames, and next to a video (nothing may cover it). */
export const SponsorRow: React.FC<{ sponsor: Sponsor; line: string; background: string }> = ({ sponsor, line, background }) => {
  const look = React.useContext(SponsorLookContext);
  return (
  <div data-testid="overlay-sponsor" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, height: 62, background, borderTop: `1px solid ${line}` }}>
    <style>{TURN}</style>
    <span style={{ ...caps, fontSize: 13, color: look.ink }}>{sponsorTitle(sponsor) || "Sponsor"}</span>
    <div key={sponsor.id} className="cscFx" style={{ animation: turnIn() }}>
      <SponsorLogo sponsor={sponsor} height={54} width={204} pad={4} frame={3} nameSize={20} wait={1} />
    </div>
  </div>
  );
};

/** Along the bottom of the start, innings break and result cards. */
export const SponsorFooter: React.FC<{ sponsors: Sponsor[]; stacked: boolean; line: string }> = ({ sponsors, stacked, line }) => {
  const look = React.useContext(SponsorLookContext);
  const shown = sponsors.slice(0, stacked ? 4 : 6);
  return (
    <div data-testid="card-sponsors" style={{ display: "flex", justifyContent: "center", gap: 14, padding: "13px 24px", borderTop: `1px solid ${line}`, background: look.plaque }}>
      {shown.map((s, i) => (
        <SponsorLogo key={s.id} sponsor={s} height={66} width={stacked ? 160 : shown.length < 4 ? 210 : 164} pad={6} frame={3} nameSize={20} wait={i * 0.6} style={{ flex: "0 1 auto" }} />
      ))}
    </div>
  );
};

/** All of them, put up by the scorer: title sponsors on top and bigger, the others all the same size. */
export const SponsorsStreamCard: React.FC<{ sponsors: Sponsor[]; stacked: boolean; tournamentName: string; ink: string; accent: string }> = ({
  sponsors,
  stacked,
  tournamentName,
  ink,
  accent,
}) => {
  const look = React.useContext(SponsorLookContext);
  const big = bigSponsors(sponsors);
  const others = sponsors.filter((s) => !big.includes(s));
  const pad = stacked ? 24 : 30;
  const gap = stacked ? 18 : 22;
  const cell = (s: Sponsor, i: number, height: number, columns: number, widest: number) => {
    const size = height * 0.25;
    return (
      <div key={s.id} className="cscFx" style={{ width: `calc((100% - ${(columns - 1) * gap}px) / ${columns})`, maxWidth: widest, minWidth: 0, animation: turnIn(180 + i * 140) }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, height: 26, marginBottom: 7 }}>
          {sponsorTitle(s) && (
            <>
              <span aria-hidden style={{ flex: "0 1 46px", height: 1, background: `linear-gradient(90deg, transparent, ${look.ink})` }} />
              <Fit style={{ flex: "0 1 auto", ...caps, fontSize: height > 120 ? 17 : 14, color: look.ink }}>{sponsorTitle(s)}</Fit>
              <span aria-hidden style={{ flex: "0 1 46px", height: 1, background: `linear-gradient(270deg, transparent, ${look.ink})` }} />
            </>
          )}
        </div>
        <SponsorLogo sponsor={s} height={height} pad={height * 0.09} frame={height > 120 ? 7 : 5} nameSize={size} wait={1.2 + i * 0.7} />
        {s.logoUrl && <Fit as="div" style={{ marginTop: 9, textAlign: "center", fontSize: Math.min(size * 0.8, 24), fontWeight: 900, color: ink }}>{s.name}</Fit>}
      </div>
    );
  };
  const row = (list: Sponsor[], from: number, main: boolean) => {
    const n = list.length;
    const columns = main ? Math.min(n, stacked ? 1 : 2) : stacked ? Math.min(n, n <= 2 && !big.length ? 1 : n > 6 ? 3 : 2) : n <= 3 ? n : n === 4 ? 2 : n <= 9 && n !== 7 && n !== 8 ? 3 : 4;
    const rows = Math.ceil(n / columns);
    const height = main ? 160 : big.length ? 96 : rows === 1 ? 170 : rows === 2 ? 128 : 92;
    return (
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap, rowGap: 16 }}>
        {list.map((s, i) => cell(s, from + i, height, columns, main || n === 1 ? 520 : 440))}
      </div>
    );
  };
  return (
    <div>
      <style>{TURN}</style>
      <CardHeader title={sponsors.length > 1 ? "Our sponsors" : "Our sponsor"} right={tournamentName || "cricket-score-counter.com"} background={accent} pad={pad} />
      <div style={{ position: "relative", overflow: "hidden", padding: `18px ${pad}px 28px`, background: look.plaque }}>
        {/* Light from above, as on the stage of the big screen. */}
        <div aria-hidden style={{ position: "absolute", left: "50%", top: "-40%", width: "150%", aspectRatio: "1", transform: "translateX(-50%)", background: `repeating-conic-gradient(from 90deg at 50% 0%, rgba(${channels(look.ink)},0.10) 0deg 6deg, transparent 6deg 17deg)`, maskImage: "radial-gradient(circle at 50% 0%, #000 0%, transparent 62%)", WebkitMaskImage: "radial-gradient(circle at 50% 0%, #000 0%, transparent 62%)" }} />
        <div style={{ position: "relative", display: "grid", gap: 18 }}>
          {big.length > 0 && row(big, 0, true)}
          {others.length > 0 && row(others, big.length, false)}
        </div>
      </div>
    </div>
  );
};

const TILE_W = 186;
const TILE_H = 116;
/** The big screen's banner in a corner or at an edge, as big as the organizer wants it; `room` is what is free above the score. */
export const SponsorBanner: React.FC<{ sponsor: Sponsor; place: BannerPlace; size: number; width: number; room: { left: number; top: number; width: number; height: number } }> = ({ sponsor, place, size, width, room }) => {
  const look = React.useContext(SponsorLookContext);
  const k = Math.min((width * size) / 100 / TILE_W, room.width / TILE_W, room.height / TILE_H);
  const w = TILE_W * k;
  const h = TILE_H * k;
  const at = place || "bottom-left";
  const left = room.left + (at.endsWith("left") ? 0 : at.endsWith("right") ? room.width - w : (room.width - w) / 2);
  const top = room.top + (at.startsWith("top") ? 0 : at.startsWith("bottom") ? room.height - h : (room.height - h) / 2);
  return (
    <div data-testid="big-screen-banner" data-place={at} style={{ position: "fixed", left, top, width: w, height: h, pointerEvents: "none", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
      <style>{TURN}</style>
      <div style={{ width: TILE_W, transform: `scale(${k})`, transformOrigin: "top left" }}>
        <div key={sponsor.id} data-testid="overlay-sponsor" className="cscFx" style={{ width: TILE_W, height: TILE_H, animation: turnIn() }}>
          <Fit as="div" style={{ ...caps, width: "86%", height: 24, lineHeight: "24px", margin: "0 auto", padding: "0 10px", boxSizing: "border-box", textAlign: "center", fontSize: 11.5, color: look.ink, background: "#0b0d08", borderRadius: "8px 8px 0 0", boxShadow: `inset 0 1px 0 rgba(${channels(look.ink)},0.8)` }}>{sponsorTitle(sponsor) || "Our sponsor"}</Fit>
          <SponsorLogo sponsor={sponsor} height={TILE_H - 24} pad={8} frame={5} nameSize={25} wait={1} />
        </div>
      </div>
    </div>
  );
};
