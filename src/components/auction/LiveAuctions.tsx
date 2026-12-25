import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import AuctionService, { type LiveAuction } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { A, AuctionTheme, FONT, Paddle, PlayerPhoto, poster } from "./kit";

const REFRESH_MS = 10_000;

/** Public auctions that are running now; kept fresh while `active` and the page is in view. */
export const useLiveAuctions = (active = true): LiveAuction[] => {
  const [list, setList] = React.useState<LiveAuction[]>([]);
  React.useEffect(() => {
    let gone = false;
    // An older server doesn't know this yet: nothing is shown then.
    const load = () => AuctionService.live().then((r) => !gone && setList(r.live ?? [])).catch(() => undefined);
    void load();
    if (!active) return () => { gone = true; };
    const again = () => document.visibilityState === "visible" && void load();
    const timer = window.setInterval(again, REFRESH_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      gone = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [active]);
  return list;
};

const Card: React.FC<{ a: LiveAuction }> = ({ a }) => {
  const s = a.stage;
  const what = !s ? "" : s.phase === "sold" ? "Sold for" : s.phase === "unsold" ? "Unsold" : s.team ? "Highest bid" : "Base price";
  return (
    <Box
      component={RouterLink}
      to={`/auction/${a.code}`}
      data-ga-click="live_auction_open"
      sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 1.25, p: 1.5, borderRadius: "14px", color: "#fff", textDecoration: "none", fontFamily: FONT, background: `radial-gradient(110% 120% at 100% 0%, ${A.velvetLight} 0%, ${A.velvet} 50%, ${A.velvetDeep} 100%)`, "&:focus-visible": { outline: `3px solid ${A.marigold}`, outlineOffset: 2 } }}
    >
      <Box>
        <Typography sx={{ fontFamily: FONT, fontWeight: 800, fontSize: 16.5, lineHeight: 1.2, color: "#fff !important", overflowWrap: "anywhere" }}>{a.name}</Typography>
        <Typography sx={{ fontFamily: FONT, fontSize: 13.5, color: "rgba(255,255,255,.85) !important" }}>{[a.status === "paused" ? "On a break" : "", a.city, `${a.sold} of ${a.players} sold`].filter(Boolean).join(", ")}</Typography>
      </Box>
      {s ? (
        <Box sx={{ mt: "auto", display: "flex", alignItems: "center", gap: 1.25, p: 1, borderRadius: "10px", color: A.ink, background: s.phase === "sold" ? "#fff" : A.marigold }}>
          <PlayerPhoto player={{ name: s.player, photoUrl: s.photoUrl }} sx={{ width: 54, height: 54, borderRadius: "8px" }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontFamily: FONT, fontWeight: 800, fontSize: 15.5, lineHeight: 1.2, color: `${A.ink} !important`, overflowWrap: "anywhere" }}>{s.player}</Typography>
            <Typography sx={{ fontFamily: FONT, fontSize: 13.5, lineHeight: 1.3, color: `${A.ink} !important` }}>{what}{s.phase !== "unsold" && <Box component="b" sx={{ ...poster, ml: 0.75, fontSize: 19 }}>{amountText(s.amount, a.unit)}</Box>}</Typography>
            {s.team && <Typography sx={{ fontFamily: FONT, fontWeight: 650, fontSize: 13.5, lineHeight: 1.25, color: `${A.ink} !important`, overflowWrap: "anywhere" }}>{s.team.name}</Typography>}
          </Box>
          {s.team && <Paddle team={s.team} size={36} />}
        </Box>
      ) : <Typography sx={{ mt: "auto", fontFamily: FONT, fontSize: 14.5, color: "#fff !important" }}>The next player is coming</Typography>}
      <Typography sx={{ fontFamily: FONT, fontWeight: 750, fontSize: 14.5, color: `${A.marigold} !important` }}>Watch live</Typography>
    </Box>
  );
};

/** Running auctions as cards, on Home and on the Live tab. Nothing at all when there are none. */
const LiveAuctions: React.FC<{ auctions: LiveAuction[]; titleColor: string; limit?: number }> = ({ auctions, titleColor, limit = 12 }) => {
  if (!auctions.length) return null;
  return (
    <AuctionTheme>
      <Box component="section" aria-label="Live auctions" sx={{ width: "100%", maxWidth: 1080, mx: "auto", mb: 2, boxSizing: "border-box", textAlign: "left" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
          <Typography component="h2" sx={{ flex: 1, fontFamily: "inherit", fontWeight: 900, fontSize: 16, color: `${titleColor} !important` }}>{auctions.length === 1 ? "1 player auction live now" : `${auctions.length} player auctions live now`}</Typography>
          {auctions.length > limit && <Box component={RouterLink} to="/auction" sx={{ fontWeight: 800, fontSize: 13.5, color: titleColor }}>See all</Box>}
        </Box>
        <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: auctions.length === 1 ? "minmax(0,1fr)" : "repeat(2, minmax(0,1fr))" } }}>
          {auctions.slice(0, limit).map((a) => <Card key={a.code} a={a} />)}
        </Box>
      </Box>
    </AuctionTheme>
  );
};

/** For Home: loads its own list. */
export const HomeLiveAuctions: React.FC = () => <LiveAuctions auctions={useLiveAuctions()} titleColor="#fff" limit={2} />;

export default LiveAuctions;
