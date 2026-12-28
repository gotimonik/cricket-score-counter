import React from "react";
import { Box, Button, IconButton, Typography } from "@mui/material";
import { CloseRounded, NotificationsActiveRounded } from "@mui/icons-material";
import useSWR from "swr";
import AuctionService, { type WaitingAuction } from "../../services/AuctionService";
import AuthService from "../../services/AuthService";
import ConfirmDialog from "../ConfirmDialog";
import { A, AuctionTheme, FONT, LinkButton, goldSurface, useDo, whenText } from "./kit";

const KEY = "csc-auction-waiting-closed";
/** Closed for this start time or stop; a new one shows again. */
const nameOf = (a: WaitingAuction) => `${a.code}:${a.status === "setup" ? a.startsAt : a.touchedAt}`;
const closedOnes = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/** Home, for the organizer: their auction that didn't start on time, or was left halfway. */
const WaitingAuctions: React.FC = () => {
  const [signedIn, setSignedIn] = React.useState(() => AuthService.isLoggedIn());
  React.useEffect(() => AuthService.subscribe(() => setSignedIn(AuthService.isLoggedIn())), []);
  // An older server doesn't know this yet: nothing is shown then.
  const { data, mutate } = useSWR(signedIn ? "auctions-waiting" : null, () => AuctionService.waiting().catch(() => ({ waiting: [] as WaitingAuction[] })));
  const [closed, setClosed] = React.useState(closedOnes);
  const [ending, setEnding] = React.useState<WaitingAuction | null>(null);
  const { run, busy, toast } = useDo();
  const list = (signedIn && data?.waiting ? data.waiting : []).filter((a) => !closed.includes(nameOf(a)));

  const close = (a: WaitingAuction) => {
    const next = [nameOf(a), ...closed].slice(0, 20);
    setClosed(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Only for this visit then.
    }
  };
  const finish = async (a: WaitingAuction) => {
    const done = await run(() => AuctionService.host(a.code, "", "finish", { force: true }), `${a.name} is finished`);
    setEnding(null);
    if (done) void mutate();
  };

  return (
    <AuctionTheme>
      {list.length > 0 && (
        <Box component="section" aria-label="Your auctions" sx={{ width: "100%", maxWidth: 1080, mx: "auto", mb: 2, boxSizing: "border-box", display: "grid", gap: 1.25, textAlign: "left" }}>
          {list.map((a) => {
            const late = a.status === "setup";
            return (
              <Box key={a.code} sx={{ position: "relative", p: { xs: 1.75, sm: 2 }, pr: { xs: 6, sm: 7 }, borderRadius: "14px", color: A.ink, background: goldSurface, fontFamily: FONT }}>
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
                  <NotificationsActiveRounded sx={{ mt: 0.2, color: A.ink }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="h2" sx={{ fontFamily: FONT, fontWeight: 800, fontSize: 17, lineHeight: 1.25, color: `${A.ink} !important`, overflowWrap: "anywhere" }}>{late ? `${a.name} hasn't started yet` : `${a.name} isn't finished`}</Typography>
                    <Typography sx={{ mt: 0.25, fontFamily: FONT, fontSize: 14.5, lineHeight: 1.4, color: `${A.ink} !important` }}>
                      {late
                        ? `Your auction was planned for ${whenText(a.startsAt)}. Start it now, or choose a new time so nobody waits.`
                        : `${a.sold} of ${a.players} players are sold. Nothing has happened since ${whenText(a.touchedAt ?? null)}. Carry on, or finish it so everyone can see the squads.`}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", gap: 1 }}>
                  <LinkButton to={`/auction/${a.code}/desk`} variant="contained" data-ga-click={late ? "auction_late_open" : "auction_left_carry_on"}>{late ? "Open the auction" : "Carry on"}</LinkButton>
                  {late
                    ? <LinkButton to={`/auction/${a.code}/desk?tab=settings`} variant="outlined" data-ga-click="auction_late_new_time">Choose a new time</LinkButton>
                    : <Button variant="outlined" disabled={busy} onClick={() => setEnding(a)} data-ga-click="auction_left_finish">Finish it</Button>}
                </Box>
                <IconButton aria-label={`Close the reminder about ${a.name}`} onClick={() => close(a)} sx={{ position: "absolute", top: 6, right: 6, width: 44, height: 44, color: A.ink }}><CloseRounded /></IconButton>
              </Box>
            );
          })}
        </Box>
      )}
      <ConfirmDialog open={Boolean(ending)} title="Finish the auction?" content="Everyone sees the final squads. You can open it again if you need to." confirmText="Finish" onClose={() => setEnding(null)} onConfirm={() => (ending ? finish(ending) : undefined)} />
      {toast}
    </AuctionTheme>
  );
};

export default WaitingAuctions;
