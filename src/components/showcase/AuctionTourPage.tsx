import React from "react";
import { Box, Button, Tab, Typography } from "@mui/material";
import type { AuctionState } from "../../services/AuctionService";
import { drawHighlightsCard, drawSoldCard, drawSquadCard } from "../../utils/auctionCards";
import { auctionHighlights } from "../../utils/auctionHighlights";
import { amountText } from "../../utils/auctionMoney";
import { TeamsBoard, TeamsView } from "../auction/AllTeams";
import { A, AuctionFrame, figures, inAuction, LinkButton, Note, Paddle, poster } from "../auction/kit";
import { BigScreen } from "../auction/ScreenPage";
import { squadOf } from "../auction/Squads";
import Stage from "../auction/Stage";
import MetaHelmet from "../MetaHelmet";
import { darkBoardBackground } from "../ui/Pavilion";
import SlideTabs from "../ui/SlideTabs";
import { bid, finishedDemo, leading, MY_TEAM, priceNow, startDemo, step } from "./demoAuction";
import { Drawn, Figures, Hero, More, Playground, Points, Questions, Section, Steps, useSeen } from "./parts";

const BEAT_MS = 1700;

/** A 16:9 picture of the hall's screen. Its sizes are in hundredths of its width (ScreenPage.tsx). */
const Hall: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box sx={{ containerType: "inline-size", borderRadius: "12px", overflow: "hidden", background: darkBoardBackground, aspectRatio: "16 / 9", color: "#fff" }}>
    <Box sx={{ "--u": "1cqw", height: "100%" }}>{children}</Box>
  </Box>
);

type View = "team" | "hall" | "board" | "fans";
const VIEWS: Record<View, string> = {
  team: "What a team owner has in hand. This one is yours: press Bid and beat the other three.",
  hall: "On the projector or TV in the hall. It also reads names and bids aloud.",
  board: "Between two players the organizer can show every team: money left, and who they bought.",
  fans: "What everyone else sees, at home or in the last row. No account needed.",
};

const LiveDemo: React.FC = () => {
  const { ref, near } = useSeen<HTMLDivElement>();
  const [view, setView] = React.useState<View>("team");
  const [state, setState] = React.useState<AuctionState>(startDemo);
  const quiet = React.useRef(0);
  React.useEffect(() => {
    if (!near) return undefined;
    const timer = window.setInterval(() => {
      setState((now) => {
        const next = step(now, quiet.current, Math.random());
        quiet.current = next === now ? quiet.current + 1 : 0;
        return next;
      });
    }, BEAT_MS);
    return () => window.clearInterval(timer);
  }, [near]);
  const { live } = state;
  const me = state.teams.find((t) => t.id === MY_TEAM)!;
  const mine = leading(state) === MY_TEAM;
  const open = live?.phase === "bidding";
  const price = priceNow(state);
  const button = { width: "100%", minHeight: { xs: 54, sm: 62 }, borderRadius: "18px", ...poster, fontSize: { xs: 21, sm: 23 } } as const;
  return (
    <Box ref={ref}>
      <SlideTabs value={view} onChange={(_, v) => setView(v)} aria-label="Who is looking" fill sx={{ mb: 1.5 }}>
        <Tab value="team" label="Team owner" />
        <Tab value="hall" label="Big screen" />
        <Tab value="board" label="All teams" />
        <Tab value="fans" label="Everyone" />
      </SlideTabs>
      <Note sx={{ mb: 1.75, fontSize: 15.5 }}>{VIEWS[view]}</Note>
      {view === "team" && (
        <Box sx={{ maxWidth: 440, mx: "auto", display: "grid", gap: 1.5 }}>
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
            <Paddle team={me} size={40} up={open && mine} />
            <Box>
              <Typography sx={{ fontSize: 15 }}><Box component="b" sx={{ ...figures, fontSize: 20 }}>{amountText(me.left, "pts")}</Box> left, {me.count} of {state.auction.maxSquad} players</Typography>
              <Note>{me.name}, highest bid you can make: {amountText(me.maxBid, "pts")}</Note>
            </Box>
          </Box>
          <Stage state={state} offset={0} compact narrow />
          {open && mine
            ? <Box role="status" sx={{ ...button, display: "grid", placeItems: "center", color: "#fff", background: A.sold }}>You have the highest bid</Box>
            : <Button variant="contained" color="secondary" data-ga-click="showcase_auction_bid" disabled={!open || me.maxBid < price} onClick={() => { quiet.current = 0; setState((now) => bid(now, MY_TEAM)); }} sx={button}>{open ? `Bid ${amountText(price, "pts")}` : live?.soldTo === MY_TEAM ? "Yours!" : "Sold"}</Button>}
        </Box>
      )}
      {view === "hall" && <Hall><BigScreen state={state} offset={0} /></Hall>}
      {view === "board" && (
        <>
          <Box sx={{ display: { xs: "none", sm: "block" } }}><Hall><Box sx={{ height: "100%", boxSizing: "border-box", p: "2.4cqw", display: "flex", flexDirection: "column", fontFamily: "inherit" }}><TeamsBoard state={state} /></Box></Hall></Box>
          <Box sx={{ display: { sm: "none" } }}><TeamsView state={state} /></Box>
        </>
      )}
      {view === "fans" && <Box sx={{ maxWidth: 620, mx: "auto" }}><Stage state={state} offset={0} /></Box>}
    </Box>
  );
};

const STEPS = [
  ["Make the auction", "Name, teams, purse and base price. Three short steps."],
  ["Bring the players in", "Type or paste names, open an Excel file, take them from one of your tournaments, or share a link where players register with their photo."],
  ["Send the links", "Each team gets its own private bidding link on WhatsApp. No app and no account needed."],
  ["Press start", "Call a player, watch the bids come in, press Sold. The app keeps every purse for you."],
  ["Play", "One button turns the squads into a tournament, ready for the first ball."],
] as const;

const BEFORE = [
  ["Categories and base prices", "Give Star, A or B players their own base price and a limit per team. Any player can have a price of their own."],
  ["Players register themselves", "With a photo, your own questions and an entry fee by UPI. The money goes straight to you."],
  ["Kept players and last season", "Teams keep players before the start. Start from last season's auction and give teams right to match cards."],
  ["Reminders", "People who tap \"Remind me\" are told half an hour before, when it starts and when the squads are ready."],
] as const;
const DURING = [
  ["Bids for you, up to your top price", "A team sets a secret top price. The app bids one step at a time and never goes over it."],
  ["Nobody can overspend", "The app holds back enough of every purse to fill the squad, and shows each team its highest possible bid."],
  ["Raise hands instead", "Prefer paddles in the hall? The auctioneer taps the team that bids, or uses the keyboard."],
  ["Clock, pause and undo", "A clock for each bid, a pause for tea, and one tap to take back a bid or a sale."],
  ["It speaks", "The browser on the desk or the big screen reads out each player's name, role and base price, and who bought them."],
  ["Something for the fans", "They guess the final price, collect points and send cheers to the big screen."],
] as const;
const AFTER = [
  ["Every bid on record", "Who bid what and when, open to everyone. No arguments afterwards."],
  ["Unsold round", "Bring unsold players back, at a lower price if you like."],
  ["Trades", "Two teams agree to swap players, and the organizer has the last word."],
  ["PDF, Excel and pictures", "All squads as a file, and pictures made for WhatsApp."],
] as const;

const QUESTIONS = [
  ["What does it cost?", "Nothing. Up to 40 teams and 1,000 players in one auction."],
  ["Does everyone need the app?", "No. Teams bid and people watch in the browser of their phone. Only the organizer needs an account."],
  ["What if the internet drops?", "Bids are kept on the server. When the phone is back online it shows where the auction is now."],
  ["Can I try it first?", "Yes. A practice auction comes with teams and players, and the teams bid by themselves. It deletes itself after three days."],
  ["Can two people run it?", "Yes. Send your helper the helper link. They can run the whole auction. Only you can delete it."],
  ["Who can see the phone numbers of the players?", "Only the organizer and helpers. They are never shown on the public page."],
  ["Points or rupees?", "Either, or dollars. The amounts are for the auction only: the app never moves any money."],
] as const;

/** /player-auction -- what an auction is like, with one to play with. */
const AuctionTourPage: React.FC = () => {
  const [done] = React.useState(finishedDemo);
  const team = done.teams.find((t) => t.id === MY_TEAM)!;
  const best = [...done.players].sort((a, b) => b.price - a.price)[0];
  const sold = done.players.filter((p) => p.status === "sold");
  return (
    <>
      <MetaHelmet pageTitle="Cricket player auction app: free live bidding from every phone" description="Run your cricket player auction online for free. Teams bid from their phones, a big screen for the hall, an overlay for YouTube, purses kept for you and squads ready for the tournament. Try it on the page." canonical="/player-auction" />
      <AuctionFrame title="Player auction tour" back="/auction">
        <Box sx={{ display: "grid", gap: { xs: 2, sm: 2.5 }, gridTemplateColumns: "minmax(0,1fr)" }}>
          <Hero
            title="Auction night, without the calculator"
            text="Teams bid from their phones, the hall watches the big screen, and the app keeps every purse and squad. When the hammer rests, the tournament is ready."
            actions={<><LinkButton to="/auction/new" variant="contained" color="secondary" size="large" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 } }}>Create an auction</LinkButton><LinkButton to="/auction?practice=1" size="large" sx={{ minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 }, color: "#fff", border: "1.5px solid rgba(255,255,255,.55)" }}>Try a practice auction</LinkButton></>}
            aside={<Figures items={[["40", "teams at most"], ["1,000", "players at most"], ["0", "apps to install for teams"], ["Free", "for every tournament"]]} />}
          />
          <Section title="Bid on a player right now" text="A small auction with invented teams runs here on the page. Look at it through four pairs of eyes.">
            <Playground height={{ xs: 560, md: 540 }}><LiveDemo /></Playground>
          </Section>
          <Section title="How it goes"><Steps items={STEPS} /></Section>
          <Section title="Before the auction"><Points items={BEFORE} /></Section>
          <Section title="While you bid"><Points items={DURING} /></Section>
          <Section title="Afterwards"><Points items={AFTER} /></Section>
          <Section title="Pictures people send on" text="The app draws them, ready for WhatsApp and Instagram. These three are from the demo.">
            <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(3, minmax(0,1fr))" }, maxWidth: { xs: 420, sm: "none" }, mx: "auto" }}>
              <Drawn ratio="4 / 5" label="Every sold player" alt={`${best.name}, sold for ${amountText(best.price, "pts")}`} draw={() => drawSoldCard(best, done.teams.find((t) => t.id === best.teamId)!, done.auction)} />
              <Drawn ratio="4 / 5" label="Every squad" alt={`The squad of ${team.name}`} draw={() => drawSquadCard(team, squadOf(done, team.id), done.auction)} />
              <Drawn ratio="4 / 5" label="The highlights" alt="The highlights of the auction" draw={() => drawHighlightsCard(auctionHighlights(done), `${sold.length} players sold for ${amountText(sold.reduce((n, p) => n + p.price, 0), "pts")}`, done.auction)} />
            </Box>
          </Section>
          <Section title="On your live stream" text="Add the auction's own layer to OBS or another program. The player, the price and the leading team show at the bottom of your video. The link is on the Links tab of your auction.">
            <LinkButton to="/stream-graphics" variant="outlined">See all stream graphics</LinkButton>
          </Section>
          <Questions items={QUESTIONS} />
          <More not="/player-auction" />
        </Box>
      </AuctionFrame>
    </>
  );
};

export default inAuction(AuctionTourPage);
