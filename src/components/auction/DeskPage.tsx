import React from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Tab, Typography } from "@mui/material";
import { CheckCircleRounded, RadioButtonUncheckedRounded, RecordVoiceOverRounded, TvRounded, VoiceOverOffRounded } from "@mui/icons-material";
import AuctionService, { type AuctionPlayer } from "../../services/AuctionService";
import useAuction, { rememberKey } from "../../hooks/useAuction";
import useUrlTab from "../../hooks/useUrlTab";
import { auctionSounds, speak, unlockSound } from "../../utils/auctionSound";
import { isLate, isQuiet } from "../../utils/auctionQuiet";
import AppSpinner from "../AppSpinner";
import SlideTabs from "../ui/SlideTabs";
import ConfirmDialog from "../ConfirmDialog";
import MetaHelmet from "../MetaHelmet";
import { BoardSwitch } from "./AllTeams";
import DeskStage from "./DeskStage";
import { BestSquad } from "./FanCorner";
import { ShareLink } from "./fields";
import { Notice, A, AuctionFrame, Empty, LinkButton, Note, Panel, useDo, inAuction, RoundButton, whenText } from "./kit";
import PlayersDesk from "./PlayersDesk";
import { Downloads, Results, SoldCardDialog, TournamentPanel } from "./Results";
import SettingsDesk from "./SettingsDesk";
import { playerOnStage, teamById } from "./Stage";
import TeamsDesk from "./TeamsDesk";
import { announce, callText, keepSound, readSound } from "./voice";

const STATUS_TEXT = { setup: "Getting ready", live: "Live now", paused: "On a break", done: "Finished" } as const;
const TABS = ["auction", "players", "teams", "share", "settings"] as const;

/** /auction/:code/desk -- the organizer's side, and with ?key= the helper's. */
const DeskPage: React.FC = () => {
  const code = String(useParams().code ?? "").toUpperCase();
  const [params] = useSearchParams();
  const authKey = React.useMemo(() => rememberKey(code, "host", params.get("key")), [code, params]);
  const doing = useDo();
  const { run, busy, say, toast } = doing;
  const [tab, setTab] = useUrlTab<(typeof TABS)[number]>("tab", TABS, "auction");
  const soldPressed = React.useRef(false);
  const [voice, setVoice] = React.useState(() => readSound("desk", true));
  const { state, problem, online, offset, show, reload } = useAuction(code, {
    key: authKey,
    onEvent: (event, now) => {
      if (voice) announce(event, now);
      if (event.kind === "bid") auctionSounds.bid();
      if (event.kind === "sold") auctionSounds.sold();
      if (event.kind === "unsold") auctionSounds.unsold();
      if (event.kind === "bid" && event.by === "auto" && !now.auction.practice && soldPressed.current) say(`${teamById(now, event.teamId)?.name} just bid higher. Press Sold again when it is quiet.`);
      soldPressed.current = false;
    },
  });
  const [ending, setEnding] = React.useState(false);
  const [card, setCard] = React.useState<AuctionPlayer | null>(null);
  const act = React.useCallback((action: string, more: Record<string, unknown> = {}, done = "") => {
    unlockSound();
    soldPressed.current = action === "sold";
    return run(() => AuctionService.host(code, authKey, action, more), done);
  }, [authKey, code, run]);

  if (!state || !state.manage) {
    return (
      <AuctionFrame title="Auction desk">
        {state && !state.me.host ? (
          <Empty title="This desk belongs to the organizer" text="Sign in with the account that made the auction, or open the helper link they sent you."><LinkButton to={`/auction/${code}`} variant="contained">Watch the auction</LinkButton></Empty>
        ) : problem ? <Empty title="The auction didn't open" text={problem}><Button variant="contained" data-loads onClick={() => void reload()}>Try again</Button></Empty> : <Box sx={{ display: "grid", placeItems: "center", py: 8 }}><AppSpinner size={34} /></Box>}
      </AuctionFrame>
    );
  }

  const { auction, status, teams } = state;
  const onStage = state.live && (state.live.phase === "bidding" || state.live.phase === "rtm") ? playerOnStage(state) : null;
  const now = Date.now() + offset;
  const late = isLate(status, auction.startsAt, now);
  const quiet = isQuiet(status, state.touchedAt, now);
  const props = { state, code, authKey, show, doing };
  const ready = [
    { ok: teams.length >= 2, title: teams.length ? `${teams.length} ${teams.length === 1 ? "team" : "teams"}` : "Add the teams", tab: "teams" as const, todo: "At least two" },
    { ok: state.players.length > 0, title: state.players.length ? `${state.players.length} ${state.players.length === 1 ? "player" : "players"}` : "Add the players", tab: "players" as const, todo: "Type, paste, Excel or a registration link" },
    { ok: false, title: "Send the links", tab: "share" as const, todo: "Bidding links for teams, one link for everyone watching" },
  ];
  return (
    <>
      <MetaHelmet pageTitle={auction.name} canonical={`/auction/${code}`} robots="noindex,nofollow" />
      <AuctionFrame
        wide
        title={auction.name}
        line={<Note>{[quiet ? "Not finished yet" : late ? "Not started yet" : STATUS_TEXT[status], auction.city, state.players.length ? `${state.players.filter((p) => p.status === "sold").length} of ${state.players.length} sold` : ""].filter(Boolean).join(", ")}</Note>}
        actions={<><RoundButton aria-label={voice ? "Voice is on: turn it off" : "Voice is off: turn it on"} title="Reads each player's name aloud" aria-pressed={voice} onClick={() => { unlockSound(); if (voice) speak(""); else speak((state.live?.phase === "bidding" && callText(state)) || "The voice is on."); keepSound("desk", !voice); setVoice(!voice); }}>{voice ? <RecordVoiceOverRounded /> : <VoiceOverOffRounded />}</RoundButton><Button component="a" href={`/auction/${code}/screen`} target="_blank" rel="noopener" variant="outlined" startIcon={<TvRounded />} sx={{ flex: "none", display: { xs: "none", sm: "inline-flex" } }}>Big screen</Button></>}
      >
        <SlideTabs value={tab} onChange={(_, t) => setTab(t)} aria-label="Auction desk" fill sx={{ mb: 2 }}>
          <Tab value="auction" label="Auction" />
          <Tab value="players" label={state.pending ? `Players (${state.pending} new)` : "Players"} />
          <Tab value="teams" label={state.manage.trades.some((t) => t.status === "accepted") ? "Teams (1 trade)" : "Teams"} />
          <Tab value="share" label="Links" />
          <Tab value="settings" label="Settings" />
        </SlideTabs>
        {!online && <Alert severity="warning" sx={{ mb: 2 }}>No connection. Trying again; bids are safe on the server.</Alert>}

        {quiet && (
          <Notice actions={<Button variant="outlined" disabled={busy} onClick={() => setEnding(true)}>Finish the auction</Button>}>
            Nothing has happened since {whenText(state.touchedAt ?? null)}, so it isn't shown as live any more. Carry on and it is back, and everyone who follows it is told.
          </Notice>
        )}
        {late && tab !== "settings" && (
          <Notice actions={<Button variant="outlined" onClick={() => setTab("settings")}>Choose a new time</Button>}>
            The start time was {whenText(auction.startsAt)}. Start the auction, or choose a new time so nobody waits.
          </Notice>
        )}

        {tab === "auction" && (status === "live" || status === "paused") && <DeskStage state={state} offset={offset} act={act} busy={busy} onDone={() => setEnding(true)} />}
        {tab === "auction" && status === "setup" && (
          <Box sx={{ maxWidth: 620, mx: "auto", display: "grid", gap: 2 }}>
            <Panel title="Before you start">
              <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {ready.map((r) => (
                  <Box component="li" key={r.tab} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1.25, borderTop: `1px solid ${A.line}`, "&:first-of-type": { borderTop: 0 } }}>
                    {r.ok ? <CheckCircleRounded sx={{ color: A.sold }} /> : <RadioButtonUncheckedRounded sx={{ color: "#8d9b95" }} />}
                    <Box sx={{ flex: 1, minWidth: 0 }}><Typography sx={{ fontWeight: 750 }}>{r.title}</Typography>{!r.ok && <Note>{r.todo}</Note>}</Box>
                    <Button variant={r.ok ? "text" : "outlined"} onClick={() => setTab(r.tab)}>{r.ok ? "Change" : "Open"}</Button>
                  </Box>
                ))}
              </Box>
              <Button fullWidth variant="contained" color="secondary" disabled={busy || !ready[0].ok || !ready[1].ok} onClick={() => act("start")} sx={{ mt: 1.5, minHeight: { xs: 48, sm: 58 }, fontSize: { xs: 17, sm: 19 } }}>Start the auction</Button>
              {auction.practice && <Note sx={{ mt: 1.25 }}>This is a practice auction with invented teams and players. The teams bid by themselves, so you can try everything. It deletes itself after 3 days.</Note>}
            </Panel>
          </Box>
        )}
        {tab === "auction" && status === "done" && (
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" }, alignItems: "start" }}>
            <Results state={state} onPlayer={setCard} />
            <Box sx={{ display: "grid", gap: 2 }}>
              {state.me.owner && !auction.practice && <TournamentPanel state={state} code={code} authKey={authKey} doing={doing} />}
              <Panel title="Share the squads">
                <Downloads state={state} />
                <Note sx={{ mt: 1.25 }}>A picture of each squad is under Teams.</Note>
                <Box sx={{ mt: 1.25 }}><BoardSwitch state={state} act={act} busy={busy} /></Box>
              </Panel>
              <BestSquad state={state} />
              <Panel title="Not finished after all?">
                <Button variant="outlined" disabled={busy} onClick={() => act("start")}>Open the auction again</Button>
              </Panel>
            </Box>
          </Box>
        )}

        {tab === "players" && <PlayersDesk {...props} onRegistration={() => setTab(auction.registration ? "share" : "settings")} />}
        {tab === "teams" && <TeamsDesk {...props} />}
        {tab === "settings" && <SettingsDesk {...props} />}
        {tab === "share" && (
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, alignItems: "start" }}>
            <Panel title="For everyone">
              <ShareLink title="Watch the auction" text={`Live bids, squads and the price guessing game. Code: ${code}`} path={`/auction/${code}`} message={`Watch ${auction.name} live`} />
              {auction.registration ? (
                <ShareLink title="Player registration" text="Players put their own name in. You accept each one." path={`/auction/${code}/join`} message={`Put your name in for ${auction.name}`} />
              ) : (
                <Box sx={{ pt: 1.75, borderTop: `1px solid ${A.line}` }}><Typography sx={{ fontWeight: 800 }}>Player registration</Typography><Note sx={{ mb: 1 }}>Off. Turn it on to get a link where players put their own name in.</Note><Button variant="outlined" onClick={() => setTab("settings")}>Turn it on in Settings</Button></Box>
              )}
            </Panel>
            <Panel title="For the hall and your video">
              <ShareLink title="Big screen" text="Open it on the laptop at the projector or TV and press full screen. Sound and a voice that reads the bids can be switched on there." path={`/auction/${code}/screen`} message={`Big screen for ${auction.name}`} />
              <ShareLink title="Overlay for OBS, vMix or PRISM" text="A see-through picture with the player, the bid and Sold. Add it as a browser source, 1920 by 1080." path={`/auction/${code}/overlay`} message={`Stream overlay for ${auction.name}`} />
            </Panel>
            <Panel title="For the teams">
              <Note sx={{ mb: 1.25 }}>Each team has its own private bidding link.</Note>
              <Button variant="contained" onClick={() => setTab("teams")}>Open the teams</Button>
            </Panel>
            {state.manage.hostKey && (
              <Panel title="For a helper">
                <ShareLink secret title="Helper link" text="Someone else can run the auction with you or for you, without your account." path={`/auction/${code}/desk?key=${encodeURIComponent(state.manage.hostKey)}`} message={`Help me run ${auction.name}`} />
                <Button disabled={busy} onClick={async () => { const next = await run(() => AuctionService.renewKey(code, authKey, "host"), "The old helper link no longer works"); if (next) show(next); }}>Make a new link</Button>
              </Panel>
            )}
          </Box>
        )}
      </AuctionFrame>
      <ConfirmDialog open={ending} title="Finish the auction?" content={`${onStage ? `${onStage.name} hasn't been sold yet and goes back on the list. ` : ""}Everyone sees the final squads. You can open it again if you need to.`} confirmText="Finish" onClose={() => setEnding(false)} onConfirm={async () => { await act("finish", { force: true }); setEnding(false); }} />
      {card && <SoldCardDialog state={state} player={card} onClose={() => setCard(null)} />}
      {toast}
    </>
  );
};

export default inAuction(DeskPage);
