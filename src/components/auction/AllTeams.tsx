import React from "react";
import { Box, Button, Typography } from "@mui/material";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "../../services/AuctionService";
import { letters } from "../../utils/auctionLook";
import { amountText, shortAmount } from "../../utils/auctionMoney";
import { A, Empty, figures, Note, Paddle, Panel, poster } from "./kit";
import { PurseBar, squadOf, TeamsList } from "./Squads";
import IconPlayerBadge from "../player/IconPlayerBadge";

const u = (n: number) => `calc(var(--u) * ${n})`;

/** "Rohan Pillai 4,500, Arjun Rawat 1,500 kept" -- a name and its price never part. */
const Bought: React.FC<{ squad: AuctionPlayer[]; unit: string }> = ({ squad, unit }) => (
  <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.35, fontSize: 15, lineHeight: 1.35 }}>
    {squad.map((p) => (
      <Box component="li" key={p.id} sx={{ overflowWrap: "anywhere" }}>
        {p.name}{p.isIcon && <IconPlayerBadge />} <Box component="b" sx={{ ...figures, fontSize: 14.5, color: A.sold, whiteSpace: "nowrap" }}>{p.retained ? (p.price ? `${shortAmount(p.price, unit)} kept` : "kept") : shortAmount(p.price, unit)}</Box>
      </Box>
    ))}
  </Box>
);

/** Every team at once: purse, spent, left and who they bought. For everyone in the auction. */
const Summary: React.FC<{ state: AuctionState }> = ({ state }) => {
  const { unit, maxSquad } = state.auction;
  const mine = state.me.teamId;
  const cell = { p: 1.25, borderTop: `1px solid ${A.line}`, verticalAlign: "top", textAlign: "left" } as const;
  const number = { ...cell, ...figures, fontSize: 15.5, textAlign: "right", whiteSpace: "nowrap" } as const;
  const own = (t: AuctionTeam) => (t.id === mine ? { background: "#fdf6e0" } : {});
  return (
    <Panel title="All teams">
      {/* Phones: one under the other. */}
      <Box component="ul" sx={{ display: { xs: "block", md: "none" }, listStyle: "none", m: 0, p: 0 }}>
        {state.teams.map((t) => {
          const squad = squadOf(state, t.id);
          return (
            <Box component="li" key={t.id} sx={{ py: 1.5, borderTop: `1px solid ${A.line}`, "&:first-of-type": { borderTop: 0, pt: 0.5 }, ...(t.id === mine ? { ...own(t), mx: -1, px: 1, borderRadius: "10px" } : {}) }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                <Paddle team={t} size={30} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography component="h3" sx={{ fontWeight: 800, fontSize: 16.5, lineHeight: 1.2, overflowWrap: "anywhere" }}>{t.name}</Typography>
                  <Note sx={{ fontSize: 14 }}>{t.id === mine ? "Your team, " : ""}{t.count} of {maxSquad} players</Note>
                </Box>
                <Box sx={{ flex: "none", textAlign: "right" }}>
                  <Box sx={{ ...figures, fontSize: 18 }}>{amountText(t.left, unit)}</Box>
                  <Note sx={{ fontSize: 14 }}>left</Note>
                </Box>
              </Box>
              <Box sx={{ mt: 0.75 }}><PurseBar team={t} /></Box>
              <Note sx={{ mt: 0.5, mb: squad.length ? 0.75 : 0 }}>Spent {amountText(t.spent, unit)} of {amountText(t.purse, unit)}</Note>
              <Bought squad={squad} unit={unit} />
            </Box>
          );
        })}
      </Box>
      <Box component="table" sx={{ display: { xs: "none", md: "table" }, width: "100%", borderCollapse: "collapse", fontFamily: "inherit" }}>
        <thead>
          <tr>{["Team", "Purse", "Spent", "Left", "Players", "Bought"].map((h, i) => <Box component="th" scope="col" key={h} sx={{ px: 1.25, pb: 1, fontSize: 14, fontWeight: 700, color: A.text, textAlign: i && i < 5 ? "right" : "left", whiteSpace: "nowrap" }}>{h}</Box>)}</tr>
        </thead>
        <tbody>
          {state.teams.map((t) => (
            <Box component="tr" key={t.id} sx={own(t)}>
              <Box component="th" scope="row" sx={{ ...cell, width: "22%" }}><Box sx={{ display: "flex", gap: 1.25 }}><Paddle team={t} size={26} /><Box sx={{ minWidth: 0, fontWeight: 800, fontSize: 16, lineHeight: 1.25, overflowWrap: "anywhere" }}>{t.name}{t.id === mine && <Note sx={{ fontSize: 14 }}>Your team</Note>}</Box></Box></Box>
              <Box component="td" sx={{ ...number, fontWeight: 600 }}>{amountText(t.purse, unit)}</Box>
              <Box component="td" sx={{ ...number, fontWeight: 600 }}>{amountText(t.spent, unit)}</Box>
              <Box component="td" sx={{ ...number, color: A.sold }}>{amountText(t.left, unit)}</Box>
              <Box component="td" sx={{ ...number, fontWeight: 600 }}>{t.count} of {maxSquad}</Box>
              <Box component="td" sx={{ ...cell, width: "46%" }}>{t.count ? <Bought squad={squadOf(state, t.id)} unit={unit} /> : <Note>Nobody yet</Note>}</Box>
            </Box>
          ))}
        </tbody>
      </Box>
    </Panel>
  );
};

/** The Teams tab: all teams at a glance, or each one with its details. */
export const TeamsView: React.FC<React.ComponentProps<typeof TeamsList> & { first?: "all" | "each" }> = ({ first = "all", ...rest }) => {
  const [view, setView] = React.useState(first);
  if (!rest.state.teams.length) return <Empty title="No teams yet" text="The teams appear here as soon as the organizer adds them." />;
  return (
    <>
      <Box role="group" aria-label="Show" sx={{ mb: 1.25, display: "flex", gap: 0.5 }}>
        {([["all", "All at once"], ["each", "Team by team"]] as const).map(([v, label]) => (
          <Button key={v} size="small" aria-pressed={v === view} onClick={() => setView(v)} sx={{ minHeight: { xs: 36, sm: 42 }, px: 2, color: v === view ? "#fff" : A.ink, background: v === view ? A.board : "transparent", "&:hover": { background: v === view ? A.boardLight : "#e3ece8" } }}>{label}</Button>
        ))}
      </Box>
      {view === "all" ? <Summary state={rest.state} /> : <TeamsList {...rest} />}
    </>
  );
};

const TURN_MS = 12_000;

/** How many teams fit with letters that can be read from the last row. */
const teamsAtOnce = (state: AuctionState): number => {
  const biggest = Math.max(...state.teams.map((t) => t.count), 0);
  return biggest > 4 ? 4 : 8;
};

/** While the teams take turns: what everyone has left, all the time. */
const LeftStrip: React.FC<{ state: AuctionState }> = ({ state }) => {
  const many = state.teams.length;
  const columns = many > 6 ? Math.ceil(many / 2) : many;
  const short = many > 12;
  const size = Math.min(1.3, 13 / columns);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: u(1.2), rowGap: u(0.5) }}>
      {state.teams.map((t) => (
        <Box key={t.id} sx={{ minWidth: 0, display: "flex", alignItems: "center", gap: u(0.6), fontSize: u(size), lineHeight: 1.1, borderLeft: `${u(0.45)} solid ${t.color}`, pl: u(0.6) }}>
          <Box sx={{ flex: 1, minWidth: 0, fontWeight: 650, overflowWrap: "anywhere" }}>{short ? letters(t.name) : t.name}</Box>
          <Box sx={{ flex: "none", fontWeight: 850, fontVariantNumeric: "tabular-nums", color: A.gold }}>{shortAmount(t.left, state.auction.unit)}</Box>
        </Box>
      ))}
    </Box>
  );
};

/** The same for the hall. Letters as big as fit; many teams take turns. */
export const TeamsBoard: React.FC<{ state: AuctionState }> = ({ state }) => {
  const { unit, maxSquad } = state.auction;
  const each = teamsAtOnce(state);
  const pages = Math.max(Math.ceil(state.teams.length / each), 1);
  const [turn, setTurn] = React.useState(0);
  React.useEffect(() => {
    if (pages < 2) return undefined;
    const timer = window.setInterval(() => setTurn((n) => n + 1), TURN_MS);
    return () => window.clearInterval(timer);
  }, [pages]);
  const page = turn % pages;
  const teams = state.teams.slice(page * each, page * each + each);
  const n = teams.length;
  const columns = n <= 4 ? Math.max(n, 1) : n <= 6 ? 3 : 4;
  const oneRow = n <= 4;
  const board = React.useRef<HTMLDivElement | null>(null);
  const content = teams.map((t) => `${t.id}${t.left}${squadOf(state, t.id).map((p) => p.id + p.price).join()}`).join();
  React.useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const lists = Array.from(el.querySelectorAll<HTMLElement>("[data-squad]"));
    const names = Array.from(el.querySelectorAll<HTMLElement>("[data-name]"));
    el.removeAttribute("data-tight");
    for (let size = 2.4; size >= 0.6; size -= 0.05) {
      el.style.setProperty("--f", size.toFixed(2));
      // Everything fits, and no name has to be cut in the middle of a word.
      if ([...lists, ...names].every((x) => x.scrollHeight <= x.clientHeight + 2 && x.scrollWidth <= x.clientWidth + 1)) return;
    }
    el.setAttribute("data-tight", "on");
  }, [content, columns]);
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: u(1) }}>
      <Box sx={{ display: "flex", alignItems: "baseline", gap: u(2) }}>
        <Box sx={{ ...poster, fontSize: u(2.6), color: A.gold }}>All teams</Box>
        <Box sx={{ fontSize: u(1.4) }}>{state.players.filter((p) => p.status === "sold").length} of {state.players.length} players sold{pages > 1 ? `. Teams ${page * each + 1} to ${page * each + n} of ${state.teams.length}` : ""}</Box>
      </Box>
      <Box ref={board} sx={{ flex: 1, minHeight: 0, display: "grid", gap: u(1), gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)", "&[data-tight] [data-name]": { overflowWrap: "anywhere" } }}>
        {teams.map((t) => (
          <Box key={t.id} sx={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", borderRadius: u(1), overflow: "hidden", background: "#fff", color: A.ink, borderTop: `${u(0.5)} solid ${t.color}` }}>
            <Box sx={{ display: "flex", alignItems: "center", flexWrap: columns > 3 ? "wrap" : "nowrap", columnGap: u(0.9), rowGap: u(0.4), p: `${u(0.6)} ${u(1)}`, background: "#eff5f2" }}>
              <Paddle team={t} size={u(2.3)} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ fontWeight: 850, fontSize: u(t.name.length > 18 ? 1.25 : 1.6), lineHeight: 1.1, overflowWrap: "anywhere" }}>{t.name}</Box>
                <Box sx={{ mt: u(0.2), fontSize: u(1.1), lineHeight: 1.2 }}>{t.count} of {maxSquad} players{columns > 3 ? "" : `, spent ${amountText(t.spent, unit)}`}</Box>
              </Box>
              <Box sx={columns > 3 ? { width: "100%", display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: u(0.7) } : { flex: "none", textAlign: "right" }}>
                <Box sx={{ ...poster, fontVariantNumeric: "tabular-nums", fontSize: u(2.1), color: A.sold }}>{amountText(t.left, unit)}</Box>
                <Box sx={{ fontSize: u(1.05), lineHeight: 1.2 }}>left of {amountText(t.purse, unit)}</Box>
              </Box>
            </Box>
            <Box data-squad sx={{ flex: 1, minHeight: 0, overflow: "hidden", px: u(1), py: u(0.6) }}>
              <Box sx={{ columnCount: t.count > (oneRow ? 20 : 5) ? 2 : 1, columnGap: u(1.4), fontSize: "calc(var(--u) * var(--f, 1.2))", lineHeight: 1.28 }}>
                {squadOf(state, t.id).map((p) => (
                  <Box key={p.id} sx={{ display: "flex", gap: "0.6em", breakInside: "avoid", py: "0.12em" }}>
                    <Box data-name sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>{p.name}{p.isIcon && <IconPlayerBadge />}</Box>
                    <Box sx={{ flex: "none", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{p.retained && !p.price ? "kept" : shortAmount(p.price, unit)}</Box>
                  </Box>
                ))}
                {!t.count && <Box sx={{ color: A.text }}>Nobody yet</Box>}
              </Box>
            </Box>
          </Box>
        ))}
      </Box>
      {pages > 1 && <LeftStrip state={state} />}
    </Box>
  );
};

/** For the organizer: all teams on the big screen, and back. */
export const BoardSwitch: React.FC<{ state: AuctionState; act: (action: string, more?: Record<string, unknown>, done?: string) => unknown; busy: boolean }> = ({ state, act, busy }) =>
  state.summary === undefined ? null : (
    <Button variant={state.summary ? "contained" : "outlined"} aria-pressed={state.summary} disabled={busy} data-ga-click="auction_all_teams_screen" onClick={() => act("summary", { show: !state.summary }, state.summary ? "The big screen shows the auction" : "The big screen shows all teams")}>
      {state.summary ? "Take all teams off the big screen" : "Show all teams on the big screen"}
    </Button>
  );
