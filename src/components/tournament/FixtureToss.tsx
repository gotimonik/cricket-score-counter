import React from "react";
import { Box, Button, Chip, Typography } from "@mui/material";
import { MonetizationOnRounded, ReplayRounded } from "@mui/icons-material";
import TossDialog from "../../modals/TossDialog";
import type { TournamentTeam } from "../../types/tournament";
import { ghostButtonSx, goldButtonSx } from "../ui/Pavilion";
import { INK, SOFT, softCardSx } from "./softCard";
import TeamName from "./TeamName";

type Team = Pick<TournamentTeam, "id" | "name">;
export type FixtureTossResult = { winnerId: string; decision: "bat" | "bowl" };

/** Who bats first after this toss. */
export const battingFirstOf = <T extends Team>(team1: T, team2: T, toss: FixtureTossResult): T => {
  const [winner, loser] = toss.winnerId === team1.id ? [team1, team2] : [team2, team1];
  return toss.decision === "bat" ? winner : loser;
};

const Pick2: React.FC<{ label: string; options: Array<{ id: string; name: string }>; value?: string; onPick: (id: string) => void }> = ({ label, options, value, onPick }) => (
  <Box role="group" aria-label={label} sx={{ mt: 1.5 }}>
    <Typography sx={{ mb: 0.75, fontSize: 14, fontWeight: 700, color: INK }}>{label}</Typography>
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Chip
            key={o.id}
            label={<TeamName id={o.id} name={o.name} />}
            aria-pressed={on}
            onClick={() => onPick(o.id)}
            sx={{ height: "auto", minHeight: 40, px: 0.5, borderRadius: 99, fontSize: 14.5, fontWeight: 700, color: on ? "#fff" : INK, background: on ? INK : "#eff5f2", "&:hover, &.Mui-focusVisible": { background: on ? INK : "#dfebe5" }, "& .MuiChip-label": { py: 0.75, whiteSpace: "normal", overflowWrap: "anywhere" } }}
          />
        );
      })}
    </Box>
  </Box>
);

/**
 * The toss of a tournament match: the same full-screen one as in a friendly
 * match, or the result of a toss that was done on the ground.
 */
const FixtureToss: React.FC<{ team1: Team; team2: Team; value: FixtureTossResult | null; onChange: (toss: FixtureTossResult | null) => void }> = ({ team1, team2, value, onChange }) => {
  const [open, setOpen] = React.useState(false);
  const [byHand, setByHand] = React.useState(false);
  const [winnerId, setWinnerId] = React.useState("");
  const winner = value?.winnerId === team2.id ? team2 : team1;

  return (
    <Box component="section" aria-label="Toss" sx={{ ...softCardSx, p: 2, textAlign: byHand ? "left" : "center" }}>
      {value ? (
        <>
          <Typography role="status" sx={{ fontSize: 14.5, lineHeight: 1.45, color: SOFT, overflowWrap: "anywhere" }}>
            {winner.name} won the toss and chose to {value.decision}.
          </Typography>
          <Typography sx={{ mt: 0.5, fontSize: 19, lineHeight: 1.3, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{battingFirstOf(team1, team2, value).name} bat first</Typography>
          <Button
            startIcon={<ReplayRounded />}
            onClick={() => {
              setWinnerId("");
              onChange(null);
            }}
            sx={{ ...ghostButtonSx, mt: 1.5 }}
          >
            {byHand ? "Change" : "Toss again"}
          </Button>
        </>
      ) : byHand ? (
        <>
          <Pick2 label="Who won the toss?" options={[team1, team2]} value={winnerId} onPick={setWinnerId} />
          {winnerId && <Pick2 label="What did they choose?" options={[{ id: "bat", name: "Bat first" }, { id: "bowl", name: "Bowl first" }]} onPick={(id) => onChange({ winnerId, decision: id === "bat" ? "bat" : "bowl" })} />}
          <Button onClick={() => setByHand(false)} sx={{ mt: 1.5, textTransform: "none", fontWeight: 700, color: SOFT }}>Toss here instead</Button>
        </>
      ) : (
        <>
          <Typography sx={{ mb: 1.5, fontSize: 14.5, color: SOFT }}>Coin, bat, stone or steps: pick it on the toss screen.</Typography>
          <Button data-ga-click="tournament_toss_open" variant="contained" startIcon={<MonetizationOnRounded />} onClick={() => setOpen(true)} sx={{ ...goldButtonSx, minHeight: 50, px: 4, fontSize: 16.5 }}>
            Start the toss
          </Button>
          <Box>
            <Button onClick={() => setByHand(true)} sx={{ mt: 1, textTransform: "none", fontWeight: 700, color: SOFT }}>Already tossed on the ground?</Button>
          </Box>
        </>
      )}
      <TossDialog
        open={open}
        team1={team1.name}
        team2={team2.name}
        onClose={() => setOpen(false)}
        onDone={(name, choice) => {
          setOpen(false);
          onChange({ winnerId: name === team1.name ? team1.id : team2.id, decision: choice === "bat" ? "bat" : "bowl" });
        }}
      />
    </Box>
  );
};

export default FixtureToss;
