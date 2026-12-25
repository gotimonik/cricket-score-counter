import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import { DownloadRounded, IosShareRounded } from "@mui/icons-material";
import AuctionService, { type AuctionPlayer, type AuctionState } from "../../services/AuctionService";
import { drawSoldCard } from "../../utils/auctionCards";
import { toCsv } from "../../utils/auctionImport";
import { amountText } from "../../utils/auctionMoney";
import { APP_URL } from "../../utils/constant";
import { pdfFileName, savePdf } from "../../utils/pdf";
import { shareNative } from "../../utils/share";
import PdfButton from "../share/PdfButton";
import { Choice } from "./fields";
import { A, figures, LinkButton, Note, Paddle, Panel, PlayerPhoto, useDo } from "./kit";
import { categoryOf, teamById } from "./Stage";
import { balanceText, squadOf } from "./Squads";

const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};

/** A sold player's picture, to save or to send on. */
export const SoldCardDialog: React.FC<{ state: AuctionState; player: AuctionPlayer; onClose: () => void }> = ({ state, player, onClose }) => {
  const team = teamById(state, player.teamId);
  const { auction } = state;
  const [card, setCard] = React.useState<{ blob: Blob; url: string } | null>(null);
  const [problem, setProblem] = React.useState("");
  const id = `${player.id}-${player.price}-${player.teamId}`;
  React.useEffect(() => {
    let url = "";
    let gone = false;
    if (team) {
      drawSoldCard(player, team, auction).then(
        (blob) => {
          if (gone) return;
          url = URL.createObjectURL(blob);
          setCard({ blob, url });
        },
        () => setProblem("The picture couldn't be made on this phone."),
      );
    }
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!team) return null;
  const file = pdfFileName(player.name, "sold").replace(/pdf$/, "png");
  const share = async () => {
    if (!card) return;
    const text = `${player.name} goes to ${team.name} for ${amountText(player.price, auction.unit)} in ${auction.name}`;
    if ((await shareNative({ title: auction.name, text, url: `${APP_URL}/auction/${auction.code}`, image: card.blob, fileName: file })) === "unsupported") save(card.blob, file);
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>{player.name}</DialogTitle>
      <DialogContent>
        <Box sx={{ aspectRatio: "4 / 5", borderRadius: "12px", overflow: "hidden", background: team.color, display: "grid", placeItems: "center" }}>
          {card ? <Box component="img" src={card.url} alt={`${player.name}, sold to ${team.name} for ${amountText(player.price, auction.unit)}`} sx={{ width: "100%", display: "block" }} /> : <Typography sx={{ color: "#fff" }}>{problem || "Drawing the card"}</Typography>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="outlined" startIcon={<DownloadRounded />} disabled={!card} onClick={() => card && void savePdfOrImage(card.blob, file)}>Save</Button>
        <Button variant="contained" startIcon={<IosShareRounded />} disabled={!card} onClick={share}>Send</Button>
      </DialogActions>
    </Dialog>
  );
};
/** In the apps a file goes through the share menu; in a browser it is downloaded. */
const savePdfOrImage = (blob: Blob, name: string) => savePdf(blob, name, APP_URL);

export const auctionCsv = (state: AuctionState) =>
  toCsv([
    ["Team", "Player", "Role", "Category", "City", `Price (${state.auction.unit})`, "Kept", "Result"],
    ...state.teams.flatMap((t) => squadOf(state, t.id).map((p) => [t.name, p.name, p.role, categoryOf(state, p), p.city, p.price, p.retained ? "Yes" : "", "Sold"])),
    ...state.players.filter((p) => p.status !== "sold").map((p) => ["", p.name, p.role, categoryOf(state, p), p.city, "", "", p.status === "unsold" ? "Unsold" : "Not called"]),
  ]);

/** The auction in figures: the most wanted players and how each team spent. */
export const Results: React.FC<{ state: AuctionState; onPlayer: (p: AuctionPlayer) => void }> = ({ state, onPlayer }) => {
  const { unit } = state.auction;
  const bought = state.players.filter((p) => p.status === "sold" && !p.retained);
  if (!bought.length) return null;
  const top = [...bought].sort((a, b) => b.price - a.price).slice(0, 5);
  const steals = [...bought].filter((p) => p.base > 0).sort((a, b) => b.price / b.base - a.price / a.base).slice(0, 1);
  const total = bought.reduce((n, p) => n + p.price, 0);
  const most = Math.max(...state.teams.map((t) => t.spent), 1);
  return (
    <Panel title="The auction in figures">
      <Typography sx={{ fontSize: 16, lineHeight: 1.5 }}>
        {bought.length} players sold for {amountText(total, unit)}, about {amountText(Math.round(total / bought.length), unit)} each.
        {steals[0] && steals[0].price >= steals[0].base * 2 ? ` The biggest fight was over ${steals[0].name}, who went for ${Math.round((steals[0].price / steals[0].base) * 10) / 10} times the base price.` : ""}
      </Typography>
      <Typography sx={{ mt: 2.25, mb: 0.5, fontWeight: 800 }}>Most expensive players</Typography>
      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {top.map((p) => (
          <Box component="li" key={p.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1, borderTop: `1px solid ${A.line}` }}>
            <PlayerPhoto player={p} plain sx={{ width: 44, height: 44, borderRadius: "9px" }} />
            <Box sx={{ flex: 1, minWidth: 0 }}><Typography sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{p.name}</Typography><Note>{teamById(state, p.teamId)?.name}</Note></Box>
            <Box sx={{ flex: "none", display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "flex-end", sm: "center" }, gap: 0.5 }}>
              <Typography sx={{ ...figures, color: A.sold }}>{amountText(p.price, unit)}</Typography>
              <Button size="small" onClick={() => onPlayer(p)} sx={{ minWidth: 0, minHeight: 40, px: 1 }}>Share card</Button>
            </Box>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2.25, mb: 1, fontWeight: 800 }}>What each team spent</Typography>
      <Box sx={{ display: "grid", gap: 1.25 }}>
        {[...state.teams].sort((a, b) => b.spent - a.spent).map((t) => (
          <Box key={t.id} sx={{ display: "flex", gap: 1.25, alignItems: "center" }}>
            <Paddle team={t} size={28} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 15, overflowWrap: "anywhere" }}><b>{t.name}</b> {amountText(t.spent, unit)}</Typography>
              <Box aria-hidden sx={{ my: 0.5, height: 9, borderRadius: "3px", width: `${Math.max((t.spent / most) * 100, 1)}%`, background: t.color }} />
              <Note>{balanceText(squadOf(state, t.id))}</Note>
            </Box>
          </Box>
        ))}
      </Box>
    </Panel>
  );
};

export const Downloads: React.FC<{ state: AuctionState }> = ({ state }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
    <PdfButton make={async () => (await import("../../utils/auctionPdf")).auctionPdf(state)} fileName={pdfFileName(state.auction.name, "squads")} url={`${APP_URL}/auction/${state.code}`} event="auction_pdf" sx={{ background: "#fff", color: A.ink, border: "1px solid #cdb9c8", "&:hover": { background: "#faf5f9" }, borderRadius: "10px", minHeight: 46, "& .MuiButton-startIcon": { color: A.velvet } }}>Squads as PDF</PdfButton>
    <Button variant="outlined" startIcon={<DownloadRounded />} onClick={() => void savePdf(new Blob([auctionCsv(state)], { type: "text/csv" }), pdfFileName(state.auction.name, "squads").replace(/pdf$/, "csv"), APP_URL)}>Squads for Excel</Button>
  </Box>
);

/** The squads become a tournament, ready for the first match. */
export const TournamentPanel: React.FC<{ state: AuctionState; code: string; authKey: string; doing: ReturnType<typeof useDo> }> = ({ state, code, authKey, doing }) => {
  const navigate = useNavigate();
  const { run, busy } = doing;
  const [open, setOpen] = React.useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStart] = React.useState(today);
  const [endDate, setEnd] = React.useState(today);
  const [location, setLocation] = React.useState(state.auction.city);
  const [overs, setOvers] = React.useState("8");
  const [ball, setBall] = React.useState<"tennis" | "leather">("tennis");
  const go = async () => {
    const made = await run(() => AuctionService.makeTournament(code, { key: authKey, startDate, endDate, location, ballType: ball, oversPerMatch: Number(overs) }));
    if (made) navigate(`/tournaments/${made.tournamentId}`);
  };
  const id = state.auction.tournamentId;
  return (
    <Panel title="Play the tournament">
      <Note sx={{ mb: 1.5 }}>{id ? "The squads are in your tournament." : "All squads move into a new tournament with one button: schedule, live scores, points table and stats are ready."}</Note>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {id && <LinkButton to={`/tournaments/${id}`} variant="contained">Open the tournament</LinkButton>}
        <Button variant={id ? "outlined" : "contained"} color={id ? "primary" : "secondary"} onClick={() => setOpen(true)}>{id ? "Make another one" : "Make the tournament"}</Button>
      </Box>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Make the tournament</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "1fr 1fr" }}>
            <TextField label="First day" type="date" InputLabelProps={{ shrink: true }} value={startDate} onChange={(e) => { setStart(e.target.value); if (endDate < e.target.value) setEnd(e.target.value); }} />
            <TextField label="Last day" type="date" InputLabelProps={{ shrink: true }} value={endDate} onChange={(e) => setEnd(e.target.value)} />
          </Box>
          <TextField label="Ground or city" value={location} onChange={(e) => setLocation(e.target.value)} />
          <TextField label="Overs in a match" type="number" value={overs} onChange={(e) => setOvers(e.target.value)} inputProps={{ min: 1, max: 100 }} />
          <Choice label="Ball" options={[["tennis", "Tennis"], ["leather", "Leather"]]} value={ball} onPick={setBall} />
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" disabled={busy || !location.trim()} onClick={go}>Make it</Button></DialogActions>
      </Dialog>
    </Panel>
  );
};
