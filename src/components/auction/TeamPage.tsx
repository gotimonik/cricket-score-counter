import React from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, IconButton, Tab, Typography } from "@mui/material";
import { StarBorderRounded, StarRounded, VolumeOffRounded, VolumeUpRounded } from "@mui/icons-material";
import AuctionService, { type AuctionPlayer } from "../../services/AuctionService";
import useAuction, { rememberKey, rememberTeam, useSecondsLeft } from "../../hooks/useAuction";
import useUrlTab from "../../hooks/useUrlTab";
import { amountText } from "../../utils/auctionMoney";
import { bidProblem, nextBid } from "../../utils/auctionRules";
import { auctionSounds, speak, unlockSound } from "../../utils/auctionSound";
import AppSpinner from "../AppSpinner";
import SlideTabs from "../ui/SlideTabs";
import MetaHelmet from "../MetaHelmet";
import { AmountField } from "./fields";
import { A, AuctionFrame, Empty, figures, LinkButton, Note, Paddle, Panel, poster, useDo, inAuction, RoundButton } from "./kit";
import { TeamsView } from "./AllTeams";
import { BestSquad } from "./FanCorner";
import { SquadCardButton } from "./Results";
import Stage, { leaderOf, playerOnStage, teamById } from "./Stage";
import { balanceText, missingText, PlayerRow, PlayersList, squadOf } from "./Squads";
import { TeamTrades } from "./Trades";
import { announce, callText, keepSound, readSound } from "./voice";

const TABS = ["bid", "players", "teams"] as const;

/** Players this team wants, kept on this phone only: other teams never see it. */
const useWishes = (code: string) => {
  const name = `csc-auction-wishes:${code}`;
  const [wishes, setWishes] = React.useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(name) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const toggle = (id: string) =>
    setWishes((all) => {
      const next = all.includes(id) ? all.filter((x) => x !== id) : [...all, id];
      try {
        localStorage.setItem(name, JSON.stringify(next));
      } catch {
        // Only for this visit then.
      }
      return next;
    });
  return { wishes, toggle };
};

/** /auction/:code/team?key= -- a team's own page: one big button to bid. */
const TeamPage: React.FC = () => {
  const code = String(useParams().code ?? "").toUpperCase();
  const [params] = useSearchParams();
  const authKey = React.useMemo(() => rememberKey(code, "team", params.get("key")), [code, params]);
  const doing = useDo();
  const { run, busy, toast } = doing;
  const [sound, setSound] = React.useState(() => readSound("team", true));
  const [tab, setTab] = useUrlTab<(typeof TABS)[number]>("tab", TABS, "bid");
  const { wishes, toggle } = useWishes(code);
  const [autoMax, setAutoMax] = React.useState(0);
  const [wanted, setWanted] = React.useState<number | null>(null);
  const [autoOpen, setAutoOpen] = React.useState(false);
  const { state, problem, online, offset, show, reload } = useAuction(code, {
    key: authKey,
    onEvent: (event, now) => {
      if (event.kind === "open") {
        setAutoMax(0);
        setWanted(null);
        setAutoOpen(false);
        if (event.playerId && wishes.includes(event.playerId)) navigator.vibrate?.([120, 80, 120]);
      }
      if (event.kind === "bid" && event.teamId !== now.me.teamId) {
        const before = now.live?.bids[now.live.bids.length - 2];
        if (before?.teamId === now.me.teamId) navigator.vibrate?.(180);
      }
      if (event.kind === "sold" || event.kind === "unsold") setAutoMax(0);
      if (!sound) return;
      if (event.kind === "bid") auctionSounds.bid();
      if (event.kind === "sold") auctionSounds.sold();
      if (event.kind === "unsold") auctionSounds.unsold();
      if (event.kind === "open") auctionSounds.open();
      announce(event, now);
    },
  });
  const loadedAuto = state?.me.autoMax ?? 0;
  React.useEffect(() => setAutoMax(loadedAuto), [loadedAuto]);
  const left = useSecondsLeft(state?.live?.endsAt, offset);

  const me = state ? teamById(state, state.me.teamId) : undefined;
  const seen = state && me ? JSON.stringify({ code, name: state.auction.name, team: me.name, color: me.color, logoUrl: me.logoUrl }) : "";
  React.useEffect(() => {
    if (seen) rememberTeam(JSON.parse(seen));
  }, [seen]);
  if (!state || !me) {
    return (
      <AuctionFrame title="Your team">
        {state ? <Empty title="This link doesn't work any more" text="Ask the organizer to send your team's bidding link again."><LinkButton to={`/auction/${code}`} variant="contained">Watch the auction</LinkButton></Empty>
          : problem ? <Empty title="The auction didn't open" text={problem}><Button variant="contained" data-loads onClick={() => void reload()}>Try again</Button></Empty>
          : <Box sx={{ display: "grid", placeItems: "center", py: 8 }}><AppSpinner size={34} /></Box>}
      </AuctionFrame>
    );
  }

  const { auction, live, status } = state;
  const { unit } = auction;
  const player = playerOnStage(state);
  const top = live?.bids[live.bids.length - 1];
  const next = live ? nextBid(auction.steps, top?.amount ?? null, live.base) : 0;
  const bidding = status === "live" && live?.phase === "bidding" && player;
  const leading = leaderOf(state)?.id === me.id;
  const no = player ? bidProblem(auction, me, player.category, next) : "";
  const timeUp = left === 0;
  const squad = squadOf(state, me.id);
  const jumps = bidding && !leading && !no ? [2, 4].map((n) => Array.from({ length: n }).reduce<number>((x) => nextBid(auction.steps, x, 0), next)).filter((x, i, all) => x <= me.maxBid && all.indexOf(x) === i) : [];
  const bid = (amount: number) => {
    unlockSound();
    return run(() => AuctionService.bid(code, authKey, amount));
  };
  const setAuto = async (max: number) => {
    const r = await run(() => AuctionService.auto(code, authKey, max), max ? "The app bids for you now" : "Automatic bids are off");
    if (r) {
      setAutoMax(r.autoMax);
      setAutoOpen(false);
    }
  };
  const missing = status === "done" ? "" : missingText(state, me);
  const star = (p: AuctionPlayer) => (
    <IconButton aria-label={wishes.includes(p.id) ? `Take ${p.name} off your wish list` : `Put ${p.name} on your wish list`} aria-pressed={wishes.includes(p.id)} onClick={() => toggle(p.id)} sx={{ width: 44, height: 44 }}>
      {wishes.includes(p.id) ? <StarRounded sx={{ color: A.goldDeep }} /> : <StarBorderRounded />}
    </IconButton>
  );
  const button = { width: "100%", minHeight: { xs: 56, sm: 86 }, borderRadius: "18px", ...poster, fontSize: { xs: 22, sm: 32 } } as const;

  const wishList = state.players.filter((p) => wishes.includes(p.id));
  return (
    <>
      <MetaHelmet pageTitle={`${me.name} in ${auction.name}`} canonical={`/auction/${code}`} robots="noindex,nofollow" />
      <AuctionFrame title={me.name} back={`/auction/${code}`} line={(
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
          <Paddle team={me} size={40} up={Boolean(bidding && leading)} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 15, lineHeight: 1.35 }}><Box component="b" sx={{ ...figures, fontSize: 20 }}>{amountText(me.left, unit)}</Box> left, {squad.length} of {auction.maxSquad} players</Typography>
            <Note>{status === "done" ? "The auction is over" : me.maxBid ? `Highest bid you can make: ${amountText(me.maxBid, unit)}` : "Your squad is full"}</Note>
          </Box>
        </Box>
      )} actions={<RoundButton aria-label={sound ? "Sound off" : "Sound on"} onClick={() => { unlockSound(); if (sound) speak(""); else if (live?.phase === "bidding") speak(callText(state)); keepSound("team", !sound); setSound(!sound); }}>{sound ? <VolumeUpRounded /> : <VolumeOffRounded />}</RoundButton>}>
        {!online && <Alert severity="warning" sx={{ mb: 1.5 }}>No connection. Trying again.</Alert>}
        <SlideTabs value={tab} onChange={(_, t) => setTab(t)} aria-label="Show" fill sx={{ mb: 1.5 }}>
          <Tab value="bid" label={status === "done" ? "Squad" : "Bid"} />
          <Tab value="players" label="Players" />
          <Tab value="teams" label="Teams" />
        </SlideTabs>

        {tab === "bid" && (
          <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: "minmax(0,1fr)" }}>
            <Stage
              state={state}
              offset={offset}
              compact
              idle={<Box><Typography sx={{ ...poster, color: "#fff", fontSize: 28 }}>{status === "setup" ? "The auction hasn't started" : status === "done" ? "The auction is over" : status === "paused" ? "A short break" : "The next player is coming"}</Typography><Typography sx={{ mt: 1, color: "rgba(255,255,255,.88)" }}>{status === "setup" ? "Look at the players and put a star on the ones you want." : status === "done" ? "Your squad is below." : "Keep this page open."}</Typography></Box>}
            />
            {status === "live" && live?.phase === "rtm" && live.rtmTeamId === me.id && (
              <Panel title={`${player?.name} was yours last season`}>
                <Note sx={{ mb: 1.5 }}>Take the player back for {amountText(top?.amount ?? 0, unit)}? You have {me.rtmLeft} right to match {me.rtmLeft === 1 ? "card" : "cards"} left.</Note>
                <Box sx={{ display: "flex", gap: 1 }}>
                  <Button variant="contained" color="secondary" disabled={busy} sx={{ flex: 1, minHeight: { xs: 48, sm: 56 } }} onClick={() => run(() => AuctionService.rtm(code, authKey, true))}>Yes, take back</Button>
                  <Button variant="outlined" disabled={busy} sx={{ flex: 1, minHeight: { xs: 48, sm: 56 } }} onClick={() => run(() => AuctionService.rtm(code, authKey, false))}>Let go</Button>
                </Box>
              </Panel>
            )}
            {status === "live" && live?.phase === "rtm" && live.rtmTeamId !== me.id && <Alert severity="info">{teamById(state, live.rtmTeamId)?.name} may match this price. One moment.</Alert>}
            {status === "paused" && live && <Alert severity="info">The auction is paused.</Alert>}
            {bidding && !auction.phoneBids && <Alert severity="info">Raise your hand to bid. The auctioneer enters it.</Alert>}
            {bidding && auction.phoneBids && (
              // Within reach of the thumb, whatever the size of the phone.
              <Box sx={{ position: "sticky", bottom: "calc(var(--app-bottom-inset, 0px) + 8px)", zIndex: 4, display: "grid", gap: 1, p: 1, m: -1, borderRadius: "18px", background: "rgba(243,247,245,.95)" }}>
                {leading ? (
                  <Box role="status" sx={{ ...button, display: "grid", placeItems: "center", textAlign: "center", color: "#fff", background: A.sold }}>You have the highest bid</Box>
                ) : no ? (
                  <Box role="status" sx={{ ...button, fontSize: 19, fontWeight: 750, lineHeight: 1.25, px: 2, display: "grid", placeItems: "center", textAlign: "center", color: A.ink, background: "#dfe8e4", boxSizing: "border-box" }}>{no}</Box>
                ) : (
                  <Button variant="contained" color="secondary" disabled={busy || timeUp} onClick={() => bid(next)} data-ga-click="auction_bid" sx={{ ...button, "&:active": { transform: "scale(.98)" } }}>{timeUp ? "Time is up" : `Bid ${amountText(next, unit)}`}</Button>
                )}
                {(jumps.length > 0 || !no) && !timeUp && (
                  <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                    {jumps.map((x) => <Button key={x} variant="outlined" disabled={busy} onClick={() => bid(x)} sx={{ flex: 1, px: 1 }}>{amountText(x, unit)}</Button>)}
                    <Button variant={autoMax ? "contained" : "outlined"} aria-expanded={autoOpen} onClick={() => setAutoOpen((x) => !x)} sx={{ flex: 1.4, px: 1 }}>{autoMax ? `Bidding up to ${amountText(autoMax, unit)}` : "Bid for me"}</Button>
                  </Box>
                )}
                {autoOpen && (
                  <Panel title="Bid for me">
                    <Note sx={{ mb: 1.25 }}>Set your top price for {player?.name}. The app bids one step at a time, only when needed. No one else sees it, not even the organizer.</Note>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                      <AmountField size="small" label="Top price" value={wanted ?? (autoMax || null)} onChange={setWanted} />
                      <Button variant="contained" disabled={busy || !wanted} onClick={() => wanted && setAuto(wanted)} sx={{ flex: "none" }}>Start</Button>
                    </Box>
                    {autoMax > 0 && <Button disabled={busy} onClick={() => setAuto(0)} sx={{ mt: 0.5 }}>Stop bidding for me</Button>}
                  </Panel>
                )}
              </Box>
            )}
            <TeamTrades state={state} code={code} authKey={authKey} show={show} doing={doing} />
            <Panel title={`My squad in ${auction.name}`} aside={<SquadCardButton state={state} team={me} big={status === "done"} />}>
              {squad.length ? (
                <>
                  <Note>{[balanceText(squad), missing].filter(Boolean).join(". ")}</Note>
                  <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 0.5, p: 0 }}>{squad.map((p) => <PlayerRow key={p.id} state={state} player={p} hideTeam />)}</Box>
                </>
              ) : <Note>The players you win appear here.</Note>}
            </Panel>
            {status === "done" && <BestSquad state={state} />}
            {status !== "done" && <Panel title="My wish list">
              {wishList.length ? <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>{wishList.map((p) => <PlayerRow key={p.id} state={state} player={p} aside={star(p)} />)}</Box>
                : <><Note sx={{ mb: 1 }}>Put a star on the players you want. Your phone buzzes when one is called. Only you see this list.</Note><Button variant="outlined" onClick={() => setTab("players")}>Choose players</Button></>}
            </Panel>}
          </Box>
        )}
        {tab === "players" && <Panel><PlayersList state={state} players={state.players} aside={star} /></Panel>}
        {tab === "teams" && <TeamsView state={state} />}
      </AuctionFrame>
      {toast}
    </>
  );
};

export default inAuction(TeamPage);
