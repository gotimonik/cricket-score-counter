import React from "react";
import { Avatar, Box, Button, Stack, Typography } from "@mui/material";
import { ArticleRounded, EmojiEventsRounded, ShareRounded } from "@mui/icons-material";
import type { PlayerAward } from "../../types/tournament";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";
import { INK, SOFT, softCardSx } from "./softCard";

export interface CompletedMatchTeam {
  name: string;
  logoUrl?: string;
  /** "118/3 (8.1)", or "" when the match has no score. */
  score: string;
  won: boolean;
}

interface Props {
  teams: CompletedMatchTeam[];
  resultText: string;
  /** Rain: "Par score 32 after 2 overs (DLS method)". */
  note?: string;
  date?: string;
  /** "Final", "Semi-final 1". */
  stage?: string;
  award?: PlayerAward | null;
  onShare?: () => void;
  onScorecard?: () => void;
  /** Organizer only. */
  onPickAward?: () => void;
}

/** "22 Dec 2026" */
export const shortDate = (value?: string): string => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
};

const linkSx = {
  minHeight: 36,
  px: 1.25,
  borderRadius: 99,
  textTransform: "none",
  fontWeight: 700,
  fontSize: 14,
  color: "#1b5443",
  "&:hover": { background: "#eef4f1" },
} as const;

/** One finished match: who made what, the result, and the best player. */
const CompletedMatchCard: React.FC<Props> = ({ teams, resultText, note, date, stage, award, onShare, onScorecard, onPickAward }) => {
  const decided = teams.some((team) => team.won);
  return (
    <Box
      component="article"
      aria-label={`${teams.map((team) => team.name).join(" vs ")}: ${resultText}`}
      sx={{
        ...softCardSx,
        display: "flex",
        flexDirection: "column",
        p: { xs: 2, sm: 2.5 },
      }}
    >
      {(shortDate(date) || stage) && (
        <Typography sx={{ mb: 1.5, fontSize: 13, fontWeight: 600, color: SOFT }}>
          {stage && <Box component="span" sx={{ fontWeight: 800, color: "#7a5300" }}>{stage}</Box>}
          {stage && shortDate(date) ? " · " : ""}
          {shortDate(date)}
        </Typography>
      )}

      <Stack spacing={1.25}>
        {teams.map((team, i) => {
          const [, runs = team.score, overs = ""] = team.score.match(/^(\S+)\s*(\(.*\))$/) ?? [];
          const quiet = decided && !team.won;
          return (
            <Stack key={`${i}-${team.name}`} direction="row" alignItems="center" spacing={1.25}>
              <Avatar
                src={team.logoUrl || undefined}
                alt=""
                sx={{ width: 34, height: 34, flex: "none", fontSize: 15, fontWeight: 800, background: team.logoUrl ? "#fff" : getTeamAvatarGradient(team.name) }}
              >
                {team.name.slice(0, 1).toUpperCase()}
              </Avatar>
              <Typography sx={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 1.3, fontWeight: team.won ? 800 : 600, color: quiet ? SOFT : INK, overflowWrap: "anywhere" }}>
                {team.name}
              </Typography>
              {team.score && (
                <Typography component="div" sx={{ flex: "none", textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 19, lineHeight: 1.2, fontWeight: team.won ? 800 : 600, color: quiet ? SOFT : INK }}>
                  {runs}
                  {overs && <Box component="span" sx={{ ml: 0.75, fontSize: 13.5, fontWeight: 500, color: SOFT }}>{overs}</Box>}
                </Typography>
              )}
            </Stack>
          );
        })}
      </Stack>

      <Typography sx={{ mt: 1.75, fontSize: 15, lineHeight: 1.4, fontWeight: 700, color: decided ? "#0b6f55" : INK, overflowWrap: "anywhere" }}>
        {resultText}
      </Typography>
      {note && <Typography sx={{ mt: 0.25, fontSize: 13.5, lineHeight: 1.4, color: SOFT }}>{note}</Typography>}

      {(award || onPickAward) && (
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 1.75, p: 1.25, borderRadius: 3, background: "#fdf8ec" }}>
          <EmojiEventsRounded sx={{ flex: "none", fontSize: 22, color: "#c9962f" }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, fontWeight: 600, color: "#75602f" }}>
              Man of the Match{award?.auto ? " · picked by the app" : ""}
            </Typography>
            <Typography sx={{ fontSize: 15, lineHeight: 1.35, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>{award?.name ?? "Not chosen yet"}</Typography>
            {award && (award.teamName || award.summary) && (
              <Typography sx={{ fontSize: 13.5, lineHeight: 1.4, color: SOFT, overflowWrap: "anywhere" }}>
                {[award.teamName, award.summary].filter(Boolean).join(" · ")}
              </Typography>
            )}
          </Box>
          {onPickAward && (
            <Button size="small" onClick={onPickAward} sx={{ ...linkSx, flex: "none", color: "#7a5300", "&:hover": { background: "#f8edcf" } }}>
              {award ? "Change" : "Choose"}
            </Button>
          )}
        </Stack>
      )}

      {(onShare || onScorecard) && (
        // At the bottom, so the buttons line up when two cards sit side by side.
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: "auto", pt: 1.25, ml: -1.25, flexWrap: "wrap" }}>
          {onScorecard && (
            <Button size="small" startIcon={<ArticleRounded />} onClick={onScorecard} sx={linkSx}>
              Scorecard
            </Button>
          )}
          {onShare && (
            <Button size="small" startIcon={<ShareRounded />} onClick={onShare} sx={linkSx}>
              Share
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
};

export default CompletedMatchCard;
