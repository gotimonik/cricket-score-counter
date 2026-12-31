import React from "react";
import { Box, ThemeProvider, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { theme } from "../theme";
import type { ScoreState } from "../types/cricket";
import type { UpcomingMatch } from "../utils/tournamentFixtures";
import { encodeScoreStateForWire } from "../utils/scoreStateWire";
import { parseOverlayBar } from "../utils/overlayBars";
import { parseOverlayTheme } from "../utils/overlayThemes";
import type { ScreenSettings } from "../utils/screenSettings";
import type { Sponsor } from "../utils/sponsors";
import type { OverlaySceneExtra, OverlaySceneKind } from "../utils/streamOverlay";
import StreamControlsDialog from "./StreamControlsDialog";

interface Props {
  code: string;
  matchKey: string;
  state: ScoreState | null;
  online: boolean;
  /** "ANIDA v VEDANT · 30/1 (4.2)" */
  title: string;
  sponsors: Sponsor[];
  upcoming: UpcomingMatch[];
  bigScreen: boolean;
  /** The commentary switch. */
  commentary?: React.ReactNode;
  /** Missing: an older server, which can't keep these. */
  settings?: ScreenSettings;
  onSettings: (change: Partial<ScreenSettings>) => void;
  /** Something went wrong: "No connection…". */
  problem: string;
  onSend: (scene: { kind: OverlaySceneKind; seconds: number } & OverlaySceneExtra) => boolean;
}

/** The tournament's control panel: everything of "Show on stream", from any phone or computer. */
const TournamentControls: React.FC<Props> = ({ code, matchKey, state, online, title, sponsors, upcoming, bigScreen, commentary, settings, onSettings, problem, onSend }) => {
  const { t } = useTranslation();
  const teams = (state?.teams ?? []).slice(0, 2).filter(Boolean);
  const chasing = (state?.targetScore ?? 0) > 0;
  const [batting = "", bowling = ""] = chasing ? [teams[1], teams[0]] : teams;
  const rosters = state?.playerRosterByTeam ?? {};
  const on = state?.activePlayers;
  const field = [
    [batting, on?.striker],
    [batting, on?.nonStriker],
    [bowling, on?.bowler],
  ].flatMap(([team, name]) => (team && name ? [{ team, name }] : []));
  const preview = React.useMemo(() => (state ? { code, key: matchKey, payload: encodeScoreStateForWire(state) } : undefined), [code, matchKey, state]);

  return (
    // This page is outside the app's own theme (App.tsx: overlay, panel and screen pages).
    <ThemeProvider theme={theme}>
      <StreamControlsDialog
        embedded
        open
        onClose={() => undefined}
        onSend={onSend}
        preview={preview}
        theme={settings?.theme ?? ""}
        bar={settings?.bar ?? ""}
        scorersDesign={{ theme: parseOverlayTheme(state?.overlayTheme), bar: parseOverlayBar(state?.overlayBar) }}
        onTheme={settings && ((next) => onSettings({ theme: next }))}
        onBar={settings && ((bar) => onSettings({ bar }))}
        squads={teams.map((team) => ({ team, players: rosters[team] ?? [] }))}
        onField={field}
        isTournament
        sponsors={sponsors}
        upcoming={upcoming}
        bigScreen={bigScreen}
        sponsorSettings={settings}
        onSponsorSettings={settings && onSettings}
        chasing={chasing}
        hasShots={Boolean(state?.shotTracking)}
        withPlayers={!state || field.length > 0 || teams.some((team) => (rosters[team] ?? []).length > 0)}
        problem={problem}
        header={
          <Box sx={{ flex: "none", px: 2, py: 1.25, display: "flex", alignItems: "center", gap: 1.25, color: "#fff", background: "linear-gradient(120deg, #1d4b3b 0%, #0F2E25 60%, #0A1F1A 100%)", borderBottom: "2px solid #D9B45A" }}>
            <Box role="img" aria-label={online ? t("Live") : t("Not connected")} sx={{ width: 10, height: 10, flex: "none", borderRadius: 99, background: online ? "#43e08a" : "#ff8a65" }} />
            <Typography component="h1" sx={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 1.3, fontWeight: 800, color: "#fff !important", overflowWrap: "anywhere" }}>{title}</Typography>
          </Box>
        }
        top={commentary}
      />
    </ThemeProvider>
  );
};

export default TournamentControls;
