import React from "react";
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Typography } from "@mui/material";
import AuctionService, { type AuctionState, type AuctionTrade } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { AmountField } from "./fields";
import { A, Note, Panel, useDo } from "./kit";
import { squadOf } from "./Squads";
import { teamById } from "./Stage";

const SAYS: Record<AuctionTrade["status"], string> = { offered: "Waiting for an answer", accepted: "Agreed, waiting for the organizer", done: "Done", refused: "Refused" };

export const TradeRow: React.FC<{ state: AuctionState; trade: AuctionTrade; children?: React.ReactNode }> = ({ state, trade: t, children }) => {
  const names = (ids: string[]) => ids.map((id) => state.players.find((p) => p.id === id)?.name ?? "a player").join(", ");
  const gives = [names(t.give), t.cash ? amountText(t.cash, state.auction.unit) : ""].filter(Boolean).join(" and ") || "nothing";
  return (
    <Box sx={{ py: 1.25, borderTop: `1px solid ${A.line}`, mt: 1.25 }}>
      <Typography sx={{ fontSize: 15.5, lineHeight: 1.4 }}><b>{teamById(state, t.from)?.name}</b> gives {gives}. <b>{teamById(state, t.to)?.name}</b> gives {names(t.take) || "nothing"}.</Typography>
      <Note>{SAYS[t.status]}</Note>
      {children && <Box sx={{ mt: 0.75, display: "flex", flexWrap: "wrap", gap: 0.75 }}>{children}</Box>}
    </Box>
  );
};

const Pick: React.FC<{ title: string; state: AuctionState; teamId: string; chosen: string[]; onChange: (ids: string[]) => void }> = ({ title, state, teamId, chosen, onChange }) => (
  <Box>
    <Typography sx={{ fontWeight: 750, fontSize: 15 }}>{title}</Typography>
    <Box sx={{ maxHeight: 190, overflowY: "auto" }}>
      {squadOf(state, teamId).map((p) => (
        <FormControlLabel key={p.id} sx={{ display: "flex", m: 0 }} control={<Checkbox checked={chosen.includes(p.id)} onChange={(e) => onChange(e.target.checked ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))} />} label={`${p.name}, ${amountText(p.price, state.auction.unit)}`} />
      ))}
    </Box>
  </Box>
);

/** A team's own trades: offers in, offers out, and a new one. */
export const TeamTrades: React.FC<{ state: AuctionState; code: string; authKey: string; show: (s: AuctionState) => void; doing: ReturnType<typeof useDo> }> = ({ state, code, authKey, show, doing }) => {
  const { run, busy } = doing;
  const me = state.me.teamId;
  const [open, setOpen] = React.useState(false);
  const [to, setTo] = React.useState("");
  const [give, setGive] = React.useState<string[]>([]);
  const [take, setTake] = React.useState<string[]>([]);
  const [cash, setCash] = React.useState<number | null>(null);
  const offer = async () => {
    const next = await run(() => AuctionService.offerTrade(code, authKey, { to, give, take, cash: cash ?? 0 }), "Offer sent");
    if (!next) return;
    show(next);
    setOpen(false);
    setGive([]);
    setTake([]);
    setCash(null);
  };
  const answer = async (id: string, ok: boolean) => {
    const next = await run(() => AuctionService.answerTrade(code, authKey, id, ok), ok ? "Agreed. The organizer has the last word." : "Refused");
    if (next) show(next);
  };
  const mine = state.trades.filter((t) => t.status !== "refused" && (t.from === me || t.to === me));
  if (!state.auction.tradesOpen && !mine.length) return null;
  return (
    <Panel title="Trades" aside={state.auction.tradesOpen && <Button variant="contained" onClick={() => setOpen(true)}>Offer a trade</Button>}>
      <Note>{state.auction.tradesOpen ? "Swap players with another team. Each player's price moves along with the player." : "Trades are closed."}</Note>
      {mine.map((t) => (
        <TradeRow key={t.id} state={state} trade={t}>
          {t.status === "offered" && t.to === me && <Button size="small" variant="contained" color="success" sx={{ color: "#fff" }} disabled={busy} onClick={() => answer(t.id, true)}>Agree</Button>}
          {t.status === "offered" && <Button size="small" variant="outlined" disabled={busy} onClick={() => answer(t.id, false)}>{t.to === me ? "Refuse" : "Take back"}</Button>}
        </TradeRow>
      ))}
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Offer a trade</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.75 }}>
          <TextField select label="With" value={to} onChange={(e) => { setTo(e.target.value); setTake([]); }}>{state.teams.filter((t) => t.id !== me).map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}</TextField>
          <Pick title="You give" state={state} teamId={me} chosen={give} onChange={setGive} />
          <AmountField label="You pay on top" optional value={cash} onChange={setCash} />
          {to && <Pick title="You get" state={state} teamId={to} chosen={take} onChange={setTake} />}
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" disabled={busy || !to || (!give.length && !take.length)} onClick={offer}>Send the offer</Button></DialogActions>
      </Dialog>
    </Panel>
  );
};
