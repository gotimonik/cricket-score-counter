import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, IconButton, MenuItem, TextField, Typography } from "@mui/material";
import { CloseRounded } from "@mui/icons-material";
import AuctionService, { type AuctionInfo, type AuctionState } from "../../services/AuctionService";
import type { Sponsor } from "../../utils/sponsors";
import ConfirmDialog from "../ConfirmDialog";
import { AmountField, Choice, PictureField, Toggle } from "./fields";
import { suggestSteps } from "./demo";
import { Note, Panel, useDo } from "./kit";
import { UNITS } from "./NewAuctionPage";

const localTime = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
type Step = { from: number | null; step: number | null };
type Category = { id: string; name: string; basePrice: number | null; maxPerTeam: number };

/** Everything that can be changed about the auction, saved with one button. */
const SettingsDesk: React.FC<{ state: AuctionState; code: string; authKey: string; show: (s: AuctionState) => void; doing: ReturnType<typeof useDo> }> = ({ state, code, authKey, show, doing }) => {
  const navigate = useNavigate();
  const { run, busy, say } = doing;
  const a = state.auction;
  const [d, setD] = React.useState<AuctionInfo>(a);
  const [startsAt, setStartsAt] = React.useState(localTime(a.startsAt));
  const [purse, setPurse] = React.useState<number | null>(a.purse);
  const [base, setBase] = React.useState<number | null>(a.basePrice);
  const [steps, setSteps] = React.useState<Step[]>(a.steps);
  const [categories, setCategories] = React.useState<Category[]>(a.categories);
  const [sponsors, setSponsors] = React.useState<Sponsor[]>(a.sponsors);
  const [asking, setAsking] = React.useState<"" | "delete" | "copy">("");
  const set = <K extends keyof AuctionInfo>(key: K, value: AuctionInfo[K]) => setD((x) => ({ ...x, [key]: value }));
  const text = (key: "name" | "organizerName" | "city" | "fee" | "upiId") => ({ value: d[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value) });

  const save = async () => {
    if (!purse || !base || steps.some((s) => s.from === null || !s.step) || categories.some((c) => !c.basePrice)) return say("Some amounts are missing.", true);
    const next = await run(
      () => AuctionService.update(code, authKey, {
        name: d.name, organizerName: d.organizerName, city: d.city, startsAt: startsAt ? new Date(startsAt).toISOString() : "", ...(state.me.signedIn ? { logoUrl: d.logoUrl } : {}), unit: d.unit, visibility: d.visibility,
        purse, basePrice: base, steps, minSquad: d.minSquad, maxSquad: d.maxSquad, keepReserve: d.keepReserve, categories, order: d.order, clock: d.clock, autoSell: d.autoSell, phoneBids: d.phoneBids,
        rtmCards: d.rtmCards, registration: d.registration, questions: d.questions, fee: d.fee, upiId: d.upiId, sponsors: sponsors.map((s) => ({ ...s })),
      }),
      "Settings saved",
    );
    if (next) {
      show(next);
      setD(next.auction);
      setSteps(next.auction.steps);
      setCategories(next.auction.categories);
      setSponsors(next.auction.sponsors);
    }
    return undefined;
  };
  const two = { display: "grid", gap: 1.75, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } } as const;

  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "minmax(0,1fr)" }}>
      <Panel title="The auction">
        <Box sx={two}>
          <TextField label="Name" {...text("name")} inputProps={{ maxLength: 80 }} />
          <TextField label="Organizer" {...text("organizerName")} inputProps={{ maxLength: 60 }} />
          <TextField label="City or place" {...text("city")} inputProps={{ maxLength: 80 }} />
          <TextField label="Date and time" type="datetime-local" InputLabelProps={{ shrink: true }} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          {state.me.signedIn && <PictureField label="Add a logo" url={d.logoUrl} onChange={(url) => set("logoUrl", url)} onProblem={(t) => say(t, true)} />}
          <Choice label="Who can find it" options={[["public", "Everyone"], ["unlisted", "Only with the link"]]} value={d.visibility} onPick={(v) => set("visibility", v)} />
        </Box>
      </Panel>

      <Panel title="How bidding works">
        <Box sx={{ display: "grid", gap: 2.25 }}>
          <Toggle label="Teams bid from their phones" hint="You can always enter a bid for a team too." checked={d.phoneBids} onChange={(v) => set("phoneBids", v)} />
          <Choice label="Clock for each bid" options={[[0, "No clock"], [10, "10 s"], [15, "15 s"], [20, "20 s"], [30, "30 s"], [60, "60 s"]]} value={d.clock} onPick={(v) => set("clock", v)} />
          {d.clock > 0 && <Toggle label="Sell when the clock runs out" hint="Off: bidding stops, and you still press Sold yourself." checked={d.autoSell} onChange={(v) => set("autoSell", v)} />}
          <Choice label="Who is called next" options={[["random", "A surprise"], ["category", "One category after the other"], ["list", "In the order of the list"]]} value={d.order} onPick={(v) => set("order", v)} />
          <Box>
            <Choice label="Right to match cards for each team" options={[[0, "None"], [1, "1"], [2, "2"], [3, "3"]]} value={d.rtmCards} onPick={(v) => set("rtmCards", v)} />
            <Note sx={{ mt: 0.75 }}>When a player is sold, last season's team can take the player back for the same price.</Note>
          </Box>
        </Box>
      </Panel>

      <Panel title="Money and squads">
        <Box sx={{ display: "grid", gap: 1.75 }}>
          <Choice label="Teams pay with" options={UNITS} value={d.unit as "pts"} onPick={(v) => set("unit", v)} />
          <Box sx={two}>
            <AmountField label="Purse of each team" value={purse} onChange={setPurse} />
            <AmountField label="Base price" value={base} onChange={setBase} />
            <TextField label="Fewest players in a squad" type="number" value={d.minSquad} onChange={(e) => set("minSquad", Number(e.target.value))} />
            <TextField label="Most players in a squad" type="number" value={d.maxSquad} onChange={(e) => set("maxSquad", Number(e.target.value))} />
          </Box>
          <Toggle label="Keep enough to fill the squad" hint="A team can't bid so high that it can no longer buy its last players at the base price." checked={d.keepReserve} onChange={(v) => set("keepReserve", v)} />
          <Box>
            <Typography sx={{ fontWeight: 750, mb: 1 }}>Bid steps</Typography>
            <Box sx={{ display: "grid", gap: 1 }}>
              {steps.map((s, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <Box key={i} sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                  <AmountField size="small" label="From a bid of" optional disabled={i === 0} value={i === 0 ? null : s.from} InputLabelProps={{ shrink: true }} placeholder={i === 0 ? "The start" : ""} onChange={(from) => setSteps((all) => all.map((x, n) => (n === i ? { ...x, from } : x)))} />
                  <AmountField size="small" label="Go up by" value={s.step} onChange={(step) => setSteps((all) => all.map((x, n) => (n === i ? { ...x, step } : x)))} />
                  <IconButton aria-label="Remove this step" disabled={i === 0} onClick={() => setSteps((all) => all.filter((_, n) => n !== i))}><CloseRounded /></IconButton>
                </Box>
              ))}
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                <Button variant="outlined" disabled={steps.length >= 8} onClick={() => setSteps((all) => [...all, { from: null, step: null }])}>Add a step</Button>
                {base ? <Button onClick={() => setSteps(suggestSteps(base))}>Suggest steps for this base price</Button> : null}
              </Box>
            </Box>
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 750 }}>Categories</Typography>
            <Note sx={{ mb: 1 }}>For example Star, Local or Under 19, each with its own base price and a limit for each team.</Note>
            <Box sx={{ display: "grid", gap: 1 }}>
              {categories.map((c, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <Box key={c.id || i} sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr 44px", sm: "2fr 1.5fr 1.5fr 44px" }, alignItems: "start", pb: { xs: 1, sm: 0 } }}>
                  <TextField size="small" label="Name" value={c.name} inputProps={{ maxLength: 30 }} onChange={(e) => setCategories((all) => all.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} sx={{ gridColumn: { xs: "1 / 3", sm: "auto" } }} />
                  <AmountField size="small" label="Base price" value={c.basePrice} onChange={(basePrice) => setCategories((all) => all.map((x, n) => (n === i ? { ...x, basePrice } : x)))} sx={{ gridRow: { xs: 2, sm: "auto" } }} />
                  <TextField size="small" select label="For each team" value={c.maxPerTeam} onChange={(e) => setCategories((all) => all.map((x, n) => (n === i ? { ...x, maxPerTeam: Number(e.target.value) } : x)))} sx={{ gridRow: { xs: 2, sm: "auto" } }}>
                    <MenuItem value={0}>No limit</MenuItem>
                    {Array.from({ length: 15 }, (_, n) => <MenuItem key={n + 1} value={n + 1}>At most {n + 1}</MenuItem>)}
                  </TextField>
                  <IconButton aria-label={`Remove ${c.name || "category"}`} onClick={() => setCategories((all) => all.filter((_, n) => n !== i))} sx={{ gridRow: { xs: 1, sm: "auto" }, gridColumn: { xs: 3, sm: "auto" } }}><CloseRounded /></IconButton>
                </Box>
              ))}
              <Button variant="outlined" sx={{ justifySelf: "start" }} disabled={categories.length >= 12} onClick={() => setCategories((all) => [...all, { id: "", name: "", basePrice: base, maxPerTeam: 0 }])}>Add a category</Button>
            </Box>
          </Box>
        </Box>
      </Panel>

      <Panel title="Player registration">
        <Box sx={{ display: "grid", gap: 1.75 }}>
          <Toggle label="Players can put their name in" hint="With a link you send around. You accept or refuse each one, and only you see their phone numbers." checked={d.registration} onChange={(v) => set("registration", v)} />
          {d.registration && (
            <>
              <Box sx={two}>
                <TextField label="Entry fee, if there is one" placeholder="₹200" {...text("fee")} inputProps={{ maxLength: 20 }} />
                <TextField label="UPI ID to pay to" placeholder="name@bank" {...text("upiId")} inputProps={{ maxLength: 80, autoCapitalize: "none" }} helperText="Players pay you directly. We never handle the money." />
              </Box>
              <TextField multiline minRows={2} label="Extra questions, one on each line" placeholder={"T-shirt size?\nWhich village?"} value={d.questions.join("\n")} onChange={(e) => set("questions", e.target.value.split("\n").slice(0, 5))} />
            </>
          )}
        </Box>
      </Panel>

      {state.me.signedIn && (
        <Panel title="Sponsors">
          <Note sx={{ mb: 1.25 }}>Shown on the big screen, on your live video and on the sold cards.</Note>
          <Box sx={{ display: "grid", gap: 1 }}>
            {sponsors.map((s, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <Box key={s.id || i} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                <PictureField label="Logo" url={s.logoUrl} onChange={(logoUrl) => setSponsors((all) => all.map((x, n) => (n === i ? { ...x, logoUrl } : x)))} onProblem={(t) => say(t, true)} />
                <TextField size="small" label="Name" value={s.name} inputProps={{ maxLength: 60 }} onChange={(e) => setSponsors((all) => all.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} />
                <IconButton aria-label={`Remove ${s.name || "sponsor"}`} onClick={() => setSponsors((all) => all.filter((_, n) => n !== i))}><CloseRounded /></IconButton>
              </Box>
            ))}
            <Button variant="outlined" sx={{ justifySelf: "start" }} disabled={sponsors.length >= 12} onClick={() => setSponsors((all) => [...all, { id: "", name: "", logoUrl: "", link: "", dark: false }])}>Add a sponsor</Button>
          </Box>
        </Panel>
      )}

      <Box sx={{ position: "sticky", bottom: "calc(var(--app-bottom-inset, 0px) + 10px)", zIndex: 3, display: "flex" }}>
        <Button variant="contained" color="secondary" disabled={busy} onClick={save} sx={{ flex: 1, minHeight: { xs: 46, sm: 54 }, fontSize: { xs: 15, sm: 17 }, boxShadow: "0 6px 20px rgba(10,31,26,.3)" }}>Save settings</Button>
      </Box>

      {state.me.owner && (
        <Panel title="Next season, and the end">
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button variant="outlined" disabled={busy} onClick={() => setAsking("copy")}>Start next season from this one</Button>
            <Button color="error" disabled={busy} onClick={() => setAsking("delete")}>Delete this auction</Button>
          </Box>
          <Note sx={{ mt: 1 }}>Next season gets the same teams, players and settings. Everyone goes back on the list, and teams can use right to match for their old players.</Note>
        </Panel>
      )}
      <ConfirmDialog open={asking === "copy"} title="Start next season?" content="A new auction is made. This one stays as it is." confirmText="Start" onClose={() => setAsking("")} onConfirm={async () => { const made = await run(() => AuctionService.copy(code, a.name)); setAsking(""); if (made) navigate(`/auction/${made.code}/desk`); }} />
      <ConfirmDialog open={asking === "delete"} title={`Delete ${a.name}?`} content="Teams, players, bids and results are deleted for everyone. This can't be undone." confirmText="Delete" onClose={() => setAsking("")} onConfirm={async () => { const gone = await run(() => AuctionService.remove(code)); setAsking(""); if (gone) navigate("/auction", { replace: true }); }} />
    </Box>
  );
};

export default SettingsDesk;
