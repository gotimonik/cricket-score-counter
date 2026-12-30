import React from "react";
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Menu, MenuItem, Typography } from "@mui/material";
import { GavelRounded, MoreHorizRounded, PauseRounded, PlayArrowRounded, UndoRounded } from "@mui/icons-material";
import type { AuctionState } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { bidProblem, nextBid } from "../../utils/auctionRules";
import { AmountField, Choice } from "./fields";
import { A, Empty, figures, Note, Paddle, Panel, poster } from "./kit";
import { BoardSwitch } from "./AllTeams";
import Stage, { leaderOf, playerOnStage, teamById } from "./Stage";
import { PlayersList } from "./Squads";

type Act = (action: string, more?: Record<string, unknown>, done?: string) => Promise<unknown>;

/** The auctioneer's desk while the auction runs: tap a paddle to enter its bid. */
const DeskStage: React.FC<{ state: AuctionState; offset: number; act: Act; busy: boolean; onDone: () => void }> = ({ state, offset, act, busy, onDone }) => {
  const { live, auction, status } = state;
  const [menu, setMenu] = React.useState<HTMLElement | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [price, setPrice] = React.useState<{ team: string; amount: number | null } | null>(null);
  const [recall, setRecall] = React.useState(false);
  const [percent, setPercent] = React.useState(100);
  const player = playerOnStage(state);
  const top = live?.bids[live.bids.length - 1];
  const next = live ? nextBid(auction.steps, top?.amount ?? null, live.base) : 0;
  const leader = leaderOf(state);
  const waiting = state.players.filter((p) => p.status === "available" && p.id !== live?.playerId);
  const unsold = state.players.filter((p) => p.status === "unsold");
  const bidding = status === "live" && live?.phase === "bidding";
  const free = status === "live" && (!live || live.phase === "sold" || live.phase === "unsold");
  const why = (id: string) => {
    const team = teamById(state, id);
    return team && player ? (id === leader?.id ? "Has the highest bid" : bidProblem(auction, team, player.category, next)) : "";
  };
  const hammer = () => act("sold");
  const nextPlayer = () => act("next");

  // A laptop on the auctioneer's table: figures bid, Enter is the hammer.
  const keys = React.useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    if (busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".MuiDialog-root, .MuiMenu-root") || (e.target as HTMLElement)?.closest?.("input, textarea, button, a, [role=button]")) return;
    const team = /^[1-9]$/.test(e.key) ? state.teams[Number(e.key) - 1] : undefined;
    if (team && bidding && !why(team.id)) void act("bid", { teamId: team.id, amount: next });
    else if (e.key === "Enter" && bidding) void hammer();
    else if (e.key === "Enter" && free && waiting.length) void nextPlayer();
    else if (e.key.toLowerCase() === "z") void act("undo");
    else if (e.key.toLowerCase() === "p") void act(status === "paused" ? "resume" : "pause");
    else return;
    e.preventDefault();
  };
  React.useEffect(() => {
    const listen = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const big = { flex: 1, minHeight: { xs: 50, sm: 60 }, fontSize: { xs: 17, sm: 19 }, fontWeight: 800 } as const;
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.15fr) minmax(0,1fr)" }, alignItems: "start" }}>
      <Stage
        state={state}
        offset={offset}
        idle={
          <Box>
            <Typography sx={{ ...poster, color: "#fff", fontSize: { xs: 30, sm: 40 } }}>{waiting.length ? `${waiting.length} players are waiting` : "Every player has been called"}</Typography>
            <Typography sx={{ mt: 1, color: "rgba(255,255,255,.88)", fontSize: 16 }}>{waiting.length ? "Call one to the stage." : unsold.length ? `${unsold.length} went unsold. Bring them back, or finish.` : "Finish the auction to share the squads."}</Typography>
          </Box>
        }
      />
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "minmax(0,1fr)" }}>
        {status === "paused" && (
          <Panel title="The auction is paused">
            <Button fullWidth variant="contained" color="secondary" startIcon={<PlayArrowRounded />} disabled={busy} onClick={() => act("resume")} sx={big}>Carry on</Button>
            <Box sx={{ mt: 1, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              <BoardSwitch state={state} act={act} busy={busy} />
              <Button disabled={busy} onClick={onDone}>Finish the auction</Button>
            </Box>
          </Panel>
        )}
        {status === "live" && live?.phase === "rtm" && (
          <Panel title={`Does ${teamById(state, live.rtmTeamId)?.name} match the price?`}>
            <Note sx={{ mb: 1.5 }}>{player?.name} played for them last season. They can take the player for {amountText(top?.amount ?? 0, auction.unit)} with a right to match card, or let {teamById(state, top?.teamId)?.name} have the player.</Note>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              <Button variant="contained" color="secondary" disabled={busy} onClick={() => act("rtm", { use: true })} sx={{ flex: 1 }}>They match it</Button>
              <Button variant="outlined" disabled={busy} onClick={() => act("rtm", { use: false })} sx={{ flex: 1 }}>They let go</Button>
            </Box>
          </Panel>
        )}
        {bidding && (
          <Panel title={`Next bid ${amountText(next, auction.unit)}`} aside={<Note>Tap the team that bids</Note>}>
            {/* Two across, whatever the number of teams: an odd last one takes the whole row, so there is never a gap. */}
            <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(2, minmax(0, 1fr))", "& > :last-child:nth-of-type(odd)": { gridColumn: "1 / -1" } }}>
              {state.teams.map((team, i) => {
                const no = why(team.id);
                const up = team.id === leader?.id;
                return (
                  <ButtonBase
                    key={team.id}
                    disabled={Boolean(no) || busy}
                    title={no}
                    aria-label={`${team.name} bids ${amountText(next, auction.unit)}${no ? `. ${no}` : ""}`}
                    onClick={() => act("bid", { teamId: team.id, amount: next })}
                    sx={{ justifyContent: "flex-start", gap: { xs: 1, sm: 1.25 }, minHeight: 72, p: { xs: 1, sm: 1.25 }, borderRadius: "12px", fontFamily: "inherit", textAlign: "left", border: `2px solid ${up ? team.color : A.line}`, background: up ? "#fdf6e0" : "#fff", "&:hover": { background: "#f3f7f5" }, "&:active": { transform: "scale(.98)" }, "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}
                  >
                    <Paddle team={team} size={34} dim={Boolean(no) && !up} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 750, fontSize: 15, lineHeight: 1.2, overflowWrap: "anywhere", color: A.ink }}>{team.name}</Typography>
                      <Typography sx={{ ...figures, mt: 0.25, fontWeight: up ? 750 : 600, fontSize: 14, lineHeight: 1.25, color: up ? A.ink : A.text }}>{up ? "Highest bid" : amountText(team.left, auction.unit)}</Typography>
                    </Box>
                    {i < 9 && <Box aria-hidden sx={{ display: { xs: "none", md: "grid" }, placeItems: "center", flex: "none", width: 24, height: 24, borderRadius: "6px", border: "1px solid #c3d2cb", fontSize: 13, fontWeight: 650, color: A.text }}>{i + 1}</Box>}
                  </ButtonBase>
                );
              })}
            </Box>
            <Box sx={{ mt: 1.75, display: "flex", gap: 1 }}>
              <Button variant="contained" color={top ? "success" : "primary"} startIcon={<GavelRounded />} disabled={busy} onClick={hammer} sx={{ ...big, color: "#fff" }}>{top ? `Sold to ${leader?.name}` : "Unsold"}</Button>
            </Box>
            <Box sx={{ mt: 1, display: "flex", gap: 1, "& > button": { flex: "1 1 auto", px: { xs: 1, sm: 2 } } }}>
              <Button variant="outlined" startIcon={<UndoRounded />} disabled={busy || !top} onClick={() => act("undo")}>Take back</Button>
              <Button variant="outlined" startIcon={<PauseRounded />} disabled={busy} onClick={() => act("pause")}>Pause</Button>
              <Button variant="outlined" startIcon={<MoreHorizRounded />} onClick={(e) => setMenu(e.currentTarget)}>More</Button>
            </Box>
            <Menu open={Boolean(menu)} anchorEl={menu} onClose={() => setMenu(null)}>
              <MenuItem onClick={() => { setMenu(null); setPrice({ team: state.teams.find((x) => !why(x.id))?.id ?? "", amount: next }); }}>Enter a higher bid</MenuItem>
              <MenuItem onClick={() => { setMenu(null); void act("clock"); }}>Start the clock again</MenuItem>
              {live?.endsAt ? <MenuItem onClick={() => { setMenu(null); void act("clock", { seconds: 0 }); }}>Stop the clock</MenuItem> : null}
              <MenuItem disabled={Boolean(top)} onClick={() => { setMenu(null); void act("skip"); }}>Not now, call this player later</MenuItem>
              <MenuItem onClick={() => { setMenu(null); onDone(); }}>Finish the auction</MenuItem>
            </Menu>
          </Panel>
        )}
        {free && (
          <Panel>
            {waiting.length > 0 ? (
              <Box sx={{ display: "grid", gap: 1 }}>
                <Button variant="contained" color="secondary" disabled={busy} onClick={nextPlayer} sx={big}>Call the next player</Button>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  <Button variant="outlined" onClick={() => setPicking(true)}>Choose a player</Button>
                  {live && <Button variant="outlined" startIcon={<UndoRounded />} disabled={busy} onClick={() => act("undo")}>Take back {live.phase === "sold" ? "this sale" : "unsold"}</Button>}
                  <Button variant="outlined" startIcon={<PauseRounded />} disabled={busy} onClick={() => act("pause")}>Pause</Button>
                </Box>
                <Note>{waiting.length} still to come{unsold.length ? `, ${unsold.length} unsold` : ""}</Note>
              </Box>
            ) : (
              <Box sx={{ display: "grid", gap: 1 }}>
                {unsold.length > 0 && <Button variant="contained" color="secondary" disabled={busy} onClick={() => setRecall(true)} sx={big}>Bring back {unsold.length} unsold</Button>}
                <Button variant={unsold.length ? "outlined" : "contained"} disabled={busy} onClick={onDone} sx={big}>Finish the auction</Button>
                {live && <Button variant="outlined" startIcon={<UndoRounded />} disabled={busy} onClick={() => act("undo")}>Take back {live.phase === "sold" ? "this sale" : "unsold"}</Button>}
              </Box>
            )}
          </Panel>
        )}
        {(bidding || free) && <Note sx={{ display: { xs: "none", md: "block" } }}>Keyboard: a number bids for that team, Enter sells and calls the next player, Z takes back, P pauses.</Note>}
        {free && <Box sx={{ justifySelf: "start" }}><BoardSwitch state={state} act={act} busy={busy} /></Box>}
        {free && waiting.length > 0 && <Button variant="outlined" onClick={onDone} disabled={busy} sx={{ justifySelf: "start" }}>Finish the auction now</Button>}
      </Box>

      <Dialog open={picking} onClose={() => setPicking(false)} maxWidth="sm">
        <DialogTitle>Who comes to the stage?</DialogTitle>
        <DialogContent>{waiting.length ? <PlayersList state={state} players={waiting} onPlayer={(p) => { setPicking(false); void act("next", { playerId: p.id }); }} /> : <Empty title="Nobody is waiting" text="Add players, or bring back the unsold ones." />}</DialogContent>
      </Dialog>

      <Dialog open={Boolean(price)} onClose={() => setPrice(null)}>
        <DialogTitle>A higher bid</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2 }}>
          <Choice label="Team" options={state.teams.filter((x) => !why(x.id)).map((x) => [x.id, x.name] as const)} value={price?.team ?? ""} onPick={(team) => setPrice((p) => p && { ...p, team })} />
          <AmountField label="Bid" value={price?.amount ?? null} onChange={(amount) => setPrice((p) => p && { ...p, amount })} helperText={`At least ${amountText(next, auction.unit)}`} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPrice(null)}>Cancel</Button>
          <Button variant="contained" disabled={!price?.team || !price.amount} onClick={() => { const p = price; setPrice(null); void act("bid", { teamId: p?.team, amount: p?.amount }); }}>Enter the bid</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={recall} onClose={() => setRecall(false)}>
        <DialogTitle>Bring back unsold players</DialogTitle>
        <DialogContent><Choice label="Their base price" options={[[100, "The same"], [75, "A quarter less"], [50, "Half"]]} value={percent} onPick={setPercent} /></DialogContent>
        <DialogActions>
          <Button onClick={() => setRecall(false)}>Cancel</Button>
          <Button variant="contained" color="secondary" onClick={() => { setRecall(false); void act("recall", { percent }); }}>Start round {state.round + 1}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DeskStage;
