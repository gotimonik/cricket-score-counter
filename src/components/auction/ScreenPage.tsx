import React from "react";
import { useParams } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import { FullscreenRounded, RecordVoiceOverRounded, VolumeOffRounded, VolumeUpRounded } from "@mui/icons-material";
import type { AuctionState } from "../../services/AuctionService";
import useAuction from "../../hooks/useAuction";
import { amountText } from "../../utils/auctionMoney";
import { auctionSounds, speak, unlockSound } from "../../utils/auctionSound";
import { APP_URL } from "../../utils/constant";
import { readSponsors } from "../../utils/sponsors";
import QrCode from "../share/QrCode";
import SponsorLogo from "../tournament/SponsorLogo";
import { CheerCloud } from "./FanCorner";
import { A, AuctionTheme, FONT, Paddle, PlayerPhoto, poster, whenText, goldSurface } from "./kit";
import { TeamsBoard } from "./AllTeams";
import { darkBoardBackground } from "../ui/Pavilion";
import { careerParts, categoryOf, Clock, detailsOf, leaderOf, playerOnStage, Stamp, teamById, useCareer } from "./Stage";
import { announce, callText } from "./voice";
import IconPlayerBadge from "../player/IconPlayerBadge";

/*
 * The big screen for the hall (/screen) and the see-through layer for a video
 * (/overlay). Sizes are in --u: a hundredth of a 16:9 picture's width, so it
 * looks the same on a laptop, a projector and in OBS.
 */
const u = (n: number) => `calc(var(--u) * ${n})`;
const Confetti: React.FC<{ color: string }> = ({ color }) => {
  const pieces = React.useMemo(() => Array.from({ length: 70 }, (_, i) => ({ left: Math.random() * 100, wait: Math.random() * 0.7, time: 2 + Math.random() * 1.8, turn: Math.random() * 900, color: [color, A.gold, "#fff"][i % 3] })), [color]);
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 3, "@keyframes auctionConfetti": { from: { transform: "translateY(-10vh) rotate(0)" }, to: { transform: "translateY(110vh) rotate(var(--turn))" } }, "@media (prefers-reduced-motion: reduce)": { display: "none" } }}>
      {/* eslint-disable-next-line react/no-array-index-key */}
      {pieces.map((p, i) => <Box key={i} style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.wait}s`, animationDuration: `${p.time}s`, ["--turn" as string]: `${p.turn}deg` }} sx={{ position: "absolute", top: 0, width: u(0.9), height: u(1.5), animation: "auctionConfetti 3s linear both" }} />)}
    </Box>
  );
};

/** The sponsors one after the other. */
const SponsorTurn: React.FC<{ state: AuctionState; height: number }> = ({ state, height }) => {
  const sponsors = React.useMemo(() => readSponsors(state.auction.sponsors), [state.auction.sponsors]);
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (sponsors.length < 2) return undefined;
    const timer = window.setInterval(() => setN((x) => x + 1), 6000);
    return () => window.clearInterval(timer);
  }, [sponsors.length]);
  return sponsors.length ? <Box sx={{ flex: "none", width: u(13) }}><SponsorLogo sponsor={sponsors[n % sponsors.length]} height={height} pad={6} frame={3} nameSize={height * 0.3} /></Box> : null;
};

/** Teams with their paddles along the bottom. */
const PaddleRow: React.FC<{ state: AuctionState }> = ({ state }) => {
  const leader = leaderOf(state);
  const many = state.teams.length;
  const rows = many > 12 ? 2 : 1;
  const each = Math.ceil(many / rows);
  const size = Math.min(many > 12 ? 3 : 4.6, 80 / each);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${Math.max(each, 1)}, minmax(0, 1fr))`, columnGap: u(0.8), rowGap: u(0.6) }}>
      {state.teams.map((t) => {
        const up = t.id === leader?.id && state.live?.phase !== "unsold";
        return (
          <Box key={t.id} sx={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: u(0.35), textAlign: "center", opacity: leader && !up ? 0.78 : 1 }}>
            <Paddle team={t} size={u(size)} up={up} />
            {rows === 1 && <Box sx={{ fontWeight: 700, fontSize: u(Math.min(1.15, 11 / each)), lineHeight: 1.1, overflowWrap: "anywhere" }}>{t.name}</Box>}
            <Box sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600, fontSize: u(Math.min(1.15, 11 / each)), color: A.gold }}>{amountText(t.left, state.auction.unit)}</Box>
          </Box>
        );
      })}
    </Box>
  );
};

export const BigScreen: React.FC<{ state: AuctionState; offset: number }> = ({ state, offset }) => {
  const { auction, live, status } = state;
  const player = playerOnStage(state);
  const career = useCareer(player?.profileId || undefined);
  const leader = leaderOf(state);
  const top = live?.bids[live.bids.length - 1];
  const sold = live?.phase === "sold";
  // Bidding always comes first.
  const summary = state.summary && state.teams.length > 0 && !(status === "live" && (live?.phase === "bidding" || live?.phase === "rtm"));
  const url = `${APP_URL}/auction/${state.code}`;
  const recent = state.players.filter((p) => p.status === "sold" && p.lot).sort((a, b) => b.lot - a.lot).slice(0, 4);
  return (
    <Box sx={{ position: "relative", zIndex: 1, width: u(100), height: u(56.25), boxSizing: "border-box", p: u(2.4), display: "flex", flexDirection: "column", gap: u(1.6), color: "#fff", fontFamily: FONT }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: u(2), minHeight: u(3.6) }}>
        <Box sx={{ flex: 1, minWidth: 0, ...poster, fontSize: u(2.3) }}>{auction.name}</Box>
        <SponsorTurn state={state} height={48} />
        <Box sx={{ fontSize: u(1.25), lineHeight: 1.35, textAlign: "right" }}>{state.status === "done" ? "See every squad" : "Watch and guess the price"}<Box sx={{ fontWeight: 750 }}>cricket-score-counter.com, code {state.code}</Box></Box>
      </Box>

      {summary ? <TeamsBoard state={state} /> : live && player ? (
        <Box sx={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `${u(27)} minmax(0,1fr)`, gap: u(2.6) }}>
          <Box sx={{ position: "relative" }}>
            <PlayerPhoto key={player.id} player={player} sx={{ position: "absolute", inset: 0, borderRadius: u(1.4) }} />
            {(sold || live.phase === "unsold") && <Box sx={{ position: "absolute", left: u(2), bottom: u(2.4), zIndex: 2 }}><Stamp key={live.phase} sold={sold} size={u(6)} /></Box>}
          </Box>
          <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
            <Box sx={{ display: "flex", gap: u(2) }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ fontSize: u(1.6), fontWeight: 600, color: "rgba(255,255,255,.85)" }}>{[`Player ${player.lot}`, categoryOf(state, player)].filter(Boolean).join(", ")}{player.isIcon && <IconPlayerBadge />}</Box>
                <Box sx={{ ...poster, fontSize: u(player.name.length > 24 ? 4.4 : player.name.length > 16 ? 5.6 : 6.8), mt: u(0.4), overflowWrap: "anywhere" }}>{player.name}</Box>
                <Box sx={{ mt: u(0.9), fontSize: u(1.75), lineHeight: 1.3 }}>{detailsOf(player)}</Box>
                {player.about && <Box sx={{ mt: u(0.4), fontSize: u(1.75), lineHeight: 1.3, color: "#f1d68a" }}>{player.about}</Box>}
                {career && <Box sx={{ mt: u(0.8), display: "flex", flexWrap: "wrap", columnGap: u(2) }}>{careerParts(career).map(([l, v]) => <Box key={l} sx={{ fontSize: u(1.5) }}>{l} <Box component="b" sx={{ fontSize: u(2.1), fontVariantNumeric: "tabular-nums" }}>{v}</Box></Box>)}</Box>}
              </Box>
              <Clock endsAt={live.endsAt} offset={offset} total={auction.clock || 15} size={u(9)} />
            </Box>
            <Box sx={{ mt: "auto", p: `${u(1.5)} ${u(2.2)}`, borderRadius: u(1.4), color: A.ink, background: sold ? "#fff" : goldSurface, display: "flex", alignItems: "center", gap: u(2) }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ fontSize: u(1.6), fontWeight: 700 }}>{sold ? (live.usedRtm ? "Matched for" : "Sold for") : live.phase === "rtm" ? `${teamById(state, live.rtmTeamId)?.name} may match` : top ? "Highest bid" : "Base price"}</Box>
                <Box sx={{ ...poster, fontVariantNumeric: "tabular-nums", fontSize: u(7.4) }}>{amountText(live.price ?? top?.amount ?? live.base, auction.unit)}</Box>
                <Box sx={{ mt: u(0.4), fontSize: u(2.4), fontWeight: 800, overflowWrap: "anywhere" }}>{leader ? leader.name : live.phase === "unsold" ? "No team wanted this player" : "Who starts?"}</Box>
              </Box>
              {leader && <Paddle key={leader.id} team={leader} size={u(8)} up />}
            </Box>
          </Box>
        </Box>
      ) : (
        <Box sx={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1fr)", gap: u(3), alignItems: "center" }}>
          <Box>
            <Box sx={{ ...poster, fontSize: u(7.4) }}>{status === "setup" ? "The players are waiting" : status === "done" ? "The squads are complete" : status === "paused" ? "A short break" : "Who comes next?"}</Box>
            <Box sx={{ mt: u(1.4), fontSize: u(2), lineHeight: 1.4 }}>{status === "setup" ? [whenText(auction.startsAt), `${state.teams.length} teams, ${state.players.length} players`].filter(Boolean).join(". ") : `${state.players.filter((p) => p.status === "sold").length} of ${state.players.length} players sold`}</Box>
            {recent.length > 0 && <Box sx={{ mt: u(2) }}>{recent.map((p) => <Box key={p.id} sx={{ fontSize: u(1.7), lineHeight: 1.6 }}><b>{p.name}</b> to {teamById(state, p.teamId)?.name} for {amountText(p.price, auction.unit)}</Box>)}</Box>}
          </Box>
          <Box sx={{ justifySelf: "center", textAlign: "center", fontSize: u(1.6) }}><Box sx={{ "& svg": { width: u(17), height: u(17) } }}><QrCode value={url} size={260} label="Watch on your phone" /></Box><Box sx={{ mt: u(1), fontWeight: 700 }}>Follow it on your phone</Box></Box>
        </Box>
      )}
      {!summary && <PaddleRow state={state} />}
    </Box>
  );
};

/** Along the bottom of a video. Nothing at all while no player is on the stage. */
const Overlay: React.FC<{ state: AuctionState; offset: number }> = ({ state, offset }) => {
  const { live, auction } = state;
  const player = playerOnStage(state);
  if (!live || !player || (state.status !== "live" && state.status !== "paused")) return null;
  const leader = leaderOf(state);
  const top = live.bids[live.bids.length - 1];
  const over = live.phase === "sold" || live.phase === "unsold";
  return (
    <Box sx={{ position: "absolute", left: u(3), right: u(3), bottom: u(3), fontFamily: FONT, color: "#fff" }}>
      <Box sx={{ position: "absolute", right: 0, bottom: `calc(100% + ${u(1)})` }}><SponsorTurn state={state} height={64} /></Box>
      <Box sx={{ display: "flex", alignItems: "stretch", borderRadius: u(1.1), overflow: "hidden", background: A.board, minHeight: u(11), boxShadow: "0 10px 40px rgba(0,0,0,.4)" }}>
        <PlayerPhoto key={player.id} player={player} sx={{ width: u(11) }} />
        <Box sx={{ flex: 1, minWidth: 0, p: `${u(1.2)} ${u(1.8)}`, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Box sx={{ fontSize: u(1.25), color: "rgba(255,255,255,.85)" }}>{[`Player ${player.lot}`, categoryOf(state, player)].filter(Boolean).join(", ")}{player.isIcon && <IconPlayerBadge />}</Box>
          <Box sx={{ ...poster, fontSize: u(player.name.length > 20 ? 2.9 : 3.9), overflowWrap: "anywhere" }}>{player.name}</Box>
          <Box sx={{ mt: u(0.4), fontSize: u(1.3), lineHeight: 1.3 }}>{detailsOf(player)}</Box>
        </Box>
        {live.endsAt && <Box sx={{ display: "grid", placeItems: "center", pr: u(1.6) }}><Clock endsAt={live.endsAt} offset={offset} total={auction.clock || 15} size={u(6)} /></Box>}
        <Box sx={{ flex: "none", minWidth: u(33), maxWidth: u(42), display: "flex", alignItems: "center", gap: u(1.4), p: `${u(1)} ${u(1.8)}`, color: A.ink, background: live.phase === "sold" ? "#fff" : goldSurface }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ fontSize: u(1.25), fontWeight: 700 }}>{live.phase === "sold" ? "Sold for" : top ? "Highest bid" : "Base price"}</Box>
            <Box sx={{ ...poster, fontVariantNumeric: "tabular-nums", fontSize: u(4) }}>{amountText(live.price ?? top?.amount ?? live.base, auction.unit)}</Box>
            <Box sx={{ mt: u(0.3), fontSize: u(1.5), fontWeight: 800, overflowWrap: "anywhere" }}>{leader?.name ?? (live.phase === "unsold" ? "Unsold" : "Waiting for a bid")}</Box>
          </Box>
          {leader && <Paddle key={leader.id} team={leader} size={u(4.8)} up />}
        </Box>
      </Box>
      {over && <Box sx={{ position: "absolute", left: u(7.5), bottom: `calc(100% - ${u(1)})`, zIndex: 2 }}><Stamp key={live.phase} sold={live.phase === "sold"} size={u(4.4)} /></Box>}
    </Box>
  );
};

/** /auction/:code/screen and /auction/:code/overlay */
const ScreenPage: React.FC<{ overlay?: boolean }> = ({ overlay }) => {
  const code = String(useParams().code ?? "").toUpperCase();
  const [sound, setSound] = React.useState(false);
  const [voice, setVoice] = React.useState(false);
  const [party, setParty] = React.useState<{ id: string; color: string } | null>(null);
  const [idle, setIdle] = React.useState(false);
  const { state, problem, offset, onCheers } = useAuction(code, {
    onEvent: (event, now) => {
      if (event.kind === "sold") setParty({ id: `${event.playerId}-${now.rev}`, color: teamById(now, event.teamId)?.color ?? A.board });
      if (event.kind === "open" || event.kind === "undo") setParty(null);
      if (sound) {
        if (event.kind === "bid") auctionSounds.bid();
        if (event.kind === "sold") auctionSounds.sold();
        if (event.kind === "unsold") auctionSounds.unsold();
        if (event.kind === "open") auctionSounds.open();
      }
      if (voice) announce(event, now, true);
    },
  });
  // OBS shows what is behind the page: nothing of ours may be there.
  React.useEffect(() => {
    const root = document.documentElement;
    const before = [root.style.background, document.body.style.background];
    root.setAttribute("data-fixed-text", "on");
    root.style.background = overlay ? "transparent" : A.boardDeep;
    document.body.style.background = overlay ? "transparent" : A.boardDeep;
    return () => {
      root.removeAttribute("data-fixed-text");
      [root.style.background, document.body.style.background] = before;
    };
  }, [overlay]);
  // The buttons leave when nobody touches the mouse.
  React.useEffect(() => {
    if (overlay) return undefined;
    let timer = 0;
    const move = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 4000);
    };
    move();
    window.addEventListener("pointermove", move);
    window.addEventListener("keydown", move);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("keydown", move);
    };
  }, [overlay]);
  // A laptop on a projector shouldn't fall asleep.
  React.useEffect(() => {
    if (overlay) return undefined;
    let lock: { release: () => Promise<void> } | undefined;
    const ask = () => {
      if (document.visibilityState === "visible") void (navigator as unknown as { wakeLock?: { request: (kind: string) => Promise<typeof lock> } }).wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => undefined);
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => undefined);
    };
  }, [overlay]);

  const frame = { position: "fixed", inset: 0, overflow: "hidden", "--u": "min(1vw, 1.7778vh)" } as const;
  if (overlay) return <AuctionTheme><Box sx={frame}>{state && <Overlay state={state} offset={offset} />}</Box></AuctionTheme>;
  const button = { color: "#fff", background: "#0A1F1A", border: "1px solid rgba(255,255,255,.35)", "&:hover": { background: "#1d4b3b" } } as const;
  return (
    <AuctionTheme>
      <Box sx={{ ...frame, display: "grid", placeItems: "center", cursor: idle ? "none" : "auto", background: darkBoardBackground }}>
        {state ? <BigScreen state={state} offset={offset} /> : <Typography sx={{ color: "#fff", fontSize: 22 }}>{problem || "Opening the auction"}</Typography>}
        <CheerCloud onCheers={onCheers} size={u(3.4)} />
        {party && <Confetti key={party.id} color={party.color} />}
        <Box sx={{ position: "absolute", left: 16, bottom: 16, zIndex: 5, display: "flex", flexWrap: "wrap", gap: 1, opacity: idle ? 0 : 1, transition: "opacity 300ms", pointerEvents: idle ? "none" : "auto" }}>
          <Button sx={button} startIcon={<FullscreenRounded />} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Full screen</Button>
          <Button sx={button} aria-pressed={sound} startIcon={sound ? <VolumeUpRounded /> : <VolumeOffRounded />} onClick={() => { unlockSound(); setSound((x) => !x); }}>{sound ? "Sound is on" : "Sound is off"}</Button>
          <Button sx={button} aria-pressed={voice} startIcon={<RecordVoiceOverRounded />} onClick={() => { if (!voice) speak((state?.live?.phase === "bidding" && callText(state)) || "The voice is on."); setVoice((x) => !x); }}>{voice ? "Voice is on" : "Voice is off"}</Button>
        </Box>
      </Box>
    </AuctionTheme>
  );
};

export default ScreenPage;
