import React from "react";
import { Box, Button, ButtonBase, TextField, Typography } from "@mui/material";
import useSWR from "swr";
import AuctionService, { type AuctionState } from "../../services/AuctionService";
import { amountText } from "../../utils/auctionMoney";
import { AmountField } from "./fields";
import { A, figures, Note, Paddle, Panel, useDo } from "./kit";
import { playerOnStage } from "./Stage";

export const CHEERS = [["👏", "Clap"], ["🔥", "Fire"], ["😮", "Wow"], ["🏏", "Bat"], ["💸", "Big money"]] as const;

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Only for this visit then.
  }
};
const fanId = () => {
  const known = read("csc-auction-fan");
  if (known) return known;
  const made = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
  write("csc-auction-fan", made);
  return made;
};

/** Cheers that float up over the stage. */
export const CheerCloud: React.FC<{ onCheers: (f: (counts: number[]) => void) => () => void; size?: string | number }> = ({ onCheers, size = 30 }) => {
  const [flying, setFlying] = React.useState<Array<{ id: number; text: string; x: number }>>([]);
  const id = React.useRef(0);
  React.useEffect(() => onCheers((counts) => {
    const made = counts.flatMap((n, i) => Array.from({ length: Math.min(n, 5) }, () => ({ id: (id.current += 1), text: CHEERS[i]?.[0] ?? "", x: 4 + Math.random() * 88 })));
    setFlying((now) => [...now, ...made].slice(-40));
    window.setTimeout(() => setFlying((now) => now.filter((f) => !made.some((m) => m.id === f.id))), 2600);
  }), [onCheers]);
  return (
    <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 2, "@keyframes auctionCheer": { from: { transform: "translateY(20%)", opacity: 0 }, "15%": { opacity: 1 }, to: { transform: "translateY(-900%)", opacity: 0 } }, "@media (prefers-reduced-motion: reduce)": { display: "none" } }}>
      {flying.map((f) => <Box key={f.id} sx={{ position: "absolute", bottom: 0, left: `${f.x}%`, fontSize: size, lineHeight: 1.2, animation: "auctionCheer 2.6s ease-out forwards" }}>{f.text}</Box>)}
    </Box>
  );
};

export const CheerBar: React.FC<{ cheer: (n: number) => void }> = ({ cheer }) => (
  <Box role="group" aria-label="Cheer" sx={{ display: "flex", justifyContent: "space-between", gap: 0.75 }}>
    {CHEERS.map(([emoji, label], i) => (
      <ButtonBase key={label} aria-label={label} onClick={() => cheer(i)} sx={{ flex: 1, minHeight: 50, borderRadius: "12px", fontSize: 25, background: "#fff", border: `1px solid ${A.line}`, transition: "transform 120ms", "&:active": { transform: "scale(1.2)" }, "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}>{emoji}</ButtonBase>
    ))}
  </Box>
);

/** Guess what the player goes for: only points and glory, never money. */
export const GuessGame: React.FC<{ state: AuctionState }> = ({ state }) => {
  const { run, busy, toast } = useDo();
  const player = playerOnStage(state);
  const { live, auction, fans } = state;
  const [name, setName] = React.useState(() => read("csc-auction-fan-name"));
  const [amount, setAmount] = React.useState<number | null>(null);
  const [mine, setMine] = React.useState<{ playerId: string; amount: number } | null>(null);
  const guess = mine && mine.playerId === player?.id ? mine.amount : null;
  React.useEffect(() => setAmount(null), [player?.id]);
  if (state.status !== "live" && !fans.length) return null;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!player || !amount) return;
    const r = await run(() => AuctionService.guess(state.code, { fan: fanId(), name, amount }));
    if (r) {
      write("csc-auction-fan-name", name);
      setMine({ playerId: player.id, amount: r.guess });
    }
  };
  const over = live?.phase === "sold" && guess !== null && live.price !== undefined;
  const off = over ? Math.abs(guess! - live!.price!) / Math.max(live!.price!, 1) : 1;
  return (
    <Panel title="Guess the price">
      {player && live && over ? (
        <Typography sx={{ fontWeight: 750, fontSize: 17 }}>{off === 0 ? "Spot on! 10 points." : off <= 0.1 ? "So close! 5 points." : off <= 0.25 ? "Not bad: 2 points." : "Not this time."} <Box component="span" sx={{ fontWeight: 500 }}>You said {amountText(guess!, auction.unit)}.</Box></Typography>
      ) : guess !== null && live?.phase === "bidding" ? (
        <Typography sx={{ fontSize: 16 }}>You said <b>{amountText(guess, auction.unit)}</b> for {player?.name}. Fingers crossed!</Typography>
      ) : state.guessing && player ? (
        <Box component="form" onSubmit={send} sx={{ display: "grid", gap: 1.25 }}>
          <Note>What will {player.name} go for? Guess before the third bid. Exact: 10 points, very close: 5, close: 2.</Note>
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "1fr 1fr" }}>
            <TextField size="small" label="Your name" value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 24 }} />
            <AmountField size="small" label="Your guess" value={amount} onChange={setAmount} />
          </Box>
          <Button type="submit" variant="contained" disabled={busy || !amount || name.trim().length < 2}>Send my guess</Button>
        </Box>
      ) : <Note>{state.status === "live" ? "Guessing opens when the next player is called." : "Thanks for playing along."}</Note>}
      {fans.length > 0 && (
        <Box component="ol" sx={{ m: 0, mt: 1.75, p: 0, listStyle: "none" }}>
          {fans.slice(0, 5).map((f, i) => (
            <Box component="li" key={`${f.name}-${i}`} sx={{ display: "flex", gap: 1.25, py: 0.75, borderTop: `1px solid ${A.line}`, fontSize: 15.5 }}>
              <Box sx={{ ...figures, width: 20 }}>{i + 1}</Box><Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{f.name}</Box><Box sx={figures}>{f.points}</Box>
            </Box>
          ))}
        </Box>
      )}
      {toast}
    </Panel>
  );
};

/** After the hammer: who built the best squad? One vote each. */
export const BestSquad: React.FC<{ state: AuctionState }> = ({ state }) => {
  const { run, busy, toast } = useDo();
  const [fan] = React.useState(fanId);
  const { data: loaded, error, mutate } = useSWR(["auction-votes", state.code], () => AuctionService.votes(state.code, fan), { refreshInterval: 20000, shouldRetryOnError: false });
  const teams = state.teams.filter((t) => t.count > 0);
  if (teams.length < 2 || (error && !loaded)) return null;
  // Its place is kept while the votes are loading, so nothing below it jumps.
  const data = loaded ?? { votes: {}, total: 0, mine: "" };
  const vote = async (id: string) => {
    const r = await run(() => AuctionService.vote(state.code, fan, id));
    if (r) void mutate(r, { revalidate: false });
  };
  const shown = data.mine ? [...teams].sort((a, b) => (data.votes[b.id] ?? 0) - (data.votes[a.id] ?? 0)) : teams;
  return (
    <Panel title="Who built the best squad?">
      <Note sx={{ mb: 1.25 }}>{data.mine ? `${data.total} ${data.total === 1 ? "vote" : "votes"} so far. Tap another team to change yours.` : "Tap a team to vote. You see the result right after."}</Note>
      <Box sx={{ display: "grid", gap: 1 }}>
        {shown.map((t) => {
          const share = data.total ? Math.round(((data.votes[t.id] ?? 0) / data.total) * 100) : 0;
          const mine = data.mine === t.id;
          return (
            <ButtonBase key={t.id} disabled={busy || !loaded} aria-pressed={mine} aria-label={data.mine ? `${t.name}, ${share}%${mine ? ", your vote" : ""}` : `Vote for ${t.name}`} onClick={() => !mine && vote(t.id)} sx={{ position: "relative", overflow: "hidden", justifyContent: "flex-start", gap: 1.25, minHeight: 56, px: 1.25, py: 0.75, borderRadius: "12px", border: `2px solid ${mine ? t.color : A.line}`, background: "#fff", fontFamily: "inherit", textAlign: "left", "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}>
              {data.mine && <Box aria-hidden sx={{ position: "absolute", inset: 0, width: `${share}%`, background: t.color, opacity: 0.16, transition: "width 500ms ease", "@media (prefers-reduced-motion: reduce)": { transition: "none" } }} />}
              <Paddle team={t} size={28} />
              <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 750, fontSize: 16, lineHeight: 1.25, overflowWrap: "anywhere", color: A.ink }}>{t.name}</Typography>
                {mine && <Note sx={{ fontSize: 13.5 }}>Your vote</Note>}
              </Box>
              {data.mine && <Box sx={{ ...figures, position: "relative", color: A.ink }}>{share}%</Box>}
            </ButtonBase>
          );
        })}
      </Box>
      {toast}
    </Panel>
  );
};
