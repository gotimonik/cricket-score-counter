import React from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { Box, Button, TextField, Typography } from "@mui/material";
import useSWR from "swr";
import AuctionService, { type AuctionCard } from "../../services/AuctionService";
import AuthService from "../../services/AuthService";
import { amountText } from "../../utils/auctionMoney";
import AppSpinner from "../AppSpinner";
import MetaHelmet from "../MetaHelmet";
import { A, AuctionFrame, LinkButton, Note, Paddle, Panel, poster, useDo, whenText, inAuction } from "./kit";
import { TEAM_COLORS } from "./demo";

const DEMO_TEAMS = ["Harbour Hawks", "Mango City XI", "Night Riders", "Royal Strikers", "Coastal Kings"].map((name, i) => ({ name, color: TEAM_COLORS[i], logoUrl: "" }));

/** A bidding war that plays by itself: what an auction here looks like. */
const DemoRoom: React.FC = () => {
  const [bid, setBid] = React.useState({ team: 1, amount: 12000 });
  React.useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      setBid((now) => {
        const team = (now.team + 1 + Math.floor(Math.random() * (DEMO_TEAMS.length - 1))) % DEMO_TEAMS.length;
        return { team, amount: now.amount >= 40000 ? 5000 : now.amount + 1000 };
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <Box aria-hidden>
      <Typography sx={{ ...poster, color: A.marigold, fontVariantNumeric: "tabular-nums", fontSize: { xs: 50, sm: 74 } }}>{amountText(bid.amount, "pts")}</Typography>
      <Typography sx={{ mt: 0.5, color: "#fff", fontWeight: 700, fontSize: { xs: 17, sm: 20 } }}>{DEMO_TEAMS[bid.team].name}</Typography>
      <Box sx={{ mt: { xs: 3, sm: 4 }, display: "flex", justifyContent: "space-between", gap: 1, maxWidth: 460 }}>
        {DEMO_TEAMS.map((t, i) => <Paddle key={t.name} team={t} size="17%" up={i === bid.team} />)}
      </Box>
    </Box>
  );
};

const STATUS: Record<AuctionCard["status"], string> = { setup: "Getting ready", live: "Live now", paused: "On a break", done: "Finished" };

const AuctionRow: React.FC<{ card: AuctionCard; mine?: boolean }> = ({ card, mine }) => {
  const live = card.status === "live" || card.status === "paused";
  return (
    <Box
      component={RouterLink}
      to={`/auction/${card.code}${mine ? "/desk" : ""}`}
      sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1.5, color: A.ink, textDecoration: "none", borderTop: `1px solid ${A.line}`, "&:first-of-type": { borderTop: 0, pt: 0 }, "&:last-of-type": { pb: 0 }, "&:focus-visible": { outline: `3px solid ${A.marigoldDeep}`, outlineOffset: 2 } }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.25, overflowWrap: "anywhere" }}>{card.name}</Typography>
        <Note>{[live || mine ? STATUS[card.status] : "", card.practice ? "Practice" : "", card.city, whenText(card.startsAt)].filter(Boolean).join(", ")}</Note>
      </Box>
      <Box sx={{ display: "flex", gap: 0.5, flex: "none" }}>
        {card.teams.slice(0, 4).map((t) => <Paddle key={t.name} team={t} size={30} up={live} />)}
        {card.teams.length > 4 && <Note sx={{ alignSelf: "center" }}>+{card.teams.length - 4}</Note>}
      </Box>
    </Box>
  );
};

const CAN = [
  ["Teams bid from their own phone", "Each team gets a private link. No app and no account needed. Or raise hands and enter the bids yourself."],
  ["Nobody overspends", "The app keeps enough in every purse to fill the squad, and shows each team its highest possible bid."],
  ["Bids for you, up to your top price", "A team sets a secret top price for a player. The app bids for it and never goes over."],
  ["Real figures on the big screen", "Players with a profile show their runs and wickets from matches scored in this app."],
  ["TV, projector and YouTube", "A full-screen view for the hall, and a see-through one to lay over your live video."],
  ["Fans join in", "People watching guess the final price, collect points and cheer."],
  ["From hammer to first ball", "One button turns the squads into a tournament, ready to score."],
] as const;

/** /auction -- start one, open one, or watch. */
const AuctionHome: React.FC = () => {
  const navigate = useNavigate();
  const { busy, run, say, toast } = useDo();
  const [code, setCode] = React.useState("");
  const signedIn = AuthService.isLoggedIn();
  const { data, error } = useSWR(["auctions", signedIn], () => AuctionService.list());
  const practice = async () => {
    if (!signedIn) {
      navigate("/login", { state: { next_redirect: "/auction?practice=1" } });
      return;
    }
    const made = await run(() => AuctionService.create({ practice: true }));
    if (made) navigate(`/auction/${made.code}/desk`);
  };
  // Back from signing in to try one.
  const [params, setParams] = useSearchParams();
  const wantsPractice = params.get("practice") === "1";
  React.useEffect(() => {
    if (!wantsPractice) return;
    setParams({}, { replace: true });
    if (AuthService.isLoggedIn()) void practice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsPractice]);
  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (/^A[A-Z0-9]{6}$/.test(clean)) navigate(`/auction/${clean}`);
    else say("An auction code has 7 letters and figures and starts with A.", true);
  };
  const list = (title: string, cards: AuctionCard[] | undefined, mine = false) =>
    cards?.length ? <Panel title={title}>{cards.map((c) => <AuctionRow key={c.code} card={c} mine={mine} />)}</Panel> : null;

  return (
    <>
      <MetaHelmet
        pageTitle="Cricket player auction: live bidding for your tournament"
        description="Hold a cricket player auction online. Teams bid from their phones, purses are kept for you, with a big screen, a YouTube overlay and squads that go straight into your tournament. Free."
        canonical="/auction"
      />
      <AuctionFrame back="/" bare>
        <Box sx={{ background: A.velvet, color: "#fff" }}>
          <Box sx={{ maxWidth: 1000, mx: "auto", px: { xs: 1.75, sm: 2.5 }, pt: { xs: 2.5, sm: 5 }, pb: { xs: 3.5, sm: 6 }, display: "grid", gap: { xs: 4, md: 6 }, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.1fr) minmax(0,1fr)" }, alignItems: "center" }}>
            <Box>
              <Typography component="h2" sx={{ ...poster, color: "#fff", fontSize: { xs: 40, sm: 60 } }}>Your players go under the hammer</Typography>
              <Typography sx={{ mt: 1.75, maxWidth: 460, fontSize: { xs: 16.5, sm: 18.5 }, lineHeight: 1.45, color: "rgba(255,255,255,.9)" }}>Add your teams and players, press start, and let them bid. Free for every tournament, with any number of teams up to 40.</Typography>
              <Box sx={{ mt: 2.75, display: "flex", flexWrap: "wrap", gap: 1.25 }}>
                <Button variant="contained" color="secondary" size="large" onClick={() => (signedIn ? navigate("/auction/new") : navigate("/login", { state: { next_redirect: "/auction/new" } }))} data-ga-click="auction_new" sx={{ minHeight: 54, fontSize: 17 }}>Create an auction</Button>
                <Button size="large" disabled={busy} onClick={practice} data-ga-click="auction_practice" sx={{ minHeight: 54, fontSize: 17, color: "#fff", border: "1.5px solid rgba(255,255,255,.55)", "&.Mui-disabled": { color: "#fff" } }}>{busy ? "Setting the stage" : "Try a practice auction"}</Button>
              </Box>
            </Box>
            <DemoRoom />
          </Box>
        </Box>
        <Box sx={{ width: "100%", maxWidth: 1000, mx: "auto", px: { xs: 1.75, sm: 2.5 }, py: { xs: 2.5, sm: 4 }, boxSizing: "border-box", display: "grid", gap: 2, gridTemplateColumns: "minmax(0,1fr)" }}>
          {!data && !error && <Box sx={{ display: "grid", placeItems: "center", py: 3 }}><AppSpinner size={30} /></Box>}
          {error && <Note>The list of auctions couldn't be loaded. Check your connection and reload the page.</Note>}
          {list("Your auctions", data?.mine, true)}
          {list("Live now", data?.live)}
          {list("Coming up", data?.soon)}
          <Panel title="Do you have a code?">
            <Box component="form" onSubmit={open} sx={{ display: "flex", gap: 1, maxWidth: 420 }}>
              <TextField value={code} onChange={(e) => setCode(e.target.value)} placeholder="AB2C3D4" inputProps={{ "aria-label": "Auction code", maxLength: 9, autoCapitalize: "characters", autoComplete: "off" }} size="small" />
              <Button type="submit" variant="contained" sx={{ flex: "none" }}>Open</Button>
            </Box>
          </Panel>
          {list("Finished", data?.done)}
          <Box component="section" sx={{ pt: 2 }}>
            <Typography component="h2" sx={{ ...poster, fontSize: { xs: 28, sm: 36 }, mb: 2 }}>What you get</Typography>
            <Box component="dl" sx={{ m: 0, display: "grid", columnGap: 5, rowGap: 2.25, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
              {CAN.map(([title, text]) => (
                <Box key={title}>
                  <Box component="dt" sx={{ fontWeight: 800, fontSize: 17 }}>{title}</Box>
                  <Box component="dd" sx={{ m: 0, mt: 0.4, color: A.text, fontSize: 15.5, lineHeight: 1.45 }}>{text}</Box>
                </Box>
              ))}
            </Box>
            <LinkButton to="/auction/new" variant="contained" sx={{ mt: 3 }}>Create an auction</LinkButton>
          </Box>
        </Box>
      </AuctionFrame>
      {toast}
    </>
  );
};

export default inAuction(AuctionHome);
