import React from "react";
import { Avatar, Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { EmojiEventsRounded, PlaceRounded } from "@mui/icons-material";
import { tournamentWhen, type PublicTournamentSummary, type TournamentWhen } from "../../services/ExploreService";
import type { PublicPlayer } from "../../services/PlayerAccountService";
import { formatText } from "../../utils/matchFormats";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import PlayerAvatar from "../player/PlayerAvatar";
import RegisteredBadge from "../player/RegisteredBadge";
import { formatDate, ink, muted, sectionSx } from "../profile/ProfileUi";

/* A player and a tournament in a list: on Explore and in the search. */

/** Live / Upcoming / Completed, from the tournament's dates (not its status). */
const whenChip = (t: { startDate: string; endDate: string }) => {
  const map: Record<TournamentWhen, { label: string; bg: string; fg: string }> = {
    live: { label: "Live", bg: "#dcf5e7", fg: "#0d6b3d" },
    recent: { label: "Completed", bg: "#edf1f4", fg: "#4a5560" },
    upcoming: { label: "Upcoming", bg: "#fff0c2", fg: "#6b4a00" },
  };
  const m = map[tournamentWhen(t)];
  return <Chip size="small" label={m.label} sx={{ height: 20, fontSize: 11, fontWeight: 900, bgcolor: m.bg, color: m.fg }} />;
};

export const PlayerCard: React.FC<{ p: PublicPlayer; onOpen: () => void }> = ({ p, onOpen }) => (
  <Paper
    elevation={0}
    onClick={onOpen}
    sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.5 }, cursor: "pointer", transition: "transform 120ms, box-shadow 120ms", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 34px rgba(8,26,56,0.12)" } }}
  >
    <Stack direction="row" spacing={1.25} alignItems="center">
      <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} size={52} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15.5, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>{p.name}</Typography>
          {p.registered && <RegisteredBadge />}
        </Stack>
        <Typography sx={{ color: muted, fontWeight: 700, fontSize: 12.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
          @{p.username}
          {p.city ? ` · ${p.city}` : ""}
        </Typography>
        <Stack direction="row" spacing={0.5} sx={{ mt: 0.4 }} flexWrap="wrap" useFlexGap>
          {[p.role, p.battingStyle, p.bowlingStyle].filter(Boolean).slice(0, 2).map((x) => (
            <Chip key={x} size="small" label={x} sx={{ height: 20, fontSize: 11, fontWeight: 800, background: "#eef5f7", color: "#185a9d" }} />
          ))}
        </Stack>
      </Box>
    </Stack>
  </Paper>
);

export const TournamentCard: React.FC<{ t: PublicTournamentSummary; onOpen: () => void }> = ({ t, onOpen }) => (
  <Paper
    elevation={0}
    onClick={onOpen}
    sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.5 }, cursor: "pointer", transition: "transform 120ms, box-shadow 120ms", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 34px rgba(8,26,56,0.12)" } }}
  >
    <Stack direction="row" spacing={1.25} alignItems="center">
      <Avatar
        src={resolveApiMediaUrl(t.logoUrl) || undefined}
        variant="rounded"
        sx={{ width: { xs: 46, sm: 52 }, height: { xs: 46, sm: 52 }, flex: "none", borderRadius: 2, background: "linear-gradient(135deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)" }}
      >
        <EmojiEventsRounded sx={{ color: "#fff", fontSize: { xs: 24, sm: 28 }, filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.35))" }} />
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: { xs: 15, sm: 15.5 }, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>{t.name}</Typography>
          <Box sx={{ flex: "none" }}>{whenChip(t)}</Box>
        </Stack>
        <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: muted, minWidth: 0 }}>
          <PlaceRounded sx={{ fontSize: 14, flex: "none" }} />
          <Typography sx={{ fontWeight: 700, fontSize: 12.5, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
            {t.location} · {formatDate(t.startDate, false)} – {formatDate(t.endDate)}
          </Typography>
        </Stack>
        <Typography sx={{ color: "#526274", fontWeight: 700, fontSize: 12.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
          {t.teamsCount ?? 0} teams ·{t.matchesCompleted === undefined ? "" : ` ${t.matchesCompleted} played ·`} {formatText(t)}
        </Typography>
        {t.organizerName && (
          <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12, whiteSpace: "normal", overflowWrap: "break-word" }}>
            by {t.organizerName}
          </Typography>
        )}
      </Box>
    </Stack>
  </Paper>
);
