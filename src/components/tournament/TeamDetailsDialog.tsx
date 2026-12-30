import React from "react";
import { Box, Button, ButtonBase, Dialog, DialogContent, IconButton, Typography, useMediaQuery, useTheme } from "@mui/material";
import { ChevronRightRounded, CloseRounded, EditRounded, InsightsRounded, StarBorderRounded, StarRounded } from "@mui/icons-material";
import PlayerAvatar from "../player/PlayerAvatar";
import PreviewableImage from "../ui/ImagePreview";
import { ghostButtonSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import TeamBadge from "./TeamBadge";
import TeamName from "./TeamName";
import type { TeamMatchRow } from "./teamMatches";
import IconPlayerBadge from "../player/IconPlayerBadge";

export interface TeamDetails {
  id: string;
  name: string;
  logoUrl?: string;
  captainName?: string;
  /** "Played", 3 */
  stats: Array<[string, string | number]>;
  /** Null: the tournament is scored by team only. */
  players: Array<{ key: string; name: string; username?: string; role?: string; avatarUrl?: string; profileId?: string; numbers?: string; isIcon?: boolean }> | null;
  matches: TeamMatchRow[];
}

const STATE: Record<TeamMatchRow["state"], { text: string; color: string; background: string }> = {
  live: { text: "Live", color: "#b3261e", background: "#fdecea" },
  won: { text: "Won", color: "#0b6f55", background: "#e1f3eb" },
  lost: { text: "Lost", color: "#8a3a33", background: "#f8ebe9" },
  even: { text: "No winner", color: SOFT, background: "#eef2f0" },
  next: { text: "To play", color: "#6b4a00", background: "#fbf1d8" },
};

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography component="h3" sx={{ mt: 2.5, mb: 1, fontSize: 15.5, fontWeight: 800, color: INK }}>{children}</Typography>
);
const rowSx = { width: "100%", display: "flex", alignItems: "center", gap: 1.25, minHeight: 50, px: 1.5, py: 0.75, textAlign: "left", "& + &": { borderTop: "1px solid #edf2ef" } } as const;

/** Everything about one team of a tournament: its numbers, players and matches. */
const TeamDetailsDialog: React.FC<{ team: TeamDetails | null; onClose: () => void; onPlayer: (profileId: string) => void; onEdit?: () => void; onInsights?: () => void; onIcon?: (playerKey: string, on: boolean) => Promise<void> }> = ({ team, onClose, onPlayer, onEdit, onInsights, onIcon }) => {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [changing, setChanging] = React.useState("");
  if (!team) return null;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} aria-labelledby="team-details-name" PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 4 } }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.75, px: { xs: 2, sm: 2.5 }, py: 2, color: "#fff", background: "linear-gradient(135deg, #1a4638 0%, #0F2E25 60%, #0A1F1A 100%)" }}>
        <PreviewableImage src={team.logoUrl} name={team.name} radius="16px">
          <TeamBadge team={team} size={58} />
        </PreviewableImage>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="team-details-name" component="h2" sx={{ fontWeight: 900, fontSize: 20, lineHeight: 1.25, overflowWrap: "anywhere" }}>{team.name}</Typography>
          {team.captainName && <Typography sx={{ fontSize: 14.5, color: "rgba(255,255,255,0.82)", overflowWrap: "anywhere" }}>Captain: {team.captainName}</Typography>}
        </Box>
        <IconButton aria-label="Close" onClick={onClose} sx={{ alignSelf: "flex-start", width: 44, height: 44, color: "#fff" }}><CloseRounded /></IconButton>
      </Box>
      <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, py: 2.5, background: SOFT_SECTION_BACKGROUND }}>
        <Box sx={{ ...softCardSx, borderRadius: 3, py: 1.25, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", rowGap: 1.25 }}>
          {team.stats.map(([label, value]) => (
            <Box key={label} sx={{ textAlign: "center" }}>
              <Typography sx={{ fontSize: 18, lineHeight: 1.3, fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
              <Typography sx={{ fontSize: 13, lineHeight: 1.35, color: SOFT }}>{label}</Typography>
            </Box>
          ))}
        </Box>
        {(onEdit || onInsights) && (
          <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", gap: 1 }}>
            {onInsights && <Button startIcon={<InsightsRounded />} onClick={onInsights} sx={{ ...ghostButtonSx, minHeight: 42 }}>Insights</Button>}
            {onEdit && <Button startIcon={<EditRounded />} onClick={onEdit} sx={{ ...ghostButtonSx, minHeight: 42 }}>Edit team</Button>}
          </Box>
        )}

        {team.players && (
          <>
            <Heading>Players{team.players.length ? ` (${team.players.length})` : ""}</Heading>
            {onIcon && team.players.length > 0 && <Typography sx={{ mt: -0.5, mb: 1, fontSize: 14, lineHeight: 1.45, color: SOFT }}>Tap a star to give the icon player badge. Everyone sees it.</Typography>}
            {team.players.length === 0 ? (
              <Typography sx={{ fontSize: 14.5, color: SOFT }}>No players added yet.</Typography>
            ) : (
              <Box sx={{ ...softCardSx, borderRadius: 3, overflow: "hidden" }}>
                {[...team.players].sort((a, b) => Number(Boolean(b.isIcon)) - Number(Boolean(a.isIcon))).map((p) => {
                  const inside = (
                    <>
                      <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} size={34} />
                      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="span" sx={{ display: "block", fontSize: 15, lineHeight: 1.35, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>
                          {p.name}
                          {p.isIcon && <IconPlayerBadge />}
                          {p.username && <Box component="span" sx={{ fontSize: 13.5, fontWeight: 500, color: SOFT }}> @{p.username}</Box>}
                        </Box>
                        {(p.role || p.numbers) && <Box component="span" sx={{ display: "block", fontSize: 13.5, lineHeight: 1.4, color: SOFT }}>{[p.role, p.numbers].filter(Boolean).join(" · ")}</Box>}
                      </Box>
                    </>
                  );
                  const row = p.profileId ? (
                    <ButtonBase onClick={() => onPlayer(p.profileId!)} sx={{ ...rowSx, fontFamily: "inherit", "&:hover, &.Mui-focusVisible": { background: "#eff5f2" } }}>
                      {inside}
                      <ChevronRightRounded aria-hidden sx={{ flex: "none", color: SOFT }} />
                    </ButtonBase>
                  ) : (
                    <Box sx={rowSx}>{inside}</Box>
                  );
                  return (
                    <Box key={p.key} sx={{ display: "flex", alignItems: "center", "& + &": { borderTop: "1px solid #edf2ef" } }}>
                      {row}
                      {onIcon && (
                        <IconButton
                          aria-label={`Icon player: ${p.name}`}
                          aria-pressed={Boolean(p.isIcon)}
                          title={p.isIcon ? "Take the icon player badge away" : "Make icon player"}
                          disabled={Boolean(changing)}
                          data-ga-click="tournament_icon_player"
                          onClick={async () => {
                            setChanging(p.key);
                            try {
                              await onIcon(p.key, !p.isIcon);
                            } finally {
                              setChanging("");
                            }
                          }}
                          sx={{ flex: "none", width: 44, height: 44, mr: 0.5, color: p.isIcon ? "#b98a1c" : "#7d8f87" }}
                        >
                          {p.isIcon ? <StarRounded /> : <StarBorderRounded />}
                        </IconButton>
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}
          </>
        )}

        <Heading>Matches{team.matches.length ? ` (${team.matches.length})` : ""}</Heading>
        {team.matches.length === 0 ? (
          <Typography sx={{ fontSize: 14.5, color: SOFT }}>No matches yet.</Typography>
        ) : (
          <Box sx={{ ...softCardSx, borderRadius: 3, overflow: "hidden" }}>
            {team.matches.map((m) => (
              <Box key={m.key} sx={rowSx}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography component="div" sx={{ fontSize: 15, lineHeight: 1.35, fontWeight: 700, color: INK }}>
                    <Box component="span" sx={{ mr: 0.75, fontWeight: 500, color: SOFT }}>vs</Box>
                    <TeamName id={m.opponentId} name={m.opponent} size={24} />
                  </Typography>
                  {(m.label || (m.result && m.state !== "live")) && (
                    <Typography sx={{ mt: 0.25, fontSize: 13.5, lineHeight: 1.4, color: SOFT, overflowWrap: "anywhere" }}>{[m.label, m.state !== "live" && m.result].filter(Boolean).join(" · ")}</Typography>
                  )}
                </Box>
                <Box component="span" sx={{ flex: "none", px: 1.25, py: 0.4, borderRadius: 99, fontSize: 13, fontWeight: 700, color: STATE[m.state].color, background: STATE[m.state].background }}>{STATE[m.state].text}</Box>
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TeamDetailsDialog;
