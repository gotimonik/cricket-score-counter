import React from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import AuctionService, { type AuctionState, type AuctionTeam } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import ConfirmDialog from "../ConfirmDialog";
import { AmountField, PictureField, ShareLink } from "./fields";
import { TEAM_COLORS } from "./demo";
import { A, Empty, Note, Paddle, Panel, useDo } from "./kit";
import { SquadCardButton } from "./Results";
import { TeamsView } from "./AllTeams";
import { TradeRow } from "./Trades";

interface Props { state: AuctionState; code: string; authKey: string; show: (s: AuctionState) => void; doing: ReturnType<typeof useDo> }

const TeamDialog: React.FC<Props & { team: AuctionTeam | null; onClose: () => void }> = ({ state, code, authKey, show, doing, team, onClose }) => {
  const { run, busy, say } = doing;
  const [name, setName] = React.useState(team?.name ?? "");
  const [owner, setOwner] = React.useState(team?.owner ?? "");
  const [color, setColor] = React.useState(team?.color ?? TEAM_COLORS.find((c) => !state.teams.some((t) => t.color === c)) ?? TEAM_COLORS[0]);
  const [logoUrl, setLogoUrl] = React.useState(team?.logoUrl ?? "");
  const [purse, setPurse] = React.useState<number | null>(team && team.purse !== state.auction.purse ? team.purse : null);
  const [removing, setRemoving] = React.useState(false);
  const traded = Boolean(state.manage?.trades.some((t) => t.status === "done" && t.cash && (t.from === team?.id || t.to === team?.id)));
  const save = async () => {
    const body = { name, owner, color, logoUrl, ...(traded ? {} : { purse: purse ?? 0 }) };
    const next = await run(() => (team ? AuctionService.updateTeam(code, authKey, team.id, body) : AuctionService.addTeam(code, authKey, body)), "Saved");
    if (next) { show(next); onClose(); }
  };
  const remove = async () => {
    setRemoving(false);
    const next = team && (await run(() => AuctionService.removeTeam(code, authKey, team.id), "Team removed"));
    if (next) { show(next); onClose(); }
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>{team ? team.name : "New team"}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2 }}>
        <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
          <Paddle team={{ name: name || "?", color, logoUrl }} size={64} />
          <Box role="group" aria-label="Paddle colour" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {TEAM_COLORS.map((c) => (
              <Box key={c} component="button" type="button" aria-label={`Colour ${c}`} aria-pressed={c === color} onClick={() => setColor(c)} sx={{ width: 40, height: 40, borderRadius: "10px", border: "none", cursor: "pointer", color: "#fff", background: c, display: "grid", placeItems: "center", "&:focus-visible": { outline: `3px solid ${A.goldDeep}`, outlineOffset: 2 } }}>{c === color && <CheckRounded />}</Box>
            ))}
          </Box>
        </Box>
        <TextField label="Team name" value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 50 }} />
        <TextField label="Owner or captain" value={owner} onChange={(e) => setOwner(e.target.value)} inputProps={{ maxLength: 60 }} />
        {state.me.signedIn && <PictureField label="Add a logo" url={logoUrl} onChange={setLogoUrl} onProblem={(t) => say(t, true)} />}
        {!traded && <AmountField label="Own purse" optional value={purse} onChange={setPurse} helperText={`Empty: ${amountText(state.auction.purse, state.auction.unit)}, like every team`} />}
      </DialogContent>
      <DialogActions>
        {team && <Button color="error" disabled={busy} onClick={() => setRemoving(true)}>Remove</Button>}
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy || !name.trim()} onClick={save}>Save</Button>
      </DialogActions>
      <ConfirmDialog open={removing} title={`Remove ${team?.name}?`} content="Its bidding link stops working." confirmText="Remove" onClose={() => setRemoving(false)} onConfirm={remove} />
    </Dialog>
  );
};

/** What to send a team, with its private link. */
export const teamLink = (state: AuctionState, team: AuctionTeam) => ({
  path: `/auction/${state.code}/team?key=${encodeURIComponent(state.manage?.keys[team.id] ?? "")}`,
  message: `${team.name}: this is your private link to bid in ${state.auction.name}. Open it on the phone you will bid with.`,
});

const TeamsDesk: React.FC<Props> = (props) => {
  const { state, code, authKey, show, doing } = props;
  const { run, busy } = doing;
  const [editing, setEditing] = React.useState<AuctionTeam | "new" | null>(null);
  const [linkOf, setLinkOf] = React.useState<AuctionTeam | null>(null);
  const trades = (state.manage?.trades ?? []).filter((t) => t.status !== "refused");
  const waiting = trades.filter((t) => t.status === "accepted");
  const act = (action: string, more: Record<string, unknown>, done: string) => run(() => AuctionService.host(code, authKey, action, more), done);
  const renew = async (id: string) => {
    const next = await run(() => AuctionService.renewKey(code, authKey, id), "The old link no longer works");
    if (next) show(next);
  };
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "minmax(0,1fr)" }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <Note sx={{ flex: 1, minWidth: 200 }}>{state.auction.phoneBids ? "Send each team its link. They bid from there, without an account." : "Teams can follow their purse and squad with their own link. You enter the bids."}</Note>
        <Button variant="contained" onClick={() => setEditing("new")}>Add a team</Button>
      </Box>
      {state.teams.length ? (
        <TeamsView
          first="each"
          state={state}
          aside={(team) => (
            <>
              <Button size="small" variant="contained" color="secondary" onClick={() => setLinkOf(team)}>Bidding link</Button>
              <Button size="small" variant="outlined" onClick={() => setEditing(team)}>Edit</Button>
              <SquadCardButton state={state} team={team} />
            </>
          )}
        />
      ) : <Empty title="Which teams are bidding?" text="Add at least two teams to start the auction." />}

      {(state.status === "done" || state.auction.tradesOpen || trades.length > 0) && (
        <Panel title="Trades" aside={<Button variant="outlined" disabled={busy} onClick={() => act("trades", { open: !state.auction.tradesOpen }, state.auction.tradesOpen ? "Trades are closed" : "Teams can trade now")}>{state.auction.tradesOpen ? "Close trades" : "Open trades"}</Button>}>
          <Note>{state.auction.tradesOpen ? "Teams offer each other players from their own link. When both agree, you have the last word." : "Let teams swap players after the auction. Each player's price moves along, so the purses stay right."}</Note>
          {waiting.length > 0 && <Typography sx={{ mt: 1.5, fontWeight: 800 }}>Waiting for you</Typography>}
          {trades.map((t) => (
            <TradeRow key={t.id} state={state} trade={t}>
              {t.status === "accepted" && (
                <>
                  <Button size="small" variant="contained" color="success" sx={{ color: "#fff" }} disabled={busy} onClick={() => act("trade", { id: t.id, ok: true }, "The trade is done")}>Approve</Button>
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => act("trade", { id: t.id, ok: false }, "Refused")}>Refuse</Button>
                </>
              )}
            </TradeRow>
          ))}
        </Panel>
      )}

      {editing && <TeamDialog key={editing === "new" ? "new" : editing.id} {...props} team={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <Dialog open={Boolean(linkOf)} onClose={() => setLinkOf(null)}>
        {linkOf && (
          <>
            <DialogTitle>{linkOf.name}</DialogTitle>
            <DialogContent>
              <ShareLink secret title="Bidding link" text="For the phone this team bids with." {...teamLink(state, linkOf)}>
                <Button href={teamLink(state, linkOf).path} target="_blank" rel="noopener">Open it here</Button>
              </ShareLink>
              <Button disabled={busy} onClick={() => renew(linkOf.id)}>Make a new link</Button>
            </DialogContent>
            <DialogActions><Button variant="contained" onClick={() => setLinkOf(null)}>Done</Button></DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default TeamsDesk;
