import React from "react";
import { Box, Button, ButtonBase } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { UpcomingMatch, UpcomingSide } from "../../utils/tournamentFixtures";
import TeamBadge from "./TeamBadge";

interface Props {
  matches: UpcomingMatch[];
  /** The match on the card being tried. */
  chosen: string;
  onPick: (match: UpcomingMatch) => void;
}

const FIRST = 5;
/** A team, or "1st" / "Winner SF1" until it is known. */
export const sideName = (side: UpcomingSide): string => ("name" in side ? side.name : side.seed);

/** The tournament's matches still to be played; a tap puts one on the "Up next" card. */
const UpNextPicker: React.FC<Props> = ({ matches, chosen, onPick }) => {
  const { t } = useTranslation();
  const [all, setAll] = React.useState(false);
  const shown = all ? matches : matches.filter((m, i) => i < FIRST || m.key === chosen);
  const side = (s: UpcomingSide) => (
    <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
      {"name" in s && <TeamBadge team={{ id: s.name, name: s.name, logoUrl: s.logoUrl }} size={24} />}
      <Box component="span" sx={{ minWidth: 0, fontSize: 14, lineHeight: 1.25, fontWeight: 750, color: "#0c3558", overflowWrap: "anywhere" }}>{sideName(s)}</Box>
    </Box>
  );
  return (
    <Box role="group" aria-label={t("Upcoming matches")} sx={{ display: "grid", gap: 0.75 }}>
      {shown.map((m) => {
        const on = m.key === chosen;
        return (
          <ButtonBase
            key={m.key}
            aria-pressed={on}
            aria-label={`${m.label}: ${sideName(m.team1)} v ${sideName(m.team2)}`}
            data-ga-click="stream_card_next_pick"
            onClick={() => onPick(m)}
            sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-start", alignItems: "center", columnGap: 1.25, rowGap: 0.5, minHeight: 48, px: 1.25, py: 0.75, textAlign: "left", fontFamily: "inherit", borderRadius: 2.5, border: "1px solid", borderColor: on ? "#b8862b" : "rgba(12,53,88,0.12)", background: on ? "#fdf6e0" : "#fff", "&:hover": { background: "#fbf6e6", borderColor: "#D9B45A" }, "&.Mui-focusVisible": { outline: "2px solid #185a9d", outlineOffset: 2 } }}
          >
            <Box component="span" sx={{ width: { xs: "100%", sm: 120 }, fontSize: 12.5, fontWeight: 700, color: "#526274", overflowWrap: "anywhere" }}>{m.label}</Box>
            {side(m.team1)}
            <Box component="span" sx={{ fontSize: 12.5, fontWeight: 700, color: "#6b7785" }}>{t("vs")}</Box>
            {side(m.team2)}
          </ButtonBase>
        );
      })}
      {matches.length > FIRST && (
        <Button size="small" onClick={() => setAll((v) => !v)} sx={{ justifySelf: "start", borderRadius: 99, fontWeight: 800 }}>
          {all ? t("Show fewer") : t("Show all {{n}} matches", { n: matches.length })}
        </Button>
      )}
    </Box>
  );
};

export default UpNextPicker;
