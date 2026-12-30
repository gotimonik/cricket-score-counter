import React from "react";
import { useParams } from "react-router-dom";
import { Alert, Box, Button, Tab, Typography } from "@mui/material";
import { IosShareRounded, VolumeOffRounded, VolumeUpRounded } from "@mui/icons-material";
import useSWR from "swr";
import AuctionService, { type AuctionLogRow, type AuctionPlayer, type AuctionState } from "../../services/AuctionService";
import FollowButton from "../follow/FollowButton";
import useAuction from "../../hooks/useAuction";
import useUrlTab from "../../hooks/useUrlTab";
import { isLate, isQuiet } from "../../utils/auctionQuiet";
import { amountText } from "../../utils/auctionMoney";
import { auctionSounds, speak, unlockSound } from "../../utils/auctionSound";
import { APP_URL } from "../../utils/constant";
import { copyText, shareNative } from "../../utils/share";
import { readSponsors } from "../../utils/sponsors";
import SponsorStrip from "../tournament/SponsorStrip";
import AppSpinner from "../AppSpinner";
import SlideTabs from "../ui/SlideTabs";
import MetaHelmet from "../MetaHelmet";
import { CheerBar, CheerCloud, BestSquad, GuessGame } from "./FanCorner";
import { Notice, A, AuctionFrame, Empty, figures, LinkButton, Note, Panel, poster, useDo, whenText, inAuction, RoundButton } from "./kit";
import { Downloads, Results, SoldCardDialog, SquadCardButton } from "./Results";
import Stage from "./Stage";
import { TeamsView } from "./AllTeams";
import { PlayersList } from "./Squads";
import { TradeRow } from "./Trades";
import { announce, callText } from "./voice";

const TABS = ["live", "teams", "players", "record"] as const;

const sentence = (l: AuctionLogRow, unit: string): string => {
  const amount = amountText(l.amount, unit);
  switch (l.kind) {
    case "open": return `${l.player} was called at ${amount}`;
    case "bid": return `${l.team} bid ${amount} for ${l.player}${l.by === "auto" ? " (automatic)" : l.by === "host" ? " (entered by the auctioneer)" : ""}`;
    case "sold": return `${l.player} sold to ${l.team} for ${amount}${l.note ? " with a right to match card" : ""}`;
    case "unsold": return `${l.player} went unsold`;
    case "undo": return l.team ? `The bid of ${l.team} for ${l.player} (${amount}) was taken back` : `The result of ${l.player} was taken back`;
    case "kept": return `${l.team} kept ${l.player} for ${amount}`;
    case "fix": return l.team ? `The organizer put ${l.player} in ${l.team} for ${amount}` : `The organizer changed ${l.player}: ${l.note.toLowerCase()}`;
    case "round": return `${l.amount} unsold players came back${l.note ? `. ${l.note}` : ""}`;
    case "trade": return `Trade between ${l.team}: ${l.player}${l.amount ? `, and ${amount}` : ""}`;
    default: return "";
  }
};

/** Every bid, for everyone to check. */
const Record: React.FC<{ state: AuctionState }> = ({ state }) => {
  const { data, error } = useSWR(["auction-log", state.code, state.live?.phase, state.live?.playerId], () => AuctionService.log(state.code), { keepPreviousData: true });
  if (error) return <Note>The record couldn't be loaded.</Note>;
  if (!data) return <AppSpinner size={26} />;
  return (
    <Panel title="Every bid, open to everyone">
      {data.log.length ? (
        <Box component="ol" reversed sx={{ listStyle: "none", m: 0, p: 0 }}>
          {data.log.map((l) => (
            <Box component="li" key={l.id} sx={{ display: "flex", gap: 1.5, py: 0.9, borderTop: `1px solid ${A.line}` }}>
              <Note sx={{ flex: "none", width: 66, fontVariantNumeric: "tabular-nums" }}>{new Date(l.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</Note>
              <Typography sx={{ fontSize: 15, lineHeight: 1.4, fontWeight: l.kind === "sold" ? 750 : 450, overflowWrap: "anywhere", minWidth: 0 }}>{sentence(l, state.auction.unit)}</Typography>
            </Box>
          ))}
        </Box>
      ) : <Note>Nothing has happened yet.</Note>}
    </Panel>
  );
};

/** Days, hours, minutes and seconds until the first player is called. */
const Countdown: React.FC<{ to: string | null; offset: number }> = ({ to, offset }) => {
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    if (!to) return undefined;
    const timer = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [to]);
  const left = to ? Math.floor((new Date(to).getTime() - Date.now() - offset) / 1000) : 0;
  if (!(left > 0)) return null;
  const parts = [[Math.floor(left / 86400), "days"], [Math.floor(left / 3600) % 24, "hours"], [Math.floor(left / 60) % 60, "min"], [left % 60, "sec"]] as const;
  return (
    <Box role="timer" aria-label={`Starts in ${parts.slice(0, 3).filter(([n]) => n).map(([n, unit]) => `${n} ${unit}`).join(" ") || "less than a minute"}`} sx={{ mt: 2, display: "flex", justifyContent: "center", gap: 1 }}>
      {parts.map(([n, unit]) => (
        <Box key={unit} aria-hidden sx={{ width: { xs: 62, sm: 78 }, py: 1, borderRadius: "12px", background: "rgba(255,255,255,.1)" }}>
          <Box sx={{ ...figures, color: A.gold, fontSize: { xs: 26, sm: 34 }, lineHeight: 1.1 }}>{String(n).padStart(2, "0")}</Box>
          <Box sx={{ fontSize: 13.5, color: "rgba(255,255,255,.88)" }}>{unit}</Box>
        </Box>
      ))}
    </Box>
  );
};

/** /auction/:code -- for everyone watching. */
const AuctionPage: React.FC = () => {
  const code = String(useParams().code ?? "").toUpperCase();
  const [sound, setSound] = React.useState(false);
  const [tab, setTab] = useUrlTab<(typeof TABS)[number]>("tab", TABS, "live");
  const [card, setCard] = React.useState<AuctionPlayer | null>(null);
  const { say, run, toast } = useDo();
  const { state, problem, online, offset, watching, cheer, onCheers, reload } = useAuction(code, {
    onEvent: (event, now) => {
      if (!sound) return;
      if (event.kind === "bid") auctionSounds.bid();
      if (event.kind === "sold") auctionSounds.sold();
      if (event.kind === "unsold") auctionSounds.unsold();
      announce(event, now);
    },
  });
  if (!state) {
    return <AuctionFrame>{problem ? <Empty title="The auction didn't open" text={problem}><Button variant="contained" data-loads onClick={() => void reload()}>Try again</Button></Empty> : <Box sx={{ display: "grid", placeItems: "center", py: 8 }}><AppSpinner size={34} /></Box>}</AuctionFrame>;
  }
  const { auction, status } = state;
  const sold = state.players.filter((p) => p.status === "sold").length;
  const switchSound = () => {
    unlockSound();
    if (sound) speak("");
    else if (state.live?.phase === "bidding") speak(callText(state));
    setSound(!sound);
  };
  const share = async () => {
    const url = `${APP_URL}/auction/${code}`;
    if ((await shareNative({ title: auction.name, text: `Watch ${auction.name} live`, url })) === "unsupported" && (await copyText(url))) say("Link copied");
  };
  const now = Date.now() + offset;
  const late = isLate(status, auction.startsAt, now);
  const quiet = isQuiet(status, state.touchedAt, now);
  const idle = late
    ? { title: "Not started yet", text: `It was planned for ${whenText(auction.startsAt)}. The organizer can start it any time.` }
    : status === "setup"
    ? { title: auction.startsAt ? `Starts ${whenText(auction.startsAt)}` : "Starting soon", text: "Keep this page open: it begins by itself." }
    : status === "done" ? { title: "The auction is over", text: `${sold} players found a team.` }
    : status === "paused" ? { title: "A short break", text: "The auction goes on in a moment." }
    : { title: "The next player is coming", text: "" };
  return (
    <>
      <MetaHelmet pageTitle={`${auction.name}: live player auction`} description={`Live bids, squads and results of ${auction.name}${auction.city ? ` in ${auction.city}` : ""}.`} canonical={`/auction/${code}`} robots={auction.visibility === "public" && !auction.practice ? "index,follow" : "noindex,nofollow"} />
      <AuctionFrame
        title={auction.name}
        line={<Note>{[auction.city, auction.organizerName ? `by ${auction.organizerName}` : "", status === "setup" ? "" : `${sold} of ${state.players.length} sold`, watching > 1 ? `${watching} watching` : ""].filter(Boolean).join(", ")}</Note>}
        actions={
          <>
            <RoundButton aria-label={sound ? "Sound off" : "Sound on"} onClick={switchSound}>{sound ? <VolumeUpRounded /> : <VolumeOffRounded />}</RoundButton>
            <RoundButton aria-label="Share" onClick={share}><IosShareRounded /></RoundButton>
          </>
        }
      >
        {(state.me.host || (auction.registration && status !== "done")) && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
            {state.me.host && <LinkButton to={`/auction/${code}/desk`} variant="contained">Open the auction desk</LinkButton>}
            {auction.registration && status !== "done" && <LinkButton to={`/auction/${code}/join`} variant="contained" color="secondary">Put my name in as a player</LinkButton>}
          </Box>
        )}
        {!online && <Alert severity="warning" sx={{ mb: 1.5 }}>No connection. Trying again.</Alert>}
        {quiet && (
          <Notice actions={state.me.owner || auction.practice ? undefined : <FollowButton kind="auction" id={code} sx={{ minHeight: { xs: 38, sm: 44 }, background: A.board, "&:hover": { background: "#1b4a3c" } }} />}>
            Nothing has happened here since {whenText(state.touchedAt ?? null)}. The organizer can carry on any time.
          </Notice>
        )}
        <SlideTabs value={tab} onChange={(_, t) => setTab(t)} aria-label="Auction" fill sx={{ mb: 2 }}>
          <Tab value="live" label={status === "done" ? "Result" : "Live"} />
          <Tab value="teams" label="Teams" />
          <Tab value="players" label="Players" />
          <Tab value="record" label="Record" />
        </SlideTabs>
        {tab === "live" && (
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", md: status === "done" ? "minmax(0,1fr)" : "minmax(0,1.5fr) minmax(0,1fr)" }, alignItems: "start" }}>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "minmax(0,1fr)" }}>
              <Box sx={{ position: "relative" }}>
                <Stage state={state} offset={offset} idle={<Box><Typography sx={{ ...poster, color: "#fff", fontSize: { xs: 29, sm: 40 }, textWrap: "balance" }}>{idle.title}</Typography>{idle.text && <Typography sx={{ mt: 1, color: "rgba(255,255,255,.88)" }}>{idle.text}</Typography>}
                    {status === "setup" && !late && <Countdown to={auction.startsAt} offset={offset} />}
                    {status === "setup" && !auction.practice && <FollowButton kind="auction" id={code} sx={{ mt: 2, minHeight: { xs: 40, sm: 46 } }} />}</Box>} />
                <CheerCloud onCheers={onCheers} />
              </Box>
              {(status === "live" || status === "paused") && !sound && <Button variant="outlined" startIcon={<VolumeUpRounded />} onClick={switchSound}>Hear the players' names</Button>}
              {(status === "live" || status === "paused") && <CheerBar cheer={cheer} />}
              {status === "done" && <Downloads state={state} />}
              {status === "done" && <BestSquad state={state} />}
              {status === "done" && <Results state={state} onPlayer={setCard} />}
              {state.trades.length > 0 && <Panel title="Trades">{state.trades.map((t) => <TradeRow key={t.id} state={state} trade={t} />)}</Panel>}
            </Box>
            {status !== "setup" && <GuessGame state={state} />}
          </Box>
        )}
        {tab === "teams" && <TeamsView state={state} onPlayer={setCard} aside={(t) => <SquadCardButton state={state} team={t} />} />}
        {tab === "players" && <Panel><PlayersList state={state} players={state.players} onPlayer={(p) => p.status === "sold" && setCard(p)} /></Panel>}
        {tab === "record" && <Record state={state} />}
        {auction.sponsors.length > 0 && <Box sx={{ mt: 2 }}><SponsorStrip sponsors={readSponsors(auction.sponsors)} /></Box>}
        {auction.previousCode && <LinkButton to={`/auction/${auction.previousCode}`} sx={{ mt: 2 }}>See last season's auction</LinkButton>}
        {state.me.admin && !auction.practice && <Button sx={{ mt: 2 }} color="error" onClick={async () => { if (await run(() => AuctionService.hide(code, !state.me.hidden), state.me.hidden ? "On the public list again" : "Off the public list")) void reload(); }}>Admin: {state.me.hidden ? "put back on the public list" : "take off the public list"}</Button>}
      </AuctionFrame>
      {card && <SoldCardDialog state={state} player={card} onClose={() => setCard(null)} />}
      {toast}
    </>
  );
};

export default inAuction(AuctionPage);
