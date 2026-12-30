import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import { DownloadRounded, IosShareRounded } from "@mui/icons-material";
import AuctionService, { type AuctionPlayer, type AuctionState, type AuctionTeam } from "../../services/AuctionService";
import { drawHighlightsCard, drawSoldCard, drawSquadCard } from "../../utils/auctionCards";
import { auctionHighlights } from "../../utils/auctionHighlights";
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

/** A picture to save or to send on. `id` changes when it has to be drawn again. */
const PictureDialog: React.FC<{ title: string; alt: string; text: string; file: string; id: string; state: AuctionState; draw: () => Promise<Blob>; onClose: () => void }> = ({ title, alt, text, file, id, state, draw, onClose }) => {
  const [card, setCard] = React.useState<{ blob: Blob; url: string } | null>(null);
  const [problem, setProblem] = React.useState("");
  React.useEffect(() => {
    let url = "";
    let gone = false;
    draw().then(
      (blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      },
      () => !gone && setProblem("The picture couldn't be made on this phone."),
    );
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const share = async () => {
    if (!card) return;
    if ((await shareNative({ title: state.auction.name, text, url: `${APP_URL}/auction/${state.code}`, image: card.blob, fileName: file })) === "unsupported") save(card.blob, file);
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ minHeight: 260, borderRadius: "12px", overflow: "hidden", background: A.board, display: "grid", placeItems: "center" }}>
          {card ? <Box component="img" src={card.url} alt={alt} sx={{ width: "100%", display: "block" }} /> : <Typography sx={{ color: "#fff", p: 2 }}>{problem || "Drawing the picture"}</Typography>}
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
const pngName = (name: string, what: string) => pdfFileName(name, what).replace(/pdf$/, "png");

export const SoldCardDialog: React.FC<{ state: AuctionState; player: AuctionPlayer; onClose: () => void }> = ({ state, player, onClose }) => {
  const team = teamById(state, player.teamId);
  if (!team) return null;
  const price = amountText(player.price, state.auction.unit);
  return <PictureDialog state={state} onClose={onClose} title={player.name} id={`${player.id}-${player.price}-${player.teamId}`} file={pngName(player.name, "sold")} alt={`${player.name}, sold to ${team.name} for ${price}`} text={`${player.name} goes to ${team.name} for ${price} in ${state.auction.name}`} draw={() => drawSoldCard(player, team, state.auction)} />;
};

/** A team's squad as a picture: what owners send to their WhatsApp group. */
export const SquadCardDialog: React.FC<{ state: AuctionState; team: AuctionTeam; onClose: () => void }> = ({ state, team, onClose }) => {
  const squad = squadOf(state, team.id);
  return <PictureDialog state={state} onClose={onClose} title={team.name} id={squad.map((p) => `${p.id}${p.price}`).join()} file={pngName(team.name, "squad")} alt={`The squad of ${team.name}: ${squad.map((p) => p.name).join(", ")}`} text={`The squad of ${team.name} in ${state.auction.name}`} draw={() => drawSquadCard(team, squad, state.auction)} />;
};
export const SquadCardButton: React.FC<{ state: AuctionState; team: AuctionTeam; big?: boolean }> = ({ state, team, big }) => {
  const [open, setOpen] = React.useState(false);
  if (!squadOf(state, team.id).length) return null;
  return (
    <>
      <Button size={big ? "medium" : "small"} variant={big ? "contained" : "outlined"} startIcon={<IosShareRounded />} aria-label={`Share the squad of ${team.name}`} data-ga-click="auction_squad_card" onClick={() => setOpen(true)}>Share squad</Button>
      {open && <SquadCardDialog state={state} team={team} onClose={() => setOpen(false)} />}
    </>
  );
};
/** In the apps a file goes through the share menu; in a browser it is downloaded. */
const savePdfOrImage = (blob: Blob, name: string) => savePdf(blob, name, APP_URL);

export const auctionCsv = (state: AuctionState) =>
  toCsv([
    ["Team", "Player", "Role", "Category", "City", `Price (${state.auction.unit})`, "Kept", "Icon player", "Result"],
    ...state.teams.flatMap((t) => squadOf(state, t.id).map((p) => [t.name, p.name, p.role, categoryOf(state, p), p.city, p.price, p.retained ? "Yes" : "", p.isIcon ? "Yes" : "", "Sold"])),
    ...state.players.filter((p) => p.status !== "sold").map((p) => ["", p.name, p.role, categoryOf(state, p), p.city, "", "", p.isIcon ? "Yes" : "", p.status === "unsold" ? "Unsold" : "Not called"]),
  ]);

/** The highlights, the most wanted players and how each team spent. */
export const Results: React.FC<{ state: AuctionState; onPlayer: (p: AuctionPlayer) => void }> = ({ state, onPlayer }) => {
  const [sharing, setSharing] = React.useState(false);
  const { unit } = state.auction;
  const bought = state.players.filter((p) => p.status === "sold" && !p.retained);
  if (!bought.length) return null;
  const highlights = auctionHighlights(state);
  const top = [...bought].sort((a, b) => b.price - a.price).slice(0, 5);
  const total = bought.reduce((n, p) => n + p.price, 0);
  const most = Math.max(...state.teams.map((t) => t.spent), 1);
  const line = `${bought.length} ${bought.length === 1 ? "player" : "players"} sold for ${amountText(total, unit)}, about ${amountText(Math.round(total / bought.length), unit)} each`;
  return (
    <Panel title="Highlights" aside={<Button size="small" variant="contained" color="secondary" startIcon={<IosShareRounded />} data-ga-click="auction_highlights_card" onClick={() => setSharing(true)}>Share</Button>}>
      <Typography sx={{ fontSize: 16, lineHeight: 1.5, mb: 1 }}>{line}.</Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {highlights.map((h) => (
          <Box component="li" key={h.title} sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1.1, borderTop: `1px solid ${A.line}` }}>
            {h.player ? <PlayerPhoto player={h.player} plain sx={{ width: 50, height: 50, borderRadius: "10px" }} /> : h.team ? <Box sx={{ width: 50, display: "grid", placeItems: "center", flex: "none" }}><Paddle team={h.team} size={38} /></Box> : <PlayerPhoto player={{ name: h.name, photoUrl: "" }} plain sx={{ width: 50, height: 50, borderRadius: "10px" }} />}
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: A.goldDeep, lineHeight: 1.3 }}>{h.title}</Typography>
              <Typography sx={{ fontSize: 17, fontWeight: 800, lineHeight: 1.25, overflowWrap: "anywhere" }}>{h.name}</Typography>
              <Note>{h.text}</Note>
            </Box>
          </Box>
        ))}
      </Box>
      {sharing && <PictureDialog state={state} onClose={() => setSharing(false)} title="Highlights" id="highlights" file={pngName(state.auction.name, "highlights")} alt={highlights.map((h) => `${h.title}: ${h.name}, ${h.text}`).join(". ")} text={`The highlights of ${state.auction.name}`} draw={() => drawHighlightsCard(highlights, line, state.auction)} />}
      <Typography sx={{ mt: 2.25, mb: 0.5, fontWeight: 800 }}>Most expensive players</Typography>
      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {top.map((p) => (
          <Box component="li" key={p.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1, borderTop: `1px solid ${A.line}` }}>
            <PlayerPhoto player={p} plain sx={{ width: 44, height: 44, borderRadius: "9px" }} />
            <Box sx={{ flex: 1, minWidth: 0 }}><Typography sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{p.name}</Typography><Note>{teamById(state, p.teamId)?.name}</Note></Box>
            <Box sx={{ flex: "none", display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "flex-end", sm: "center" }, gap: 0.5 }}>
              <Typography sx={{ ...figures, color: A.sold }}>{amountText(p.price, unit)}</Typography>
              <Button size="small" onClick={() => onPlayer(p)} sx={{ minWidth: 0, minHeight: { xs: 36, sm: 40 }, px: 1 }}>Share card</Button>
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
    <PdfButton make={async () => (await import("../../utils/auctionPdf")).auctionPdf(state)} fileName={pdfFileName(state.auction.name, "squads")} url={`${APP_URL}/auction/${state.code}`} event="auction_pdf">Squads as PDF</PdfButton>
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
