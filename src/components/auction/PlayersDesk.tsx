import React from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from "@mui/material";
import { UploadFileRounded, WhatsApp } from "@mui/icons-material";
import useSWR from "swr";
import AuctionService, { AUCTION_ROLES, type AuctionState, type ManagedPlayer, type PlayerDraft } from "../../services/AuctionService";
import TournamentService from "../../services/TournamentService";
import { amountText, figure } from "../../utils/auctionMoney";
import { parseTable, playersFromRows, rowsFromFile } from "../../utils/auctionImport";
import { AmountField, PictureField, Toggle } from "./fields";
import { A, Empty, Note, Panel, PlayerPhoto, useDo } from "./kit";
import { PlayersList } from "./Squads";

type Do = ReturnType<typeof useDo>;
interface Props { state: AuctionState; code: string; authKey: string; show: (s: AuctionState) => void; doing: Do; onRegistration: () => void }

/** One player: details, and the result by hand (a kept player, a mistake put right). */
const PlayerDialog: React.FC<Props & { player: ManagedPlayer; onClose: () => void }> = ({ state, code, authKey, show, doing, player, onClose }) => {
  const { run, busy, say } = doing;
  const { auction } = state;
  const [d, setD] = React.useState({ name: player.name, role: player.role, category: player.category, city: player.city, batting: player.batting, bowling: player.bowling, about: player.about, phone: player.phone, photoUrl: player.photoUrl, previousTeamId: player.previousTeamId, paid: player.paid, isIcon: Boolean(player.isIcon) });
  const [base, setBase] = React.useState<number | null>(player.ownBase || null);
  const [team, setTeam] = React.useState(player.teamId);
  const [price, setPrice] = React.useState<number | null>(player.price || null);
  const [free, setFree] = React.useState(player.status === "sold" && !player.price);
  const set = (key: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD((x) => ({ ...x, [key]: e.target.value }));
  const onStage = state.live?.playerId === player.id && (state.live.phase === "bidding" || state.live.phase === "rtm");
  const save = async () => {
    const next = await run(() => AuctionService.updatePlayers(code, authKey, [player.id], { ...d, basePrice: base ?? 0 }), "Saved");
    if (next) { show(next); onClose(); }
  };
  const result = async (body: Record<string, unknown>, done: string) => {
    // The badge switched on just before "Put into the team" counts too.
    if (d.isIcon !== Boolean(player.isIcon) && !(await run(() => AuctionService.updatePlayers(code, authKey, [player.id], { isIcon: d.isIcon })))) return;
    if (await run(() => AuctionService.host(code, authKey, "result", { playerId: player.id, ...body }), done)) onClose();
  };
  const remove = async () => {
    const next = await run(() => AuctionService.removePlayers(code, authKey, [player.id]), "Removed");
    if (next) { show(next); onClose(); }
  };
  const accept = async (yes: boolean) => {
    const next = await run(() => AuctionService.updatePlayers(code, authKey, [player.id], { accept: yes }), yes ? "Accepted" : "Refused");
    if (next) { show(next); onClose(); }
  };
  const wa = player.phone.replace(/\D/g, "");
  const listed = player.status !== "pending" && player.status !== "rejected";
  return (
    <Dialog open onClose={onClose} maxWidth="sm">
      <DialogTitle>{player.name}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.75, gridTemplateColumns: "minmax(0,1fr)" }}>
        {(player.answers.some(Boolean) || player.payRef) && (
          <Box sx={{ p: 1.5, borderRadius: "10px", background: A.page }}>
            {player.answers.map((a, i) => a && <Typography key={auction.questions[i] ?? i} sx={{ fontSize: 15 }}>{auction.questions[i] ?? "Answer"} <b>{a}</b></Typography>)}
            {player.payRef && <Typography sx={{ fontSize: 15 }}>Payment reference <b>{player.payRef}</b></Typography>}
          </Box>
        )}
        {!listed && (
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="contained" color="success" disabled={busy} onClick={() => accept(true)} sx={{ flex: 1, color: "#fff" }}>Accept</Button>
            {player.status === "pending" && <Button variant="outlined" disabled={busy} onClick={() => accept(false)} sx={{ flex: 1 }}>Refuse</Button>}
          </Box>
        )}
        <PictureField label="Add a photo" square url={d.photoUrl} onChange={(photoUrl) => setD((x) => ({ ...x, photoUrl }))} onProblem={(t) => say(t, true)} />
        <TextField label="Name" value={d.name} onChange={set("name")} inputProps={{ maxLength: 60 }} />
        <Toggle label="Icon player" hint="A gold badge next to the name, for everyone to see. It goes along into the tournament." checked={d.isIcon} onChange={(isIcon) => setD((x) => ({ ...x, isIcon }))} />
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "1fr 1fr" } }}>
          <TextField select label="Plays as" value={d.role} onChange={set("role")}><MenuItem value="">Not set</MenuItem>{AUCTION_ROLES.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</TextField>
          {auction.categories.length > 0 && <TextField select label="Category" value={d.category} onChange={set("category")}><MenuItem value="">None</MenuItem>{auction.categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}</TextField>}
          <AmountField label="Own base price" optional value={base} onChange={setBase} helperText={`Empty: ${amountText(auction.categories.find((c) => c.id === d.category)?.basePrice ?? auction.basePrice, auction.unit)}`} />
          <TextField label="Phone (only you see it)" value={d.phone} onChange={set("phone")} inputProps={{ inputMode: "tel", maxLength: 20 }} />
          <TextField label="City or area" value={d.city} onChange={set("city")} inputProps={{ maxLength: 60 }} />
          <TextField label="Batting" placeholder="Right-hand bat" value={d.batting} onChange={set("batting")} inputProps={{ maxLength: 40 }} />
          <TextField label="Bowling" placeholder="Off spin" value={d.bowling} onChange={set("bowling")} inputProps={{ maxLength: 40 }} />
          {auction.rtmCards > 0 && <TextField select label="Last season's team" value={d.previousTeamId} onChange={set("previousTeamId")}><MenuItem value="">None</MenuItem>{state.teams.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>}
        </Box>
        <TextField label="A line for the big screen" placeholder="312 runs last season" value={d.about} onChange={set("about")} inputProps={{ maxLength: 140 }} />
        {auction.fee && <Toggle label={`Paid the entry fee (${auction.fee})`} checked={d.paid} onChange={(paid) => setD((x) => ({ ...x, paid }))} />}
        {listed && !onStage && (
          <Box sx={{ pt: 1.75, borderTop: `1px solid ${A.line}`, display: "grid", gap: 1.5 }}>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 16.5 }}>{player.status === "sold" ? "Change the result" : "Put straight into a team"}</Typography>
              <Note>{player.status === "sold" ? "For mistakes. Purses are worked out again." : "For captains and players a team keeps, without bidding."}</Note>
            </Box>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "1fr 1fr" }}>
              <TextField select label="Team" value={team} onChange={(e) => setTeam(e.target.value)}>{state.teams.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
              <AmountField label="Price" optional value={free ? null : price} disabled={free} onChange={setPrice} />
            </Box>
            <Toggle label="No money leaves the purse" checked={free} onChange={setFree} />
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              <Button variant="outlined" disabled={busy || !team || (!free && !price)} onClick={() => result({ status: "sold", teamId: team, price: free ? 0 : price, retained: player.status !== "sold" || player.retained }, "Put into the team")}>{player.status === "sold" ? "Change it" : "Put into the team"}</Button>
              {player.status !== "available" && <Button variant="outlined" disabled={busy} onClick={() => result({ status: "available" }, "Back on the list")}>Back on the list</Button>}
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap" }}>
        {player.status !== "sold" && !onStage && <Button color="error" disabled={busy} onClick={remove}>Remove</Button>}
        {wa.length >= 10 && <Button startIcon={<WhatsApp />} href={`https://wa.me/${wa.length === 10 ? `91${wa}` : wa}`} target="_blank" rel="noopener">WhatsApp</Button>}
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" disabled={busy} onClick={save}>Save</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Typed, pasted or from an Excel file. */
const AddDialog: React.FC<Props & { onClose: () => void }> = ({ state, code, authKey, show, doing, onClose }) => {
  const { run, busy, say } = doing;
  const [text, setText] = React.useState("");
  const [fromFile, setFromFile] = React.useState<PlayerDraft[] | null>(null);
  const file = React.useRef<HTMLInputElement>(null);
  const players = React.useMemo(() => fromFile ?? playersFromRows(parseTable(text)), [fromFile, text]);
  const pick = async (f?: File) => {
    if (!f) return;
    try {
      const found = playersFromRows(await rowsFromFile(f));
      if (!found.length) say("No players were found in this file. The first column should have their names.", true);
      else setFromFile(found);
    } catch (e) {
      say(e instanceof Error ? e.message : "This file couldn't be read.", true);
    }
    if (file.current) file.current.value = "";
  };
  const add = async () => {
    const next = await run(() => AuctionService.addPlayers(code, authKey, players));
    if (!next) return;
    say(next.skipped ? `${next.added} added. ${next.skipped} were already on the list.` : `${next.added} added`);
    show(next);
    onClose();
  };
  return (
    <Dialog open onClose={onClose} maxWidth="sm">
      <DialogTitle>Add players</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.75, gridTemplateColumns: "minmax(0,1fr)" }}>
        {fromFile ? <Button sx={{ justifySelf: "start" }} onClick={() => setFromFile(null)}>Choose something else</Button> : (
          <>
            <TextField multiline minRows={5} maxRows={12} label="One player on each line" placeholder={"Rohan Pillai, Wicketkeeper, 98765 43210\nArjun Rawat, Batter\nKabir Shaikh, Bowler, 2000"} value={text} onChange={(e) => setText(e.target.value)} helperText="Role, phone, base price and category are found by themselves. You can also copy rows out of Excel or Google Sheets and paste them here." />
            <Button variant="outlined" startIcon={<UploadFileRounded />} onClick={() => file.current?.click()} sx={{ justifySelf: "start" }}>Open an Excel or CSV file</Button>
            <input ref={file} hidden type="file" accept=".xlsx,.csv,.tsv,.txt,.xls" onChange={(e) => void pick(e.target.files?.[0])} />
          </>
        )}
        {players.length > 0 && (
          <Box>
            <Typography sx={{ fontWeight: 800, mb: 0.5 }}>{players.length} {players.length === 1 ? "player" : "players"} found</Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, maxHeight: 230, overflowY: "auto" }}>
              {players.slice(0, 200).map((p, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <Box component="li" key={i} sx={{ py: 0.75, borderTop: `1px solid ${A.line}` }}><Typography sx={{ fontWeight: 700, fontSize: 15 }}>{p.name}</Typography><Note>{[p.role, p.category, p.basePrice ? figure(Number(p.basePrice)) : "", p.phone, p.city, p.batting, p.bowling].filter(Boolean).join(", ")}</Note></Box>
              ))}
            </Box>
            {players.some((p) => p.category && !state.auction.categories.some((c) => c.name.toLowerCase() === String(p.category).toLowerCase())) && <Note sx={{ mt: 1 }}>Categories that aren't in the settings are left out. Add them there first if you need them.</Note>}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy || !players.length} onClick={add}>{players.length ? `Add ${players.length}` : "Add"}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Players and teams out of one of the organizer's own tournaments. */
export const ImportDialog: React.FC<Props & { onClose: () => void }> = ({ code, authKey, show, doing, onClose }) => {
  const { run, busy, say } = doing;
  const { data, error } = useSWR("auction-my-tournaments", () => TournamentService.getTournaments());
  const list = Array.isArray(data) ? data : (data as unknown as { tournaments?: Array<{ id: string; name: string }> })?.tournaments ?? [];
  const [id, setId] = React.useState("");
  const [teams, setTeams] = React.useState(false);
  const go = async () => {
    const next = await run(() => AuctionService.importTournament(code, { key: authKey, tournamentId: id, teams }));
    if (!next) return;
    say(`${next.added} players${next.addedTeams ? ` and ${next.addedTeams} teams` : ""} added`);
    show(next);
    onClose();
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>From a tournament</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.75 }}>
        <Note>Brings in everyone on its player list and in its squads. Players with a profile keep their photo and career figures.</Note>
        {error ? <Note>Your tournaments couldn't be loaded.</Note> : data && !list.length ? <Note>You don't have a tournament yet.</Note> : (
          <TextField select label="Tournament" value={id} onChange={(e) => setId(e.target.value)}>{list.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
        )}
        <Toggle label="Bring its teams too" checked={teams} onChange={setTeams} />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy || !id} onClick={go}>Bring them in</Button></DialogActions>
    </Dialog>
  );
};

const PlayersDesk: React.FC<Props> = (props) => {
  const { state, code, authKey, show, doing, onRegistration } = props;
  const { run, busy } = doing;
  const all = state.manage?.players ?? [];
  const [openId, setOpenId] = React.useState("");
  const [adding, setAdding] = React.useState<"" | "list" | "tournament">("");
  const open = all.find((p) => p.id === openId);
  const pending = all.filter((p) => p.status === "pending");
  const listed = all.filter((p) => p.status !== "pending" && p.status !== "rejected");
  const accept = async (ids: string[], yes: boolean) => {
    const next = await run(() => AuctionService.updatePlayers(code, authKey, ids, { accept: yes }), yes ? (ids.length > 1 ? `${ids.length} accepted` : "Accepted") : "Refused");
    if (next) show(next);
  };
  const buttons = (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
      <Button variant="contained" onClick={() => setAdding("list")}>Add players</Button>
      {state.me.owner && <Button variant="outlined" onClick={() => setAdding("tournament")}>From a tournament</Button>}
      <Button variant="outlined" onClick={onRegistration}>{state.auction.registration ? "Registration link" : "Let players register"}</Button>
    </Box>
  );
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "minmax(0,1fr)" }}>
      {pending.length > 0 && (
        <Panel title={`${pending.length} ${pending.length === 1 ? "player wants" : "players want"} to join`} aside={pending.length > 1 ? <Button variant="outlined" disabled={busy} onClick={() => accept(pending.map((p) => p.id), true)}>Accept all</Button> : undefined}>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {pending.map((p) => (
              <Box component="li" key={p.id} sx={{ py: 1.25, borderTop: `1px solid ${A.line}`, display: "flex", flexWrap: "wrap", gap: 1.25, alignItems: "center" }}>
                <PlayerPhoto player={p} plain sx={{ width: 52, height: 52, borderRadius: "9px" }} />
                <Box sx={{ flex: 1, minWidth: 150 }}>
                  <Typography sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{p.name}</Typography>
                  <Note>{[p.role, p.city, p.phone, p.payRef ? `paid, ref. ${p.payRef}` : ""].filter(Boolean).join(", ")}</Note>
                </Box>
                <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                  <Button size="small" variant="contained" color="success" disabled={busy} onClick={() => accept([p.id], true)} sx={{ color: "#fff" }}>Accept</Button>
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => accept([p.id], false)}>Refuse</Button>
                  <Button size="small" onClick={() => setOpenId(p.id)}>Details</Button>
                </Box>
              </Box>
            ))}
          </Box>
        </Panel>
      )}
      <Panel title={listed.length ? `${listed.length} players` : "Players"} aside={listed.length ? buttons : undefined}>
        <PlayersList state={state} players={listed} onPlayer={(p) => setOpenId(p.id)} empty={<Empty title="Who is up for auction?" text="Type or paste names, open an Excel file, bring in a tournament, or let players put their own name in."><Box sx={{ display: "grid", justifyContent: "center" }}>{buttons}</Box></Empty>} />
      </Panel>
      {open && <PlayerDialog key={open.id} {...props} player={open} onClose={() => setOpenId("")} />}
      {adding === "list" && <AddDialog {...props} onClose={() => setAdding("")} />}
      {adding === "tournament" && <ImportDialog {...props} onClose={() => setAdding("")} />}
    </Box>
  );
};

export default PlayersDesk;
