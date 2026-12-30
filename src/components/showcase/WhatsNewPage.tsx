import React from "react";
import { Box, Button, Typography } from "@mui/material";
import useUrlTab from "../../hooks/useUrlTab";
import { hasNewAppFeatures } from "../../utils/platform";
import { A, AuctionFrame, inAuction, LinkButton, Note, poster } from "../auction/kit";
import MetaHelmet from "../MetaHelmet";
import { softCardSx } from "../tournament/softCard";
import { AREAS, NEWS, type Area, type NewsItem } from "./news";
import { Hero, More } from "./parts";

const TINT: Record<Area, string> = { Auction: "#6a35c9", "Live streaming": "#c8202f", Scoring: "#1f7a55", Tournaments: "#a87a16", "Players and fans": "#1c5fc4" };
const FILTERS = ["all", ...AREAS.map((a) => a.toLowerCase().replace(/ /g, "-"))] as [string, ...string[]];

const Entry: React.FC<{ item: NewsItem; later: boolean }> = ({ item, later }) => (
  <Box component="article" sx={{ ...softCardSx, p: { xs: 2, sm: 2.5 }, borderLeft: `5px solid ${TINT[item.area]}`, display: "flex", flexDirection: "column", minWidth: 0 }}>
    <Typography sx={{ fontWeight: 750, fontSize: 14, color: TINT[item.area] }}>{item.area}{later ? ", coming with the next app update" : ""}</Typography>
    <Typography component="h2" sx={{ ...poster, mt: 0.5, fontSize: { xs: 21, sm: 23 }, color: A.ink }}>{item.title}</Typography>
    <Typography sx={{ mt: 1, fontSize: 16, lineHeight: 1.5, color: A.text }}>{item.text}</Typography>
    <Box component="ul" sx={{ m: 0, mt: 1.25, pl: 2.5, color: A.ink, fontSize: 15.5, lineHeight: 1.5, "& li": { mb: 0.4 }, "& li::marker": { color: TINT[item.area] } }}>
      {item.points.map((p) => <li key={p}>{p}</li>)}
    </Box>
    <Box sx={{ mt: "auto", pt: 1.75, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.25 }}>
      {item.to && !later && <LinkButton to={item.to} variant="outlined" data-ga-click="whats_new_open">{item.action}</LinkButton>}
      <Note sx={{ flex: 1, minWidth: 150 }}>{later ? "In the app: " : "Find it: "}{item.where}</Note>
    </Box>
  </Box>
);

/** /whats-new -- every new thing with what it does and where it is. */
const WhatsNewPage: React.FC = () => {
  const [filter, setFilter] = useUrlTab<string>("show", FILTERS, "all");
  const area = AREAS[FILTERS.indexOf(filter) - 1];
  // The phone apps have everything; the saved page and the website wait for the stores.
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(hasNewAppFeatures()), []);
  const items = NEWS.filter((n) => !area || n.area === area);
  return (
    <>
      <MetaHelmet pageTitle="What's new in Cricket Score Counter" description="Every new feature explained: player auctions, 40 live stream score bars, rain targets, groups and knockouts, PDF scorecards, alerts and more, with where to find each one." canonical="/whats-new" />
      <AuctionFrame title="What's new" back="/">
        <Box sx={{ display: "grid", gap: { xs: 2, sm: 2.5 }, gridTemplateColumns: "minmax(0,1fr)" }}>
          <Hero
            title="A lot has changed. Here is all of it."
            text="What each new thing does, and where you find it. Two of them have a page where you can try them right away."
            actions={<><LinkButton to="/player-auction" variant="contained" color="secondary" size="large" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 } }}>Try the auction</LinkButton><LinkButton to="/stream-graphics" size="large" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 }, color: "#fff", border: "1.5px solid rgba(255,255,255,.55)" }}>Try the stream graphics</LinkButton></>}
          />
          <Box role="group" aria-label="Show" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {FILTERS.map((f, i) => {
              const on = f === filter;
              return <Button key={f} aria-pressed={on} onClick={() => setFilter(f)} sx={{ minHeight: { xs: 38, sm: 44 }, px: 1.75, borderRadius: 99, color: on ? "#fff" : A.ink, background: on ? A.board : "#fff", border: `1px solid ${on ? A.board : "rgba(15,46,37,.22)"}`, "&:hover": { background: on ? A.boardLight : "#f3f7f5" } }}>{i ? AREAS[i - 1] : "Everything"} {i ? NEWS.filter((n) => n.area === AREAS[i - 1]).length : NEWS.length}</Button>;
            })}
          </Box>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" } }}>
            {items.map((n) => <Entry key={n.title} item={n} later={Boolean(n.nextApp) && !ready} />)}
          </Box>
          <More not="/whats-new" />
        </Box>
      </AuctionFrame>
    </>
  );
};

export default inAuction(WhatsNewPage);
