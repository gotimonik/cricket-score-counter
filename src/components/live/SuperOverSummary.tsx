import React from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { getBallsPerOver, type ScoreState, type SuperOverPhase } from "../../types/cricket";
import { summarizeInning } from "../../utils/completedMatches";
import { superOverLabel } from "../../utils/superOverView";
import { BOARD } from "../../utils/brand";
import { statCardBackground } from "../../utils/cardSurface";
import { LIVE_BOARD, goldGlow } from "../../utils/brand";

type Events = ScoreState["recentEventsByTeams"];

const line = (team: string, events: Events, bpo: number) => {
  const s = summarizeInning(team, events ?? {});
  if (!s.balls && !s.runs && !s.wickets) return null;
  return { team, text: `${s.runs}/${s.wickets}`, overs: `${Math.floor(s.balls / bpo)}.${s.balls % bpo}` };
};

const Row: React.FC<{ label: string; tone: "match" | "so"; innings: Array<ReturnType<typeof line>>; result: string; pending?: boolean }> = ({
  label,
  tone,
  innings,
  result,
  pending,
}) => (
  <Box sx={{ py: 1, borderTop: "1px solid #edf1f4", "&:first-of-type": { borderTop: 0, pt: 0.25 } }}>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
      <Box
        component="span"
        sx={{
          fontSize: 11,
          fontWeight: 900,
          letterSpacing: 0.5,
          textTransform: "uppercase",
          px: 0.9,
          py: 0.2,
          borderRadius: 99,
          color: tone === "so" ? BOARD.green : "#526274",
          background: tone === "so" ? `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)` : "#eef2f0",
        }}
      >
        {label}
      </Box>
      <Typography sx={{ ml: "auto", fontWeight: 800, fontSize: 12.5, color: pending ? "#b07800" : "#0d8a52" }}>{result}</Typography>
    </Box>
    {innings.map((inn) =>
      inn ? (
        <Box key={inn.team} sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 14.5, color: "#1f2d3a", whiteSpace: "normal", overflowWrap: "break-word" }}>
            {inn.team}
          </Typography>
          <Typography sx={{ fontWeight: 900, fontSize: 15.5, color: LIVE_BOARD.green }}>{inn.text}</Typography>
          <Typography sx={{ fontWeight: 700, fontSize: 12.5, color: "#5b6976", minWidth: 44, textAlign: "right" }}>({inn.overs})</Typography>
        </Box>
      ) : null,
    )}
  </Box>
);

/** A tied match: the regulation innings, then each super over and who won it. */
const SuperOverSummary: React.FC<{ regulation: ScoreState; superOvers: SuperOverPhase[]; winningTeam?: string }> = ({
  regulation,
  superOvers,
  winningTeam,
}) => {
  const { t } = useTranslation();
  const bpo = getBallsPerOver(regulation.matchLengthMode);
  const [a = "", b = ""] = regulation.teams ?? [];
  return (
    <Box
      data-testid="super-over-summary"
      sx={{ p: { xs: 1.25, sm: 1.5 }, borderRadius: 3, background: statCardBackground, border: `1.5px solid ${goldGlow(55)}` }}
    >
      <Row
        label={t("Match")}
        tone="match"
        innings={[line(a, regulation.recentEventsByTeams, bpo), line(b, regulation.recentEventsByTeams, bpo)]}
        result={t("Tied")}
      />
      {superOvers.map((phase, i) => {
        const [x = "", y = ""] = phase.teams ?? [];
        const sbpo = getBallsPerOver(phase.matchLengthMode);
        const last = i === superOvers.length - 1;
        const winner = last ? winningTeam || (phase.winningTeam !== "Tied" ? phase.winningTeam : "") : phase.winningTeam;
        const result = winner === "Tied" ? t("Tied") : winner ? t("{{team}} won", { team: winner }) : "";
        return (
          <Row
            key={i}
            label={t(superOverLabel(i, superOvers.length))}
            tone="so"
            innings={[line(x, phase.recentEventsByTeams, sbpo), line(y, phase.recentEventsByTeams, sbpo)]}
            result={result || t("In progress")}
            pending={!result}
          />
        );
      })}
    </Box>
  );
};

export default SuperOverSummary;
