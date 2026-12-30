import {
  CloseRounded,
  ContentCopy,
  CameraswitchRounded,
  CastConnectedRounded,
  FlagRounded,
  HistoryRounded,
  ImageRounded,
  Leaderboard,
  LiveTvRounded,
  MenuBookRounded,
  PhonelinkRounded,
  RestartAlt,
  SaveRounded,
  Settings,
  ShareRounded,
  SportsBaseballRounded,
  SportsScore,
  SwapVertRounded,
  ThunderstormRounded,
  TimerRounded,
  TrackChangesRounded,
  TuneRounded,
  TvRounded,
} from "@mui/icons-material";
import { Box, Button, Fade, IconButton, ListSubheader, Menu, MenuItem, Popper } from "@mui/material";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";

export type MatchMenuActions = {
  onShare?: () => void;
  /** Scoring screen: hand the live match to another phone. */
  onMoveScoring?: () => void;
  /** Scorer only: put cards on the live-stream overlay. */
  onStreamControls?: () => void;
  /** The TV page: a YouTube Live video with the scorecard. */
  onLiveWithScorecard?: () => void;
  /** The score on someone's own live stream (OBS, Streamlabs, Prism). */
  onScoreOnStream?: () => void;
  /** Another phone films while this one scores. */
  onFilmWithPhone?: () => void;
  onThumbnail?: () => void;
  onShowHistory?: () => void;
  onShowPlayerScorecard?: () => void;
  onShowPlayerPreferences?: () => void;
  onSaveMatch?: () => void;
  onEndInning?: () => void;
  /** Only passed while the first innings is in progress. */
  onChangeOvers?: () => void;
  /** Rain: shorten the match or set a revised target. */
  onRain?: () => void;
  /** Test match: declare, breaks, end of day, draw. */
  onTestMatch?: () => void;
  /** In-game: fix who is on strike / which batters are in. */
  onChangeBatters?: () => void;
  /** In-game: change the bowler (wrong pick, or can't finish the over). */
  onChangeBowler?: () => void;
  /** In-game: whether shot directions (wagon wheel) are being recorded. */
  shotTracking?: boolean;
  onToggleShotTracking?: () => void;
  onEndGame?: () => void;
  onReset?: () => void;
};

type Item = { ga: string; icon: React.ReactNode; label: React.ReactNode; onClick?: () => void; danger?: boolean };

const HINT_KEY = "csc-match-options-hint";
const HINT_TIMES = 3;
const HINT_MS = 12000;

/** How often the hint was shown. The menu opened once: never again. */
const hintCount = () => {
  try {
    return Number(window.localStorage.getItem(HINT_KEY)) || 0;
  } catch {
    return HINT_TIMES;
  }
};
const saveHintCount = (count: number) => {
  try {
    window.localStorage.setItem(HINT_KEY, String(count));
  } catch {
    // Private window: it is shown again next time.
  }
};

const itemSx = {
  minWidth: 0,
  minHeight: 44,
  px: 1,
  py: 0.5,
  gap: 1,
  borderRadius: 2.5,
  whiteSpace: "normal",
  overflowWrap: "anywhere",
  lineHeight: 1.2,
  fontWeight: 700,
  fontSize: "calc(14px * var(--app-font-scale, 1))",
  color: "#1d2b26 !important",
  background: "#fff",
  border: "1px solid rgba(15,46,37,0.1)",
  "&:hover, &.Mui-focusVisible": { background: "rgba(217,180,90,0.18)" },
  "& .match-menu-icon": {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 2,
    display: "grid",
    placeItems: "center",
    color: BOARD.green,
    background: "rgba(15,46,37,0.08)",
    "& svg": { fontSize: 19 },
  },
  "&.danger": { color: "#9b2c22 !important", "& .match-menu-icon": { color: "#9b2c22", background: "#fbecea" } },
} as const;

/**
 * "Options" in the top bar of a match, with everything that is not on the
 * keypad. People missed it when it was three plain dots.
 */
export default function MatchMenu({
  gameId,
  onCopyGameId,
  onLearn,
  maxHeightBelow,
  ...on
}: MatchMenuActions & {
  gameId?: string;
  onCopyGameId: () => void;
  onLearn: () => void;
  maxHeightBelow: (anchor: HTMLElement | null) => string | undefined;
}) {
  const { t } = useTranslation();
  const button = React.useRef<HTMLButtonElement>(null);
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [hint, setHint] = React.useState(false);
  const open = Boolean(anchorEl);
  // Players can be changed only while someone is scoring here.
  const scoring = Boolean(on.onChangeBatters || on.onChangeBowler);

  React.useEffect(() => {
    if (!scoring) return undefined;
    const shown = hintCount();
    if (shown >= HINT_TIMES) return undefined;
    saveHintCount(shown + 1);
    setHint(true);
    const timer = window.setTimeout(() => setHint(false), HINT_MS);
    return () => {
      window.clearTimeout(timer);
      setHint(false);
    };
  }, [scoring]);

  const known = () => {
    setHint(false);
    saveHintCount(HINT_TIMES);
  };

  const groups: { title: string; items: Item[] }[] = [
    {
      title: t("Change in this match"),
      items: [
        { ga: "change_batters_menu", icon: <SwapVertRounded />, label: t("Change batters"), onClick: on.onChangeBatters },
        { ga: "change_bowler_menu", icon: <SportsBaseballRounded />, label: t("Change bowler"), onClick: on.onChangeBowler },
        { ga: "change_overs_menu", icon: <TimerRounded />, label: t("Change Overs"), onClick: on.onChangeOvers },
        { ga: "rain_menu", icon: <ThunderstormRounded />, label: t("Rain: overs and target"), onClick: on.onRain },
        { ga: "test_match_menu", icon: <FlagRounded />, label: t("Declare, breaks, draw"), onClick: on.onTestMatch },
        {
          ga: on.shotTracking ? "shot_tracking_off_menu" : "shot_tracking_on_menu",
          icon: <TrackChangesRounded />,
          label: on.shotTracking ? t("Stop tracking shots") : t("Track shot directions"),
          onClick: on.onToggleShotTracking,
        },
        { ga: "player_preferences_menu", icon: <Settings />, label: t("Player Preferences"), onClick: on.onShowPlayerPreferences },
      ],
    },
    {
      title: t("Live video and stream"),
      items: [
        { ga: "live_with_scorecard_menu", icon: <TvRounded />, label: t("Watch live with scorecard"), onClick: on.onLiveWithScorecard },
        { ga: "score_on_stream_menu", icon: <CastConnectedRounded />, label: t("Score on your live stream"), onClick: on.onScoreOnStream },
        { ga: "stream_controls_menu", icon: <LiveTvRounded />, label: t("Show on stream"), onClick: on.onStreamControls },
        { ga: "film_with_phone_menu", icon: <CameraswitchRounded />, label: t("Film with another phone"), onClick: on.onFilmWithPhone },
        { ga: "thumbnail_menu", icon: <ImageRounded />, label: t("YouTube thumbnail"), onClick: on.onThumbnail },
      ],
    },
    {
      title: t("Share"),
      items: [
        { ga: "share_game_menu", icon: <ShareRounded />, label: t("Share Game"), onClick: on.onShare },
        { ga: "move_scoring_menu", icon: <PhonelinkRounded />, label: t("Move to another phone"), onClick: on.onMoveScoring },
        {
          ga: "copy_game_id",
          icon: <ContentCopy />,
          label: (
            <span>
              {t("Copy Game ID")} <b>{gameId}</b>
            </span>
          ),
          onClick: gameId ? onCopyGameId : undefined,
        },
      ],
    },
    {
      title: t("Scorecard and help"),
      items: [
        { ga: "player_scorecard_menu", icon: <Leaderboard />, label: t("Scorecard"), onClick: on.onShowPlayerScorecard },
        { ga: "view_history_menu", icon: <HistoryRounded />, label: t("View History"), onClick: on.onShowHistory },
        { ga: "save_match_menu", icon: <SaveRounded />, label: t("Save Match"), onClick: on.onSaveMatch },
        { ga: "open_learn_menu", icon: <MenuBookRounded />, label: t("Learn Cricket"), onClick: onLearn },
      ],
    },
    {
      title: t("Finish or start again"),
      items: [
        { ga: "end_inning_menu", icon: <SportsScore />, label: t("End Inning"), onClick: on.onEndInning, danger: true },
        { ga: "end_game_menu", icon: <SportsScore />, label: t("End Game"), onClick: on.onEndGame, danger: true },
        { ga: "reset_game_menu", icon: <RestartAlt />, label: t("Reset Game"), onClick: on.onReset, danger: true },
      ],
    },
  ];

  return (
    <>
      <Button
        ref={button}
        className="match-options-button"
        data-ga-click="open_appbar_menu"
        aria-controls={open ? "appbar-menu" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          known();
          setAnchorEl(event.currentTarget);
        }}
        startIcon={<TuneRounded />}
        sx={{
          height: { xs: 36, sm: 40 },
          minWidth: 0,
          flexShrink: 0,
          px: { xs: 1.25, sm: 1.75 },
          borderRadius: 999,
          textTransform: "none",
          whiteSpace: "nowrap",
          fontWeight: 800,
          fontSize: "calc(14px * var(--app-font-scale, 1))",
          color: BOARD.green,
          background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
          border: "1px solid rgba(255,240,200,0.6)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
          "&:hover": {
            color: BOARD.green,
            background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
            boxShadow: "0 0 0 3px rgba(217,180,90,0.3)",
          },
          "&:focus-visible": { boxShadow: "0 0 0 3px rgba(255,255,255,0.7)" },
          "& .MuiButton-startIcon": { ml: 0, mr: 0.5 },
          "& .MuiButton-startIcon svg": { fontSize: 20 },
        }}
      >
        {t("Options")}
      </Button>

      <Popper open={hint && !open} anchorEl={button.current} placement="bottom-end" transition sx={{ zIndex: 1200 }}>
        {({ TransitionProps }) => (
          <Fade {...TransitionProps}>
            <Box
              role="status"
              sx={{
                position: "relative",
                mt: 1.25,
                width: 260,
                maxWidth: "calc(100vw - 24px)",
                display: "flex",
                alignItems: "flex-start",
                pl: 1.75,
                py: 1.25,
                borderRadius: 3,
                color: BOARD.green,
                background: "#fff",
                border: `2px solid ${BOARD.gold}`,
                boxShadow: "0 12px 30px rgba(6,24,18,0.45)",
                fontWeight: 700,
                fontSize: "calc(14px * var(--app-font-scale, 1))",
                lineHeight: 1.35,
                "&::before": {
                  content: '""',
                  position: "absolute",
                  top: -9,
                  right: 40,
                  width: 14,
                  height: 14,
                  background: "#fff",
                  borderLeft: `2px solid ${BOARD.gold}`,
                  borderTop: `2px solid ${BOARD.gold}`,
                  transform: "rotate(45deg)",
                },
              }}
            >
              <Box sx={{ flex: 1, py: 0.5 }}>{t("Change the batters, bowler or overs, share the match, go live and more here.")}</Box>
              <IconButton aria-label={t("Close")} onClick={known} sx={{ width: 44, height: 44, flexShrink: 0, color: BOARD.green, mt: -0.5 }}>
                <CloseRounded fontSize="small" />
              </IconButton>
            </Box>
          </Fade>
        )}
      </Popper>

      <Menu
        id="appbar-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{
          sx: {
            mt: 1,
            width: 440,
            maxWidth: "calc(100vw - 20px)",
            maxHeight: maxHeightBelow(anchorEl),
            borderRadius: 4,
            background: "#f3f7f5",
            border: `1px solid ${BOARD.gold}`,
            boxShadow: "0 18px 40px rgba(6,24,18,0.4)",
          },
        }}
        MenuListProps={{
          "aria-label": t("Options"),
          // MUI takes the right padding away when the list scrolls.
          sx: { p: 1.25, pt: 0.25, pr: "10px !important", width: "100% !important", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 0.75 },
        }}
      >
        {groups.flatMap(({ title, items }) => {
          const shown = items.filter((item) => item.onClick);
          if (!shown.length) return [];
          return [
            <ListSubheader
              key={title}
              disableSticky
              sx={{
                gridColumn: "1 / -1",
                px: 0.5,
                    pt: 0.5,
                lineHeight: 1.4,
                background: "transparent",
                fontWeight: 800,
                fontSize: "calc(12.5px * var(--app-font-scale, 1))",
                color: "#4d5a55",
              }}
            >
              {title}
            </ListSubheader>,
            ...shown.map((item) => (
              <MenuItem
                key={item.ga}
                className={item.danger ? "danger" : undefined}
                data-ga-click={item.ga}
                onClick={() => {
                  setAnchorEl(null);
                  item.onClick?.();
                }}
                sx={itemSx}
              >
                <Box className="match-menu-icon">{item.icon}</Box>
                <Box sx={{ minWidth: 0 }}>{item.label}</Box>
              </MenuItem>
            )),
          ];
        })}
      </Menu>
    </>
  );
}
