import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, IconButton, TextField, Typography } from "@mui/material";
import { AddRounded, CloseRounded } from "@mui/icons-material";
import AuctionService from "../../services/AuctionService";
import AuthService from "../../services/AuthService";
import { canUnlockWithVideo } from "../../hooks/useAdMob";
import { mayCreate, spendPass } from "../../utils/videoPass";
import { enablePush } from "../../utils/push";
import { amountText } from "../../utils/auctionMoney";
import AppSpinner from "../AppSpinner";
import MetaHelmet from "../MetaHelmet";
import { AmountField, Choice, Toggle } from "./fields";
import { softCardSx } from "../tournament/softCard";
import { suggestSteps, TEAM_COLORS } from "./demo";
import { A, AuctionFrame, Note, Paddle, poster, useDo, inAuction } from "./kit";

const STEPS = ["The auction", "The teams", "The money"] as const;
export const UNITS = [["pts", "Points"], ["₹", "Rupees (₹)"], ["$", "Dollars ($)"]] as const;

/** /auction/new -- three short steps, everything can be changed later. */
const NewAuctionPage: React.FC = () => {
  const navigate = useNavigate();
  const { busy, run, say, toast } = useDo();
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState("");
  const [city, setCity] = React.useState("");
  const [startsAt, setStartsAt] = React.useState("");
  const [teams, setTeams] = React.useState(["", "", "", ""]);
  const [unit, setUnit] = React.useState<string>("pts");
  const [purse, setPurse] = React.useState<number | null>(100000);
  const [base, setBase] = React.useState<number | null>(1000);
  const [min, setMin] = React.useState("11");
  const [max, setMax] = React.useState("15");
  const [phoneBids, setPhoneBids] = React.useState(true);

  // In the apps, every auction after the first one asks for a video.
  const [open, setOpen] = React.useState(() => !canUnlockWithVideo());

  React.useEffect(() => {
    if (!AuthService.isLoggedIn()) {
      navigate("/login", { replace: true, state: { next_redirect: "/auction/new" } });
      return undefined;
    }
    let here = true;
    void mayCreate("auction").then((yes) => {
      if (!here) return;
      if (yes) setOpen(true);
      else navigate("/auction", { replace: true });
    });
    return () => {
      here = false;
    };
  }, [navigate]);

  const named = teams.map((t) => t.trim()).filter(Boolean);
  const next = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 0 && name.trim().length < 2) return say("Give the auction a name.", true);
    if (step === 1) {
      if (new Set(named.map((t) => t.toLowerCase())).size < named.length) return say("Two teams have the same name.", true);
      if (named.length === 1) return say("Add at least two teams, or leave them all empty for now.", true);
    }
    if (step < 2) return setStep(step + 1);
    if (!purse || !base) return say("Enter the purse and the base price.", true);
    const [minSquad, maxSquad] = [Number(min), Number(max)];
    if (base * minSquad > purse) return say(`${minSquad} players at the base price cost more than the purse. Raise the purse or lower the base price.`, true);
    const made = await run(() =>
      AuctionService.create({
        name, city, startsAt: startsAt ? new Date(startsAt).toISOString() : "", unit, purse, basePrice: base, steps: suggestSteps(base), minSquad, maxSquad, phoneBids,
        teams: named.map((t, i) => ({ name: t, color: TEAM_COLORS[i % TEAM_COLORS.length] })),
      }),
    );
    if (made) {
      spendPass("auction");
      navigate(`/auction/${made.code}/desk`, { replace: true });
      // So a reminder to start or finish it can reach their phone.
      void enablePush();
    }
    return undefined;
  };

  return (
    <>
      <MetaHelmet pageTitle="Create a cricket player auction" canonical="/auction/new" robots="noindex,follow" />
      <AuctionFrame title="New auction">
        {!open ? <Box sx={{ py: 8, textAlign: "center" }}><AppSpinner /></Box> : <Box component="form" onSubmit={next} sx={{ ...softCardSx, maxWidth: 560, mx: "auto", p: { xs: 2, sm: 3 } }}>
          <Box role="img" aria-label={`Step ${step + 1} of 3: ${STEPS[step]}`} sx={{ display: "flex", gap: 0.75, mb: 2.5 }}>
            {STEPS.map((s, i) => <Box key={s} sx={{ flex: 1, height: 6, borderRadius: 9, minWidth: 0, background: i <= step ? A.board : "#d3dfd9" }} />)}
          </Box>
          <Typography component="h2" sx={{ ...poster, fontSize: 25, mb: 2 }}>{STEPS[step]}</Typography>

          {step === 0 && (
            <Box sx={{ display: "grid", gap: 2.25, gridTemplateColumns: "minmax(0,1fr)" }}>
              <TextField label="Name of the tournament or auction" value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 80 }} />
              <TextField label="City or place (if you like)" value={city} onChange={(e) => setCity(e.target.value)} inputProps={{ maxLength: 80 }} />
              <TextField label="Date and time (if you know it)" type="datetime-local" InputLabelProps={{ shrink: true }} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} helperText="Tap the box to choose. You can add it later." />
            </Box>
          )}

          {step === 1 && (
            <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: "minmax(0,1fr)" }}>
              <Note>Colours, logos and owners come later. Each team gets its own bidding link.</Note>
              {teams.map((team, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <Box key={i} sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                  <Paddle team={{ name: team.trim() || String(i + 1), color: TEAM_COLORS[i % TEAM_COLORS.length], logoUrl: "" }} size={38} dim={!team.trim()} />
                  <TextField size="small" value={team} placeholder={`Team ${i + 1}`} inputProps={{ maxLength: 50, "aria-label": `Name of team ${i + 1}` }} onChange={(e) => setTeams((all) => all.map((t, n) => (n === i ? e.target.value : t)))} />
                  <IconButton aria-label={`Remove team ${i + 1}`} disabled={teams.length <= 2} onClick={() => setTeams((all) => all.filter((_, n) => n !== i))}><CloseRounded /></IconButton>
                </Box>
              ))}
              <Button variant="outlined" startIcon={<AddRounded />} disabled={teams.length >= 40} onClick={() => setTeams((all) => [...all, ""])} sx={{ justifySelf: "start" }}>Add a team</Button>
            </Box>
          )}

          {step === 2 && (
            <Box sx={{ display: "grid", gap: 2.25, gridTemplateColumns: "minmax(0,1fr)" }}>
              <Choice label="Teams pay with" options={UNITS} value={unit as "pts"} onPick={setUnit} />
              <AmountField label="Each team can spend" value={purse} onChange={setPurse} />
              <AmountField label="Base price of a player" value={base} onChange={setBase} helperText="Where the bidding starts. Players and categories can have their own." />
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 1.5 }}>
                <TextField label="Fewest players" type="number" value={min} onChange={(e) => setMin(e.target.value)} inputProps={{ min: 1, max: 100 }} />
                <TextField label="Most players" type="number" value={max} onChange={(e) => setMax(e.target.value)} inputProps={{ min: 1, max: 100 }} />
              </Box>
              <Toggle label="Teams bid from their phones" hint="Off: everyone sits in one room and you enter the bids." checked={phoneBids} onChange={setPhoneBids} />
              {purse && base && Number(min) > 0 ? <Note>A squad has {min} to {max} players. Every team keeps {amountText(base, unit)} back for each place it still has to fill, so its first bid can go up to {amountText(Math.max(purse - (Number(min) - 1) * base, 0), unit)}.</Note> : null}
            </Box>
          )}

          <Box sx={{ mt: 3.5, display: "flex", gap: 1 }}>
            {step > 0 && <Button variant="outlined" onClick={() => setStep(step - 1)}>Back</Button>}
            <Button type="submit" variant="contained" color="secondary" disabled={busy} sx={{ flex: 1, minHeight: { xs: 44, sm: 52 }, fontSize: { xs: 15, sm: 17 } }}>{step < 2 ? "Continue" : busy ? "Creating" : "Create the auction"}</Button>
          </Box>
        </Box>}
      </AuctionFrame>
      {toast}
    </>
  );
};

export default inAuction(NewAuctionPage);
