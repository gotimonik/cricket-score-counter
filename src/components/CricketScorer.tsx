"use client";

import { askForRatingAfter } from "../utils/askForRating";
import { DEFAULT_ALL_OUT } from "../utils/teamSize";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Snackbar } from "@mui/material";
import ShareSheet, { type SharePart } from "./share/ShareSheet";
import ThumbnailDialog from "./share/ThumbnailDialog";
import { matchStoryCard } from "../utils/shareCards";
import {
  getBallsPerOver,
  type BallEvent,
  type MatchLengthMode,
  type PlayerRosterByTeam,
  type ScoreState,
  type SuperOverPhase,
  type RainState,
  type RetiredByTeam,
  type RunOutEnd,
  type WicketType,
} from "../types/cricket";
import { ballEffect, legalBallsIn } from "../utils/undoBall";
import DroppedCatchModal from "../modals/DroppedCatchModal";
import { buildScorecardsFromEvents, getEventTotalRuns, isLegalDelivery } from "../utils/scorecard";
import { loadStreamTheme, saveStreamTheme } from "../utils/overlayThemes";
import { loadStreamBar, parseOverlayBar, saveStreamBar } from "../utils/overlayBars";
import { decodeScoreStateWire, encodeScoreStateForWire } from "../utils/scoreStateWire";
import { splitInnings } from "../utils/keptInnings";
import { dummyKindOf, dummyMatch } from "../utils/dummyMatch";
import { createPaceGuard, type PaceStep } from "../utils/scoringPace";
import ScoringPaceNotice from "./scorer/ScoringPaceNotice";
import MatchOverDialog from "./scorer/MatchOverDialog";
import DummyMatchBar, { type DummyMeter } from "./scorer/DummyMatchBar";
import { clearHandoff, scorerDevice, takeHandoff, type MatchHandoff } from "../utils/scorerDevice";
import MoveScoringDialog from "./scorer/MoveScoringDialog";
import ScoringMovedDialog, { type MovedReason } from "./scorer/ScoringMovedDialog";
import ScorerService from "../services/ScorerService";
import { DRAW, nextTargetScore, testInnings, testOutcome, testScoreLine, type TestBreak, type TestState } from "../utils/testMatch";
import { freezeHalf, testHalves, testHeader, type TestHeader } from "../utils/testView";
import TestBreakModal from "../modals/TestBreakModal";
import TestMatchModal from "../modals/TestMatchModal";
import TestHalfTabs from "./match/TestHalfTabs";
import { hasNewAppFeatures } from "../utils/platform";
import { decodeSuperOverContext, encodeSuperOverContext, type SuperOverContext } from "../utils/superOverView";
import { battersAfterRunOut } from "../utils/runOut";
import { battersInEvents, relabelBatters, relabelBowlerInOver } from "../utils/relabelBatters";
import ScoreDisplay from "./ScoreDisplay";
import RecentEvents from "./RecentEvents";
import ScoringKeypad from "./ScoringKeypad";
import TeamNameModal from "../modals/TeamNameModal";
import { earlyLink, forgetEarlyLink, preMatchState, rememberEarlyLink, type PreMatchDraft } from "../utils/preMatch";
import PlayerScorecardModal from "../modals/PlayerScorecardModal";
import ConfirmDialog from "./ConfirmDialog";
import { useDisclosure } from "../hooks/useDisclosure";
import AppBar from "./AppBar";

import NoBallModal from "../modals/NoBallModal";
import ResetScoreModal from "../modals/ResetScoreModal";
import TargetScoreModal from "../modals/TargetScoreModal";
import ChangeOversModal from "../modals/ChangeOversModal";
import RainModal, { type RainStage } from "../modals/RainModal";
import { firstInningsRuns, hasWinner, isRevisedTarget, NO_RESULT, revisedTargetText } from "../utils/rain";
import { lastCutOf, startChase, undoCut, type ChaseSetup, type TargetChoice } from "../utils/rainMath";
import { getLivePartnership, type LivePartnership } from "./PartnershipStrip";
import MatchWinnerModal from "../modals/MatchWinnerModal";
import HistoryModal from "../modals/HistoryModal";
import OpeningPlayersModal from "../modals/OpeningPlayersModal";
import WicketDetailsModal from "../modals/WicketDetailsModal";
import ChangeBattersModal, { type ChangeBattersScope } from "../modals/ChangeBattersModal";
import ChangeBowlerModal, { type ChangeBowlerScope } from "../modals/ChangeBowlerModal";
import NextBowlerModal from "../modals/NextBowlerModal";
import ShotDirectionPicker from "./wagon/ShotDirectionPicker";
import ShotTrackingChip from "./wagon/ShotTrackingChip";
import MatchCentre from "./live/MatchCentre";
import { rankMatchMvp } from "../utils/mvpPoints";
import NewPlayerPreview from "./preview/NewPlayerPreview";
import PlayerSheet, { type PlayerSheetTarget } from "./preview/PlayerSheet";
import { useSquadPreviews } from "../hooks/useSquadPreviews";
import { PlayerStatsService } from "../services/PlayerStatsService";
import useNavigationEvents from "../hooks/useNavigationEvents";
import WebSocketService from "../services/WebSocketService";
import { SocketIOClientEvents, SocketIOServerEvents } from "../utils/constant";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import MetaHelmet from "./MetaHelmet";
import { useTranslation } from "react-i18next";
import {
  getWinningSummaryFromSnapshot,
  markMatchKept,
  saveCompletedMatch,
  summarizeInning,
  type CompletedMatchRecord,
} from "../utils/completedMatches";
import { getStoredAppPreferences } from "../utils/appPreferences";
import AuthService, { API_ROOT_URL, ApiError } from "../services/AuthService";
import PlayerMatchService from "../services/PlayerMatchService";
import LoadingOverlay from "./LoadingOverlay";
import TournamentService from "../services/TournamentService";
import type {
  TournamentMatchCompletionInput,
  TournamentScorerSetup,
} from "../types/tournament";
import StreamControlsDialog from "./StreamControlsDialog";
import { playingNames } from "../utils/playingTeam";
import type { OverlaySceneExtra, OverlaySceneKind } from "../utils/streamOverlay";
import { readSponsors, type Sponsor } from "../utils/sponsors";

const newGameCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

const defaultTeams = ["", ""];
const defaultState = {
  score: 0,
  targetScore: 0,
  wickets: 0,
  currentOver: 0,
  currentBallOfOver: 0,
  targetOvers: 0,
  matchLengthMode: "overs" as MatchLengthMode,
  totalBalls: 0,
  teams: defaultTeams,
  remainingBalls: 0,
  recentEvents: {},
  recentEventsByTeams: {},
  winningTeam: "",
};

// A TournamentScorerSetup may come from an older session-storage payload or
// an older tournament record that never had matchLengthMode/ballsPerMatch,
// so these always fall back to the overs-derived ball count.
const setupMatchLengthMode = (
  setup: TournamentScorerSetup,
): MatchLengthMode => (setup.matchLengthMode === "balls" ? "balls" : "overs");
const setupTotalBalls = (setup: TournamentScorerSetup): number =>
  setup.matchType === "test"
    ? 0 // no limit
    : setup.matchLengthMode === "balls" && setup.ballsPerMatch
      ? setup.ballsPerMatch
      : setup.oversPerMatch * 6;
/** A Test match at the start of day 1, or undefined for any other match. */
const setupTest = (setup: TournamentScorerSetup): TestState | undefined =>
  setup.matchType === "test" ? { days: setup.testDays || 5, day: 1 } : undefined;

/** A Test match is saved whenever this changes: a new innings, all out, a break, a new day. */
const testSaveKey = (test: TestState | undefined, targetScore: number, allOut: boolean): string =>
  test ? JSON.stringify([test.day, test.pause ?? "", Boolean(test.first), targetScore > 0, allOut]) : "";

const LOCAL_PLAYERS_KEY = "cricket-team-players";
const LOCAL_MATCH_STATE_KEY = "cricket-match-state";
const TOURNAMENT_SCORER_SETUP_KEY = "cricket-tournament-scorer-setup";
const getSavedPlayersMap = (): Record<string, string[]> => {
  try {
    const saved = localStorage.getItem(LOCAL_PLAYERS_KEY);
    return saved ? (JSON.parse(saved) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
};

const buildTournamentCompletionStatistics = (
  snapshot: ScoreState,
): TournamentMatchCompletionInput["statistics"] => {
  const teamStats = snapshot.teams.map((teamName) => {
    const overs = snapshot.recentEventsByTeams[teamName] ?? {};
    return Object.values(overs).reduce(
      (total, events) => {
        events.forEach((event) => {
          total.runs += getEventTotalRuns(event);
          if (event.type === "wicket") total.wickets += 1;
          if (isLegalDelivery(event)) total.balls += 1;
        });
        return total;
      },
      { teamName, runs: 0, wickets: 0, balls: 0 },
    );
  });

  const playerStats = Object.entries(
    snapshot.playerScorecardByTeam ?? {},
  ).flatMap(([teamName, scorecard]) => {
    const playerNames = new Set([
      ...Object.keys(scorecard.batting ?? {}),
      ...Object.keys(scorecard.bowling ?? {}),
    ]);

    return Array.from(playerNames).map((playerName) => {
      const batting = scorecard.batting?.[playerName];
      const bowling = scorecard.bowling?.[playerName];
      return {
        teamName,
        playerName,
        runs: batting?.runs ?? 0,
        ballsFaced: batting?.balls ?? 0,
        fours: batting?.fours ?? 0,
        sixes: batting?.sixes ?? 0,
        wickets: bowling?.wickets ?? 0,
        ballsBowled: bowling?.balls ?? 0,
        runsConceded: bowling?.runsConceded ?? 0,
      };
    });
  });

  return {
    teams: teamStats,
    players: playerStats,
  };
};

const AppBarSection: React.FC<{
  gameId: string;
  onHomeNavigate: () => void;
  onShare: () => void;
  onMoveScoring?: () => void;
  onStreamControls?: () => void;
  /** Match scored with players: the stream overlay is only for these. */
  streamOverlayEnabled?: boolean;
  onReset: () => void;
  onShowHistory: () => void;
  onShowPlayerScorecard?: () => void;
  onShowPlayerPreferences?: () => void;
  onSaveMatch?: () => void;
  isShareModalOpen: boolean;
  /** Team names for the YouTube thumbnail. */
  shareTeams: string[];
  shareUrl: string;
  setShareModalOpen: (v: boolean) => void;
  /** Story image of the current score for the share sheet. */
  makeShareImage?: () => Promise<Blob>;
  onEndInning: (() => void) | undefined;
  onChangeOvers?: () => void;
  onRain?: () => void;
  onTestMatch?: () => void;
  onChangeBatters?: () => void;
  onChangeBowler?: () => void;
  shotTracking?: boolean;
  onToggleShotTracking?: () => void;
  onEndGame: (() => void) | undefined;
  confirmBeforeLeave?: boolean;
  onLeaveGame?: () => void;
}> = ({
  gameId,
  onHomeNavigate,
  onShare,
  onMoveScoring,
  onStreamControls,
  streamOverlayEnabled,
  onReset,
  onShowHistory,
  onShowPlayerScorecard,
  onShowPlayerPreferences,
  onSaveMatch,
  isShareModalOpen,
  shareTeams,
  shareUrl,
  setShareModalOpen,
  makeShareImage,
  onEndInning,
  onChangeOvers,
  onRain,
  onTestMatch,
  onChangeBatters,
  onChangeBowler,
  shotTracking,
  onToggleShotTracking,
  onEndGame,
  confirmBeforeLeave,
  onLeaveGame,
}) => {
  // Opened from the Options menu: only that part of the share sheet.
  const [sharePart, setSharePart] = useState<SharePart | undefined>();
  const [thumbnailOpen, setThumbnailOpen] = useState(false);
  const openPart = (part: SharePart) => () => {
    setSharePart(part);
    setShareModalOpen(true);
  };
  const canStream = Boolean(streamOverlayEnabled && gameId);
  return (
  <Box sx={{ width: "100%", position: "relative", left: 0 }}>
    <AppBar
      onLiveWithScorecard={gameId ? openPart("tv") : undefined}
      onScoreOnStream={canStream ? openPart("overlay") : undefined}
      onFilmWithPhone={canStream && hasNewAppFeatures() ? openPart("camera") : undefined}
      onThumbnail={canStream ? () => setThumbnailOpen(true) : undefined}
      confirmBeforeLeave={confirmBeforeLeave}
      onLeaveGame={onLeaveGame}
      onHomeNavigate={onHomeNavigate}
      onShare={() => {
        setSharePart(undefined);
        onShare();
      }}
      onMoveScoring={onMoveScoring}
      onStreamControls={onStreamControls}
      onReset={onReset}
      onShowHistory={onShowHistory}
      onShowPlayerScorecard={onShowPlayerScorecard}
      onShowPlayerPreferences={onShowPlayerPreferences}
      onSaveMatch={onSaveMatch}
      gameId={gameId}
      onEndInning={onEndInning}
      onChangeOvers={onChangeOvers}
      onRain={onRain}
      onTestMatch={onTestMatch}
      onChangeBatters={onChangeBatters}
      onChangeBowler={onChangeBowler}
      shotTracking={shotTracking}
      onToggleShotTracking={onToggleShotTracking}
      onEndGame={onEndGame}
    />
    <ShareSheet
      open={isShareModalOpen}
      onClose={() => setShareModalOpen(false)}
      title="Share live score"
      part={sharePart}
      url={shareUrl}
      streamOverlayGameId={streamOverlayEnabled && gameId ? gameId : undefined}
      tvGameId={gameId || undefined}
      teams={shareTeams}
      scoringHere
      onShowCards={
        onStreamControls &&
        (() => {
          setShareModalOpen(false);
          onStreamControls();
        })
      }
      text="Watch the match live, ball by ball"
      fileName="live-score.png"
      makeImage={makeShareImage}
    />
    {canStream && (
      <ThumbnailDialog open={thumbnailOpen} onClose={() => setThumbnailOpen(false)} gameId={gameId} teams={shareTeams} />
    )}
  </Box>
  );
};

const MainScoreSection: React.FC<{
  score: number;
  wickets: number;
  currentOver: number;
  currentBallOfOver: number;
  targetOvers: number;
  matchLengthMode: MatchLengthMode;
  totalBalls: number;
  targetScore: number;
  rain?: RainState;
  test?: TestHeader;
  remainingBalls: number;
  teams: string[];
  eventsToShow: BallEvent[];
  recentEventsStatusMessage?: string;
  recentEventsLabel?: string;
  currentStriker?: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
  };
  currentNonStriker?: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
  };
  currentBowler?: {
    name: string;
    balls: number;
    runsConceded: number;
    wickets: number;
  };
  currentPartnership?: LivePartnership;
  onEditBatters?: () => void;
  onEditBowler?: () => void;
  /** New batter / new bowler card under the score. */
  previewSlot?: React.ReactNode;
  /** Tap a batter's or the bowler's name. */
  onPlayerClick?: (name: string, role: "batter" | "bowler") => void;
  /** Wagon wheel switch on the scoring screen (rostered matches only). */
  shotTracking?: boolean;
  onToggleShotTracking?: () => void;
  /** Marks a dropped catch on the last ball (rostered matches only). */
  onDroppedCatch?: () => void;
  handleEventNew: (
    type: BallEvent["type"],
    value: number,
    extra_type?: "no-ball-extra",
  ) => void;
  undoLastEvent: () => void;
}> = ({
  score,
  wickets,
  currentOver,
  currentBallOfOver,
  targetOvers,
  matchLengthMode,
  totalBalls,
  targetScore,
  rain,
  test,
  remainingBalls,
  teams,
  eventsToShow,
  recentEventsStatusMessage,
  recentEventsLabel,
  currentStriker,
  currentNonStriker,
  currentBowler,
  currentPartnership,
  onEditBatters,
  onEditBowler,
  previewSlot,
  onPlayerClick,
  shotTracking,
  onToggleShotTracking,
  onDroppedCatch,
  handleEventNew,
  undoLastEvent,
}) => {
  const handleEventNewRef = useRef(handleEventNew);
  const undoLastEventRef = useRef(undoLastEvent);

  useEffect(() => {
    handleEventNewRef.current = handleEventNew;
  }, [handleEventNew]);

  useEffect(() => {
    undoLastEventRef.current = undoLastEvent;
  }, [undoLastEvent]);

  const stableHandleEvent = useCallback(
    (type: BallEvent["type"], value: number) => {
      handleEventNewRef.current(type, value);
    },
    [],
  );
  // Keep the space under the content equal to the keypad's real height, so
  // everything can be scrolled above it whatever the screen size.
  const keypadDockRef = useRef<HTMLDivElement | null>(null);
  const [keypadHeight, setKeypadHeight] = useState(0);
  useEffect(() => {
    const el = keypadDockRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setKeypadHeight(Math.ceil(el.getBoundingClientRect().height));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stableUndo = useCallback(() => {
    undoLastEventRef.current();
  }, []);

  return (
    <Box
      // Measured keypad height wins over the fallback paddings below.
      style={
        keypadHeight > 0
          ? {
              paddingBottom: `calc(${keypadHeight}px + 24px + max(8px, var(--app-bottom-inset, 0px)) + var(--app-ad-banner-height, 0px))`,
            }
          : undefined
      }
      sx={{
        width: "100%",
        maxWidth: 600,
        px: { xs: 1, sm: 2 },
        mt: 1,
        pb: {
          xs: "calc(205px + var(--app-bottom-inset, 0px))",
          sm: 20,
        },
        // Keypad is shorter on small phones (see ScoringKeypad SMALL_SCREEN),
        // so reserve less space under the scorecard for it.
        "@media (max-width: 400px), (max-height: 760px)": {
          pb: "calc(178px + var(--app-bottom-inset, 0px))",
        },
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <Box className="app-score-block" sx={{ width: "100%", mb: 1 }}>
        <ScoreDisplay
          score={score}
          wickets={wickets}
          overs={Number(`${currentOver}.${currentBallOfOver}`)}
          targetOvers={targetOvers}
          matchLengthMode={matchLengthMode}
          totalBalls={totalBalls}
          targetScore={targetScore}
          rain={rain}
          test={test}
          remainingBalls={remainingBalls}
          teamName={targetScore ? teams[1] : teams[0]}
          currentStriker={currentStriker}
          currentNonStriker={currentNonStriker}
          currentBowler={currentBowler}
          partnership={currentPartnership}
          onEditBatters={onEditBatters}
          onEditBowler={onEditBowler}
          onPlayerClick={onPlayerClick}
        />
      </Box>
      <Box
        className="app-recent-events-block"
        sx={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          mb: { xs: 1.5, sm: 2 },
          pb: { xs: 2.5, sm: 0 },
        }}
      >
        <RecentEvents
          events={eventsToShow}
          statusMessage={recentEventsStatusMessage}
          label={recentEventsLabel}
        />
      </Box>
      {/* Below the ball-by-ball timeline, so the timeline stays right under
          the score and never ends up behind the keypad. */}
      {/* New batter / bowler card: floats just above the keypad for a few
          seconds, so it never pushes the scorecard or hides behind the keys. */}
      {previewSlot && (
        <Box
          sx={{
            position: "fixed",
            left: "50%",
            transform: "translateX(-50%)",
            width: "100%",
            maxWidth: 600,
            px: { xs: 1, sm: 2 },
            zIndex: 1201,
            pointerEvents: "none",
            "& > *": { pointerEvents: "auto" },
          }}
          style={{
            bottom: `calc(${keypadHeight || 200}px + 24px + max(8px, var(--app-bottom-inset, 0px)) + var(--app-ad-banner-height, 0px))`,
          }}
        >
          {previewSlot}
        </Box>
      )}
      <Box
        className="app-keypad-dock"
        ref={keypadDockRef}
        sx={{
          width: "100%",
          maxWidth: { xs: 600, md: 600 },
          position: "fixed",
          left: "50%",
          // Also lift above a Google anchor ad, or the native AdMob banner,
          // if one is ever on screen.
          bottom: {
            xs: "calc(max(8px, var(--app-bottom-inset, 0px)) + var(--app-ad-banner-height, 0px))",
          },
          transform: "translateX(-50%)",
          zIndex: 1200,
          px: { xs: 1 },
          background: "none",
        }}
      >
        <Box sx={{ position: "relative" }}>
          {onToggleShotTracking && (
            // A tab on the keypad's top edge (right side).
            <Box sx={{ position: "absolute", top: -15, right: { xs: 18, sm: 26 }, zIndex: 2 }}>
              <ShotTrackingChip on={!!shotTracking} onToggle={onToggleShotTracking} />
            </Box>
          )}
          <ScoringKeypad onEvent={stableHandleEvent} onUndo={stableUndo} onDroppedCatch={onDroppedCatch} />
        </Box>
      </Box>
    </Box>
  );
};

const ModalsSection: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  setTargetOvers: (v: number) => void;
  isOpenNoBallModal: boolean;
  onCloseNoBallModal: () => void;
  handleEventNew: (
    type: BallEvent["type"],
    value: number,
    extra_type?: "no-ball-extra",
  ) => void;
  isOpenResetScoreModal: boolean;
  onCloseResetScoreModal: () => void;
  resetAllState: (args: any) => void;
  isOpenTargetScoreModal: boolean;
  /** The chase as it would start now. */
  nextChase: ChaseSetup;
  /** Takes back the ball that ended the innings or the match, when there is one. */
  onUndoLastBall?: () => void;
  onBeginChase: () => void;
  /** Rain: set the overs and target before the chase starts. */
  onRainAtBreak?: () => void;
  /** No super over: rain ended the match level, or without a result. */
  endsHere: boolean;
  /** Test match: the innings before the third, and no super over. */
  test: boolean;
  earlierInnings?: Pick<ScoreState, "teams" | "recentEventsByTeams">;
  teams: string[];
  onCloseTargetScoreModal: () => void;
  isOpenMatchWinnerModal: boolean;
  winningTeam: string;
  teamsArr: string[];
  onCloseMatchWinnerModal: () => void;
  setTeamNameModalOpen: (v: boolean) => void;
  isOpenHistoryModal: boolean;
  onCloseHistoryModal: () => void;
  onEditShot?: (team: string, over: number, index: number, event: BallEvent) => void;
  recentEventsByTeams: any;
  winningResultText?: string;
  playerOfTheMatch?: { name: string; team: string; summary: string; points: number } | null;
  onFinalizeMatch?: (
    winningTeam: string,
  ) => void | boolean | Promise<void | boolean>;
}> = (props) => {
  return (
    <>
      {/* TargetOverModal removed: overs input is now in TeamNameModal */}
      {props.isOpenNoBallModal && (
        <NoBallModal
          handleClose={props.onCloseNoBallModal}
          open={props.isOpenNoBallModal}
          handleSubmit={(value) => {
            props.handleEventNew(value.type, value.value, "no-ball-extra");
          }}
        />
      )}
      {props.isOpenResetScoreModal && (
        <ResetScoreModal
          handleClose={props.onCloseResetScoreModal}
          open={props.isOpenResetScoreModal}
          handleSubmit={(overs, matchLengthMode, totalBalls) => {
            props.resetAllState({
              resetTargetScore: 0,
              resetTargetOvers: overs,
              resetMatchLengthMode: matchLengthMode,
              resetTotalBalls: totalBalls,
            });
            props.onCloseResetScoreModal();
          }}
        />
      )}
      {props.isOpenTargetScoreModal && (
        <TargetScoreModal
          open={props.isOpenTargetScoreModal}
          targetScore={props.nextChase.targetScore}
          note={revisedTargetText(props.nextChase)}
          teamName={props.teams[1]}
          onRain={props.onRainAtBreak}
          onUndo={props.onUndoLastBall}
          handleSubmit={() => {
            props.onBeginChase();
            props.onCloseTargetScoreModal();
          }}
        />
      )}
      {props.isOpenMatchWinnerModal && (
        <MatchWinnerModal
          open={props.isOpenMatchWinnerModal}
          teamName={props.winningTeam}
          resultText={props.winningResultText}
          playerOfTheMatch={props.playerOfTheMatch}
          onUndo={props.onUndoLastBall}
          endsHere={props.endsHere}
          test={props.test}
          handleSubmit={async () => {
            const finalizeResult = await props.onFinalizeMatch?.(
              props.winningTeam,
            );
            if (finalizeResult === false) return;
            const tempTeams = [...props.teamsArr];
            const superOverNext = props.winningTeam === "Tied" && !props.endsHere;
            if (superOverNext) {
              props.resetAllState({
                resetTargetScore: 0,
                resetTargetOvers: 1,
                resetMatchLengthMode: "overs",
                resetTotalBalls: 6,
                resetTeamNames: [tempTeams[1], tempTeams[0]],
                // onFinalizeMatch just froze the regulation (or previous
                // super over) snapshot for this tie — keep it so the super
                // over about to start is treated as a continuation of the
                // same game, not a fresh match.
                preserveSuperOverContext: true,
                // Same as the innings-1 -> innings-2 transition: teams and
                // overs are already decided (it's a super over, not a new
                // match), so go straight to picking fresh openers instead
                // of silently carrying over whichever batsmen/bowler were
                // active at the end of the previous innings -- which is
                // what happened before, since this call used to omit
                // promptForOpeners entirely.
                promptForOpeners: true,
              });
            } else {
              props.resetAllState({
                resetTargetScore: 0,
                resetTargetOvers: 0,
                resetMatchLengthMode: "overs",
                resetTotalBalls: 0,
                resetTeamNames: hasWinner(props.winningTeam)
                  ? [
                      props.winningTeam,
                      tempTeams.find((t) => t !== props.winningTeam) || "",
                    ]
                  : tempTeams,
              });
              props.setTeamNameModalOpen(false);
            }
            props.onCloseMatchWinnerModal();
          }}
        />
      )}
      {props.isOpenHistoryModal && (
        <HistoryModal
          open={props.isOpenHistoryModal}
          earlier={props.earlierInnings}
          handleClose={props.onCloseHistoryModal}
          teams={props.teams}
          recentEventsByTeams={props.recentEventsByTeams}
          resultText={props.winningResultText}
          onEditShot={props.onEditShot}
        />
      )}
    </>
  );
};

const CricketScorer: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const isPrerenderUserAgent =
    typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";
  const singlePlayerModeEnabled =
    getStoredAppPreferences().singlePlayerModeEnabled;
  // Created per component instance (not at module scope) so that the app's
  // idle-time route preloader -- which imports this module's code ahead of
  // time to warm the JS chunk -- can no longer open a socket connection
  // just by loading the file. A real connection now only happens once this
  // component actually mounts, and it's closed again on unmount.
  const webSocketService = useMemo(() => new WebSocketService(), []);
  useEffect(() => {
    return () => {
      webSocketService.close();
    };
  }, [webSocketService]);
  const [isLoading, setIsLoading] = useState(webSocketService.isLoading());
  const [isPlayerPreferencesOnlyFlow, setPlayerPreferencesOnlyFlow] =
    useState(false);
  const [score, setScore] = useState(defaultState.score);
  const [targetScore, setTargetScore] = useState(defaultState.targetScore);
  const [wickets, setWickets] = useState(defaultState.wickets);
  const [currentOver, setCurrentOver] = useState(defaultState.currentOver);
  const [currentBallOfOver, setCurrentBallOfOver] = useState(
    defaultState.currentBallOfOver,
  );
  const [targetOvers, setTargetOvers] = useState(defaultState.targetOvers);
  const [matchLengthMode, setMatchLengthMode] = useState<MatchLengthMode>(
    defaultState.matchLengthMode,
  );
  const [totalBalls, setTotalBalls] = useState(defaultState.totalBalls);
  // Set once rain makes the match shorter (utils/rainMath.ts).
  const [rain, setRain] = useState<RainState | undefined>(undefined);
  const [isRainOpen, setRainOpen] = useState(false);
  /** Set in a Test match only (utils/testMatch.ts). */
  const [test, setTest] = useState<TestState | undefined>(undefined);
  const [testMenuOpen, setTestMenuOpen] = useState(false);
  /** The scorer is about to declare. */
  const [declaring, setDeclaring] = useState(false);
  // An admin's dummy match (utils/dummyMatch.ts): never saved, listed or announced.
  const [dummy, setDummyState] = useState(false);
  const dummyRef = useRef(false);
  const setDummy = useCallback((on: boolean) => {
    dummyRef.current = on;
    setDummyState(on);
  }, []);
  const [dummyPlaying, setDummyPlaying] = useState(false);
  // Balls scored faster than they can be bowled.
  const [paceGuard] = useState(createPaceGuard);
  const [paceStep, setPaceStep] = useState<PaceStep | "mistake" | null>(null);
  const dummyMeterRef = useRef<DummyMeter>({ live: 0, liveLast: 0, saves: 0, saveLast: 0 });
  const [restartOpen, setRestartOpen] = useState(false);
  /** Scorecard: the first innings of both teams (0) or the second (1). */
  const [cardHalf, setCardHalf] = useState(1);
  const [teams, setTeams] = useState<string[]>(defaultState.teams);
  const [playerRosterByTeam, setPlayerRosterByTeam] =
    useState<PlayerRosterByTeam>({});
  const [activePlayers, setActivePlayers] = useState({
    striker: "",
    nonStriker: "",
    bowler: "",
  });
  // Bowler confirmations (opening bowler, each "Select Next Bowler" Confirm):
  // sent with the score so the stream overlay's bowler card follows the
  // scorer's pick, not a bowler filled in automatically.
  const [bowlerPick, setBowlerPick] = useState(0);
  // Optional shot directions (wagon wheel): after a scoring shot the scorer
  // taps where the ball went. `pendingShot` points at the ball just scored.
  const [shotTracking, setShotTracking] = useState(false);
  const [ballType, setBallType] = useState<ScoreState["ballType"]>(undefined);
  // Without player names: the wickets that end each team's innings.
  const [allOutAt, setAllOutAt] = useState<ScoreState["allOutAt"]>(undefined);
  const [toss, setToss] = useState<ScoreState["toss"]>(undefined);
  const [pendingShot, setPendingShot] = useState<{
    event: BallEvent;
    team: string;
    runs: number;
    batter?: string;
  } | null>(null);
  const [leftHandedBatters, setLeftHandedBatters] = useState<Record<string, boolean>>({});
  // Batting hands from linked player profiles, keyed "team|player" (lower case).
  const [profileHands, setProfileHands] = useState<Record<string, boolean>>({});
  // A ball picked in the history to set or change its shot direction.
  const [editingShot, setEditingShot] = useState<{
    event: BallEvent;
    team: string;
    over: number;
    ball: number;
  } | null>(null);
  const [openingPlayersSelection, setOpeningPlayersSelection] = useState({
    striker: "",
    nonStriker: "",
    bowler: "",
  });
  const [playerPreferencesTrigger, setPlayerPreferencesTrigger] = useState(0);
  const [pendingWicketEvent, setPendingWicketEvent] = useState<{
    value: number;
    extra_type?: "no-ball-extra";
    forcedWicketType?: WicketType;
    lockWicketType?: boolean;
  } | null>(null);
  // Batters retired hurt (not out), per batting team.
  const [retiredByTeam, setRetiredByTeam] = useState<RetiredByTeam>({});
  const [pendingNextOverState, setPendingNextOverState] = useState<{
    striker: string;
    nonStriker: string;
    previousBowler: string;
  } | null>(null);
  const [isManualBowlerChange, setIsManualBowlerChange] = useState(false);
  const [teamNameModalOpen, setTeamNameModalOpen] = useState(false);
  /** The friendly match just finished, while its result is shown. */
  const [finished, setFinished] = useState<CompletedMatchRecord | null>(null);
  // "Show on stream": cards for the live-stream overlay (see StreamOverlay).
  const [streamControlsOpen, setStreamControlsOpen] = useState(false);
  const [streamTheme, setStreamTheme] = useState(loadStreamTheme);
  const [streamBar, setStreamBar] = useState(loadStreamBar);
  // Tell the live server which signed-in account is scoring: only that
  // account (on any device) can get this match's private overlay link.
  // Re-sent after reconnects, and when the user signs in or out.
  useEffect(() => {
    const sendAuth = () =>
      webSocketService.sendOnEveryConnect(SocketIOClientEvents.SOCKET_AUTH, AuthService.getToken() || "");
    sendAuth();
    return AuthService.subscribe(sendAuth);
  }, [webSocketService]);
  const [playerRosterEnabled, setPlayerRosterEnabled] = useState(true);
  const [winningTeam, setWinningTeam] = useState<string>(
    defaultState.winningTeam,
  );
  const [remainingBalls, setRemainingBalls] = useState(
    defaultState.remainingBalls,
  );

  const [recentEvents, setRecentEvents] = useState<{
    [key: number]: BallEvent[];
  }>({});
  const [recentEventsByTeams, setRecentEventsByTeams] = useState<{
    [team: string]: {
      [key: number]: BallEvent[];
    };
  }>({});
  const [isStateHydrated, setIsStateHydrated] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{
    open: boolean;
    severity: "success" | "error" | "info";
    message: string;
  }>({ open: false, severity: "success", message: "" });
  const [tournamentContext, setTournamentContext] =
    useState<TournamentScorerSetup | null>(null);
  const hasRosteredMode = playerRosterEnabled;

  // "By balls" matches use a shorter 5-ball over instead of the standard 6,
  // so bowlers rotate every 5 balls and figures line up with that unit.
  const ballsPerOver = getBallsPerOver(matchLengthMode);

  // Legal deliveries bowled so far in the current innings. currentOver only
  // increments on a completed over, so for a "by balls" match whose total
  // isn't a multiple of the over length (e.g. 27 balls with 5-ball overs),
  // the innings can end mid-over — comparing this to totalBalls (rather than
  // requiring currentOver to equal a whole-over target) is what makes that
  // work.
  const ballsBowledThisInnings = currentOver * ballsPerOver + currentBallOfOver;
  const isInningsBallsComplete =
    totalBalls > 0 && ballsBowledThisInnings >= totalBalls;

  const mergedEventsByTeam = useMemo(() => {
    const battingTeam = targetScore ? teams[1] : teams[0];
    return {
      ...recentEventsByTeams,
      ...(battingTeam
        ? {
            [battingTeam]: recentEvents,
          }
        : {}),
    };
  }, [recentEventsByTeams, recentEvents, teams, targetScore]);

  const playerScorecardByTeam = useMemo(
    () =>
      buildScorecardsFromEvents(teams, playerRosterByTeam, mergedEventsByTeam, retiredByTeam),
    [teams, playerRosterByTeam, mergedEventsByTeam, retiredByTeam],
  );

  const getMatchSnapshot = useCallback(
    (): ScoreState => ({
      score,
      targetScore,
      wickets,
      currentOver,
      currentBallOfOver,
      targetOvers,
      matchLengthMode,
      totalBalls,
      teams,
      remainingBalls,
      recentEvents,
      recentEventsByTeams: mergedEventsByTeam,
      winningTeam,
      playerRosterByTeam,
      playerScorecardByTeam,
      activePlayers,
      retiredByTeam,
      bowlerPick,
      ...(shotTracking ? { shotTracking: true } : {}),
      ...(ballType ? { ballType } : {}),
      ...(allOutAt ? { allOutAt } : {}),
      // Not the last match's toss while a new one is being set up.
      ...(toss && targetOvers ? { toss } : {}),
      ...(rain ? { rain } : {}),
      ...(test ? { test } : {}),
    }),
    [
      score,
      targetScore,
      wickets,
      currentOver,
      currentBallOfOver,
      targetOvers,
      matchLengthMode,
      totalBalls,
      teams,
      remainingBalls,
      recentEvents,
      mergedEventsByTeam,
      winningTeam,
      playerRosterByTeam,
      playerScorecardByTeam,
      activePlayers,
      retiredByTeam,
      bowlerPick,
      shotTracking,
      ballType,
      allOutAt,
      toss,
      rain,
      test,
    ],
  );
  /** What a Test match is worked out from. */
  const testNow = useMemo(
    () => (test ? { teams, targetScore, recentEventsByTeams: mergedEventsByTeam, playerRosterByTeam, winningTeam, test } : null),
    [test, teams, targetScore, mergedEventsByTeam, playerRosterByTeam, winningTeam],
  );

  // Tie -> Super Over bookkeeping: when the regulation match ends tied we
  // freeze its snapshot here instead of saving/finalizing anything, so the
  // super over that follows is treated as a continuation of this same game
  // rather than a brand new match. `tiedSuperOversRef` collects any earlier
  // super over(s) that themselves ended tied, in the (rare) case it takes
  // more than one to produce a winner. Both are cleared once the match is
  // genuinely finalized (a real winner) or the scorer is reset for an
  // unrelated new match.
  const regulationSnapshotRef = useRef<ScoreState | null>(null);
  const tiedSuperOversRef = useRef<SuperOverPhase[]>([]);
  // What live viewers need to show the whole match during (and after) a
  // super over: the regulation match and any earlier tied super overs. Kept
  // after the result too, until the scorer resets or starts a new match.
  const superOverBroadcastRef = useRef<SuperOverContext | null>(null);
  // True from the moment the regulation match (or a subsequent super over)
  // ends tied until the match is genuinely decided or reset. Used to (a)
  // preserve the frozen snapshot across the internal resets a super over
  // needs, and (b) phrase the final result as "Match tied — X won the
  // Super Over" instead of a plain runs/wickets margin over a 1-over chase.
  const [isTieBreakerActive, setIsTieBreakerActive] = useState(false);
  const [isChangeOversModalOpen, setChangeOversModalOpen] = useState(false);
  const [isChangeBattersOpen, setChangeBattersOpen] = useState(false);
  const [isChangeBowlerOpen, setChangeBowlerOpen] = useState(false);
  // Match length can only be changed while the first innings is running:
  // a match is set up, no target has been set yet (targetScore is only set
  // once innings 2 starts), the game isn't decided, and we're not in a
  // fixed-length super over.
  const canChangeOvers =
    targetOvers > 0 && !targetScore && !winningTeam && !isTieBreakerActive && !rain && !test;
  const canUseRain = targetOvers > 0 && !winningTeam && !isTieBreakerActive && !test;

  const toSuperOverPhase = useCallback(
    (snapshot: ScoreState, winner: string): SuperOverPhase => ({
      teams: snapshot.teams,
      score: snapshot.score,
      targetScore: snapshot.targetScore,
      wickets: snapshot.wickets,
      matchLengthMode: snapshot.matchLengthMode,
      totalBalls: snapshot.totalBalls,
      remainingBalls: snapshot.remainingBalls,
      recentEvents: snapshot.recentEvents,
      recentEventsByTeams: snapshot.recentEventsByTeams,
      playerRosterByTeam: snapshot.playerRosterByTeam,
      playerScorecardByTeam: snapshot.playerScorecardByTeam,
      activePlayers: snapshot.activePlayers,
      winningTeam: winner,
    }),
    [],
  );

  const clearSuperOverContext = useCallback(() => {
    regulationSnapshotRef.current = null;
    tiedSuperOversRef.current = [];
    setIsTieBreakerActive(false);
  }, []);

  // Same merge `onFinalizeMatch` does once a real winner is known (frozen
  // regulation snapshot + every super over so far), but usable *while* a
  // super over is still being played (winningTeam is "" until it's
  // decided). Without this, a save that fires mid-super-over -- the
  // periodic autosave below is the one that does -- would report only
  // this phase's tiny live score as "the match", overwriting the saved
  // record until the tie is finally resolved and the real merge runs.
  const getFullMatchSnapshot = useCallback((): ScoreState => {
    const live = getMatchSnapshot();
    if (!isTieBreakerActive || !regulationSnapshotRef.current) {
      return live;
    }
    return {
      ...(regulationSnapshotRef.current as ScoreState),
      superOvers: [
        ...tiedSuperOversRef.current,
        toSuperOverPhase(live, live.winningTeam || ""),
      ],
    };
  }, [getMatchSnapshot, isTieBreakerActive, toSuperOverPhase]);

  const winningResultText = useMemo(() => {
    if (!winningTeam) return "";
    if (isTieBreakerActive && regulationSnapshotRef.current) {
      // The regulation match already ended tied and we're now inside (or
      // just finished) a super over — describe the result against the
      // frozen regulation snapshot plus this phase, instead of treating
      // the tiny super-over score as if it were the whole match.
      const superOversSoFar =
        winningTeam === "Tied"
          ? tiedSuperOversRef.current
          : [
              ...tiedSuperOversRef.current,
              toSuperOverPhase(getMatchSnapshot(), winningTeam),
            ];
      return getWinningSummaryFromSnapshot(
        { ...regulationSnapshotRef.current, superOvers: superOversSoFar },
        winningTeam,
      ).resultText;
    }
    return getWinningSummaryFromSnapshot(getMatchSnapshot(), winningTeam)
      .resultText;
  }, [getMatchSnapshot, isTieBreakerActive, toSuperOverPhase, winningTeam]);
  // Share modal state (must be inside component)
  const [isShareModalOpen, setShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  /** The share sheet in New match: open, for these teams. */
  const [earlyShareTeams, setEarlyShareTeams] = useState<[string, string] | null>(null);
  const [isLeaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const isMatchInProgress = score > 0 || wickets > 0 || targetOvers > 0;
  // Web: warn before a refresh / tab close would throw the match away.
  useEffect(() => {
    if (!isMatchInProgress) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isMatchInProgress]);
  // App: the hardware/gesture back button asks (see App.tsx) instead of
  // silently leaving the match.
  useEffect(() => {
    const onLeaveRequest = (event: Event) => {
      if (!isMatchInProgress) return;
      event.preventDefault();
      setLeaveConfirmOpen(true);
    };
    window.addEventListener("app:request-leave-game", onLeaveRequest);
    return () =>
      window.removeEventListener("app:request-leave-game", onLeaveRequest);
  }, [isMatchInProgress]);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resumeMatchId = searchParams.get("resume");
  const resumeTournamentId = searchParams.get("tournamentId");
  const tournamentSetupId = searchParams.get("tournamentSetup");
  // A live match this phone took over (/score-here), under its own code.
  const handoffCode = searchParams.get("handoff");
  // An admin's dummy match: made here, so it also survives a page reload (it starts again).
  const dummyKind = dummyKindOf(searchParams.get("dummy"));
  // Tournament matches broadcast under their permanent watch code (so a link
  // the organizer shared keeps working whenever the match is scored or
  // resumed); casual matches get a fresh random code as before.
  const initialGameId = useMemo(() => {
    if (handoffCode) return handoffCode;
    const tournamentMatchId = tournamentSetupId || (resumeTournamentId ? resumeMatchId : null);
    if (tournamentMatchId) {
      try {
        const setup = JSON.parse(
          sessionStorage.getItem(TOURNAMENT_SCORER_SETUP_KEY) || "null",
        ) as { tournamentMatchId?: string; liveCode?: string } | null;
        if (
          setup?.tournamentMatchId === tournamentMatchId &&
          setup.liveCode &&
          /^T[A-Z0-9]{6}$/.test(setup.liveCode)
        ) {
          return setup.liveCode;
        }
      } catch {
        // no setup: fall back to a random code
      }
    }
    // A link shared before the match stays the same after a refresh.
    if (!dummyKind && !resumeMatchId && earlyLink()) return earlyLink();
    return newGameCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Normally fixed for the lifetime of this scoring screen. One exception: a
  // tournament match resumed without its setup in sessionStorage (from Match
  // History, or after the app was closed) starts on a random code; once the
  // resume flow learns the match's permanent watch code it switches to it
  // (see loadTournamentResume), so viewers of the tournament link get every
  // ball instead of only the end-of-over saves. Changing it ends the old code
  // (GAME_END) and joins the new one via the effect below.
  const [gameId, setGameId] = useState(initialGameId);
  const savedMatchClientIdRef = useRef(initialGameId);
  const lastRainSavedRef = useRef("null");
  const lastTestSavedRef = useRef("");
  const lastAutoSavedOverRef = useRef("");
  const hasSentGameEndRef = useRef(false);
  // "Share link" in New match, before the match has started.
  const [linkShared, setLinkShared] = useState(() => earlyLink() === initialGameId);
  const [preMatchDraft, setPreMatchDraft] = useState<PreMatchDraft | null>(null);
  // The code whose link went out early, also once the match is under way.
  const earlyCodeRef = useRef(linkShared ? initialGameId : "");

  // Another phone scores this match now: this one stops sending and saving.
  const [moveOpen, setMoveOpen] = useState(false);
  const [movedReason, setMovedReason] = useState<MovedReason | null>(null);
  useEffect(() => {
    const onMoved = (raw: unknown) => {
      try {
        const p = (typeof raw === "string" ? JSON.parse(raw) : raw) as { gameId?: string; reason?: MovedReason };
        if (p?.gameId !== gameId) return;
        setMoveOpen(false);
        // Handed over from here: keep saying so if a late update is refused too.
        setMovedReason((prev) => prev ?? (p.reason === "moved" ? "moved" : "busy"));
      } catch {
        // ignore a malformed message
      }
    };
    webSocketService.startListening(SocketIOServerEvents.SCORER_MOVED, onMoved);
    return () => webSocketService.stopListening(SocketIOServerEvents.SCORER_MOVED, onMoved);
  }, [gameId, webSocketService]);

  // The tournament's sponsors, asked for when "Show on stream" opens.
  const [streamSponsors, setStreamSponsors] = useState<Sponsor[] | undefined>(undefined);
  const sponsorCode = streamControlsOpen && /^T[A-Z0-9]{6}$/.test(gameId) ? gameId : "";
  useEffect(() => {
    if (!sponsorCode) return undefined;
    let cancelled = false;
    fetch(`${API_ROOT_URL}/api/v1/live/${sponsorCode}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled && Array.isArray(body?.match?.sponsors)) setStreamSponsors(readSponsors(body.match.sponsors));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sponsorCode]);

  const sendGameEndOnce = useCallback(() => {
    if (!gameId || hasSentGameEndRef.current) return;
    hasSentGameEndRef.current = true;
    webSocketService.send(SocketIOClientEvents.GAME_END, gameId);
  }, [gameId, webSocketService]);

  useEffect(() => {
    if (!gameId) return;
    hasSentGameEndRef.current = false;
    // Poll the (spectator-broadcast) socket's connect status regardless of
    // whether we're resuming a match -- this used to be skipped whenever
    // resumeMatchId was set, which meant isLoading (seeded `true` by
    // WebSocketService's constructor) never got a chance to flip back to
    // `false` for a resumed match, leaving the full-screen LoadingOverlay
    // stuck up forever on top of the Select Opening Players popup.
    //
    // `settled` latches once we've stopped waiting (either the socket
    // actually resolved, or the failsafe below gave up on it) and tears
    // down the interval right then. Without that latch, a socket stuck in
    // an endless reconnect loop (e.g. transport blocked by the network)
    // keeps reporting isLoading() === true on every 200ms tick forever,
    // which re-opens the full-screen overlay the instant after the
    // failsafe's one-time setIsLoading(false) closes it -- exactly what
    // trapped the Select Opening Players popup behind a spinner that never
    // actually went away.
    let settled = false;
    const interval = setInterval(() => {
      if (settled) return;
      const stillLoading = webSocketService.isLoading();
      setIsLoading(stillLoading);
      if (!stillLoading) {
        settled = true;
        clearInterval(interval);
      }
    }, 200);
    // Safety net: live score broadcasting to spectators is best-effort and
    // nothing about actually scoring the match depends on this socket being
    // connected, so a slow/blocked connection (flaky mobile data, a network
    // that blocks the websocket upgrade, etc) should never be able to trap
    // the user behind the loading overlay indefinitely.
    const failsafeTimeout = setTimeout(() => {
      settled = true;
      clearInterval(interval);
      setIsLoading(false);
    }, 4000);
    // Re-joined automatically after a reconnect so live viewers keep
    // getting this scorer's updates.
    webSocketService.sendOnEveryConnect(SocketIOClientEvents.GAME_JOIN, gameId);
    return () => {
      sendGameEndOnce();
      clearInterval(interval);
      clearTimeout(failsafeTimeout);
    };
  }, [gameId, sendGameEndOnce, webSocketService]);

  useEffect(() => {
    if (isPrerenderUserAgent) {
      return;
    }
    if (!isStateHydrated) {
      return;
    }
    if (!winningTeam && !resumeTournamentId && !handoffCode) {
      // First the result (MatchOverDialog), then the next match.
      setTeamNameModalOpen(targetOvers === 0 && !finished);
    }
  }, [finished, isPrerenderUserAgent, isStateHydrated, targetOvers, winningTeam, resumeTournamentId, handoffCode]);

  const onLeavePage = useCallback(
    (event: string) => {
      // Opening WhatsApp to send the link, or a refresh, must not end a match
      // people are waiting for. If the phone really is gone, the server ends it.
      if (earlyCodeRef.current === gameId && (event === "refresh/tab-close" || event === "page-hide")) return;
      sendGameEndOnce();
    },
    [gameId, sendGameEndOnce],
  );
  useNavigationEvents({
    onLeavePage,
    shouldPrompt: score > 0 || wickets > 0 || targetOvers > 0,
    confirmationMessage:
      "You have unsaved changes. Are you sure you want to leave?",
  });

  const { isOpen, onClose, onOpen } = useDisclosure();
  const {
    isOpen: isOpenNoBallModal,
    onClose: onCloseNoBallModal,
    onOpen: onOpenNoBallModal,
  } = useDisclosure();

  const {
    isOpen: isOpenResetScoreModal,
    onClose: onCloseResetScoreModal,
    onOpen: onOpenResetScoreModal,
  } = useDisclosure();

  const {
    isOpen: isOpenTargetScoreModal,
    onClose: onCloseTargetScoreModal,
    onOpen: onOpenTargetScoreModal,
  } = useDisclosure();

  const {
    isOpen: isOpenMatchWinnerModal,
    onClose: onCloseMatchWinnerModal,
    onOpen: onOpenMatchWinnerModal,
  } = useDisclosure();

  const {
    isOpen: isOpenHistoryModal,
    onClose: onCloseHistoryModal,
    onOpen: onOpenHistoryModal,
  } = useDisclosure();
  const {
    isOpen: isOpenPlayerScorecardModal,
    onClose: onClosePlayerScorecardModal,
    onOpen: onOpenPlayerScorecardModal,
  } = useDisclosure();
  const {
    isOpen: isOpenOpeningPlayersModal,
    onClose: onCloseOpeningPlayersModal,
    onOpen: onOpenOpeningPlayersModal,
  } = useDisclosure();
  const {
    isOpen: isOpenWicketDetailsModal,
    onClose: onCloseWicketDetailsModal,
    onOpen: onOpenWicketDetailsModal,
  } = useDisclosure();
  const {
    isOpen: isOpenNextBowlerModal,
    onClose: onCloseNextBowlerModal,
    onOpen: onOpenNextBowlerModal,
  } = useDisclosure();

  const battingTeam = targetScore ? teams[1] : teams[0];
  const bowlingTeam = targetScore ? teams[0] : teams[1];
  const battingPlayers = useMemo(
    () => playerRosterByTeam[battingTeam] ?? [],
    [playerRosterByTeam, battingTeam],
  );
  const bowlingPlayers = useMemo(
    () => playerRosterByTeam[bowlingTeam] ?? [],
    [playerRosterByTeam, bowlingTeam],
  );
  const inningAllOutWickets = useMemo(
    () =>
      hasRosteredMode
        ? Math.max(
            1,
            singlePlayerModeEnabled
              ? battingPlayers.length
              : battingPlayers.length - 1,
          )
        : allOutAt?.[battingTeam] ?? DEFAULT_ALL_OUT,
    [hasRosteredMode, battingPlayers.length, singlePlayerModeEnabled, allOutAt, battingTeam],
  );
  const isAllOut = useMemo(
    () => targetOvers > 0 && wickets >= inningAllOutWickets,
    [targetOvers, wickets, inningAllOutWickets],
  );
  const availableIncomingBatters = useMemo(() => {
    const unavailable = new Set([
      activePlayers.striker,
      activePlayers.nonStriker,
    ]);
    return battingPlayers.filter(
      (name) =>
        !unavailable.has(name) &&
        !playerScorecardByTeam[battingTeam]?.batting?.[name]?.out,
    );
  }, [
    battingPlayers,
    activePlayers.striker,
    activePlayers.nonStriker,
    battingTeam,
    playerScorecardByTeam,
  ]);

  const currentStrikerStats = useMemo(() => {
    if (!battingTeam || !activePlayers.striker) return undefined;
    const stats =
      playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.striker];
    return {
      name: activePlayers.striker,
      runs: stats?.runs ?? 0,
      balls: stats?.balls ?? 0,
      fours: stats?.fours ?? 0,
      sixes: stats?.sixes ?? 0,
    };
  }, [battingTeam, activePlayers.striker, playerScorecardByTeam]);

  const currentNonStrikerStats = useMemo(() => {
    if (!battingTeam || !activePlayers.nonStriker) return undefined;
    const stats =
      playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.nonStriker];
    return {
      name: activePlayers.nonStriker,
      runs: stats?.runs ?? 0,
      balls: stats?.balls ?? 0,
      fours: stats?.fours ?? 0,
      sixes: stats?.sixes ?? 0,
    };
  }, [battingTeam, activePlayers.nonStriker, playerScorecardByTeam]);

  const currentBowlerStats = useMemo(() => {
    if (!bowlingTeam || !activePlayers.bowler) return undefined;
    const stats =
      playerScorecardByTeam[bowlingTeam]?.bowling?.[activePlayers.bowler];
    return {
      name: activePlayers.bowler,
      balls: stats?.balls ?? 0,
      runsConceded: stats?.runsConceded ?? 0,
      wickets: stats?.wickets ?? 0,
    };
  }, [bowlingTeam, activePlayers.bowler, playerScorecardByTeam]);
  // Live stand between the two batters at the crease (rostered mode only).
  // Derived from the same ball-by-ball log as the scorecard, so it is always
  // in step with undo and with what live viewers see.
  const currentPartnership = useMemo(
    (): LivePartnership | undefined =>
      hasRosteredMode && battingTeam
        ? getLivePartnership(
            mergedEventsByTeam[battingTeam],
            battingTeam,
            bowlingTeam ?? "",
            ballsPerOver,
            activePlayers.striker,
            activePlayers.nonStriker,
          )
        : undefined,
    [hasRosteredMode, battingTeam, bowlingTeam, activePlayers, mergedEventsByTeam, ballsPerOver],
  );

  const previousOverBowler = useMemo(() => {
    if (currentOver <= 0) return "";
    const previousOverEvents = recentEvents[currentOver - 1] ?? [];
    return previousOverEvents.find((event) => event.bowler)?.bowler ?? "";
  }, [currentOver, recentEvents]);

  useEffect(() => {
    if (!battingTeam) return;
    setRecentEventsByTeams((prev) => ({
      ...prev,
      [battingTeam]: recentEvents,
    }));
  }, [battingTeam, recentEvents]);

  const sanitizeActivePlayers = useCallback(
    (selection: { striker: string; nonStriker: string; bowler: string }) => {
      const isValidBatter = (name: string) => battingPlayers.includes(name);
      const striker = isValidBatter(selection.striker)
        ? selection.striker
        : (battingPlayers[0] ?? "");
      const nonStrikerCandidate = isValidBatter(selection.nonStriker)
        ? selection.nonStriker
        : (battingPlayers.find((p) => p !== striker) ?? "");
      const nonStriker =
        nonStrikerCandidate && nonStrikerCandidate !== striker
          ? nonStrikerCandidate
          : (battingPlayers.find((p) => p !== striker) ?? "");
      const bowler = bowlingPlayers.includes(selection.bowler)
        ? selection.bowler
        : (bowlingPlayers[0] ?? "");
      return { striker, nonStriker, bowler };
    },
    [battingPlayers, bowlingPlayers],
  );

  const initializeActivePlayers = useCallback(
    (
      nextTargetScore: number,
      nextTeams: string[],
      roster: PlayerRosterByTeam,
    ) => {
      const nextBattingTeam = nextTargetScore > 0 ? nextTeams[1] : nextTeams[0];
      const nextBowlingTeam = nextTargetScore > 0 ? nextTeams[0] : nextTeams[1];
      const nextBattingPlayers = roster[nextBattingTeam] ?? [];
      const nextBowlingPlayers = roster[nextBowlingTeam] ?? [];
      setActivePlayers({
        striker: nextBattingPlayers[0] ?? "",
        nonStriker: nextBattingPlayers[1] ?? nextBattingPlayers[0] ?? "",
        bowler: nextBowlingPlayers[0] ?? "",
      });
    },
    [],
  );

  const promptOpeningPlayers = useCallback(
    () => {
      // Nobody is filled in: a guess here ends up in the scorecard.
      setOpeningPlayersSelection({ striker: "", nonStriker: "", bowler: "" });
      onOpenOpeningPlayersModal();
    },
    [onOpenOpeningPlayersModal],
  );

  useEffect(() => {
    if (isOpenOpeningPlayersModal) return;
    if (!battingTeam || !bowlingTeam) return;
    const isSingleBatterState =
      singlePlayerModeEnabled &&
      wickets >= Math.max(1, battingPlayers.length - 1);
    const nextStriker =
      battingPlayers.includes(activePlayers.striker) && activePlayers.striker
        ? activePlayers.striker
        : (battingPlayers[0] ?? "");
    const nextNonStriker = isSingleBatterState
      ? ""
      : battingPlayers.includes(activePlayers.nonStriker) &&
          activePlayers.nonStriker
        ? activePlayers.nonStriker
        : (battingPlayers.find((p) => p !== nextStriker) ?? "");
    // While "Select Next Bowler" is open the bowler stays empty: filling in
    // the first name here would show (and broadcast) a bowler nobody picked.
    const nextBowler = isOpenNextBowlerModal
      ? activePlayers.bowler
      : bowlingPlayers.includes(activePlayers.bowler) && activePlayers.bowler
        ? activePlayers.bowler
        : (bowlingPlayers[0] ?? "");
    if (
      nextStriker !== activePlayers.striker ||
      nextNonStriker !== activePlayers.nonStriker ||
      nextBowler !== activePlayers.bowler
    ) {
      setActivePlayers({
        striker: nextStriker,
        nonStriker: nextNonStriker,
        bowler: nextBowler,
      });
    }
  }, [
    activePlayers.bowler,
    activePlayers.nonStriker,
    activePlayers.striker,
    battingPlayers,
    bowlingPlayers,
    battingTeam,
    bowlingTeam,
    isOpenOpeningPlayersModal,
    isOpenNextBowlerModal,
    singlePlayerModeEnabled,
    wickets,
  ]);

  const canRemovePlayer = useCallback(
    (team: string, player: string) => {
      const battingStats = playerScorecardByTeam[team]?.batting?.[player];
      const bowlingStats = playerScorecardByTeam[team]?.bowling?.[player];
      const hasPlayed =
        (battingStats?.balls ?? 0) > 0 || (bowlingStats?.balls ?? 0) > 0;
      const isActive =
        activePlayers.striker === player ||
        activePlayers.nonStriker === player ||
        activePlayers.bowler === player;
      return !hasPlayed && !isActive;
    },
    [activePlayers, playerScorecardByTeam],
  );

  const addPlayer = useCallback((team: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlayerRosterByTeam((prev) => {
      const current = prev[team] ?? [];
      if (current.includes(trimmed)) return prev;
      const next = { ...prev, [team]: [...current, trimmed] };
      if (dummyRef.current) return next;
      const map = getSavedPlayersMap();
      map[team] = next[team];
      localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(map));
      if (AuthService.isLoggedIn()) {
        PlayerMatchService.savePlayers(next).catch(() => {
          // Player stays in the current match; backend sync can retry later.
        });
      }
      return next;
    });
  }, []);

  const removePlayer = useCallback(
    (team: string, name: string) => {
      if (!canRemovePlayer(team, name)) return;
      setPlayerRosterByTeam((prev) => {
        const current = prev[team] ?? [];
        const nextPlayers = current.filter((p) => p !== name);
        if (nextPlayers.length < 2) return prev;
        const next = { ...prev, [team]: nextPlayers };
        if (dummyRef.current) return next;
        const map = getSavedPlayersMap();
        map[team] = nextPlayers;
        localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(map));
        if (AuthService.isLoggedIn()) {
          PlayerMatchService.savePlayers(next).catch(() => {
            // Player stays removed locally; backend sync can retry later.
          });
        }
        return next;
      });
    },
    [canRemovePlayer],
  );

  useEffect(() => {
    if (isInningsBallsComplete && !targetScore) {
      // First innings' ball limit reached (whole overs for "by overs"
      // matches, or the exact ball count for "by balls" matches).
      // Show target score modal
      onOpenTargetScoreModal();
    }
  }, [isInningsBallsComplete, onOpenTargetScoreModal, targetScore]);

  // Test match: won, lost or tied. All out opens the innings break (testBreak below).
  useEffect(() => {
    if (!testNow || testNow.winningTeam) return;
    const outcome = testOutcome(testNow, isAllOut);
    if (!outcome) return;
    setWinningTeam(outcome);
    onOpenMatchWinnerModal();
  }, [testNow, isAllOut, onOpenMatchWinnerModal]);

  useEffect(() => {
    if (test) return;
    if (targetScore) {
      if (score >= targetScore) {
        setWinningTeam(teams[1]);
        onOpenMatchWinnerModal();
      } else if (remainingBalls === 0 && score === targetScore - 1) {
        setWinningTeam("Tied");
        onOpenMatchWinnerModal();
      } else if (remainingBalls === 0 && score < targetScore) {
        setWinningTeam(teams[0]);
        onOpenMatchWinnerModal();
      }
    }
  }, [
    targetScore,
    score,
    targetOvers,
    currentOver,
    onOpenMatchWinnerModal,
    teams,
    remainingBalls,
    test,
  ]);

  useEffect(() => {
    if (!isAllOut || test) return;
    if (targetScore) {
      if (score >= targetScore) return;
      if (score === targetScore - 1) {
        setWinningTeam("Tied");
      } else {
        setWinningTeam(teams[0]);
      }
      onOpenMatchWinnerModal();
      return;
    }
    onOpenTargetScoreModal();
  }, [
    isAllOut,
    onOpenMatchWinnerModal,
    onOpenTargetScoreModal,
    score,
    targetScore,
    teams,
    test,
  ]);

  // Rain ended the match: no score decides it, so nothing above opens this.
  useEffect(() => {
    if (winningTeam === NO_RESULT || winningTeam === DRAW) onOpenMatchWinnerModal();
  }, [winningTeam, onOpenMatchWinnerModal]);

  // Guards processEvent against being run twice for a single ball. Mobile
  // webviews (this app ships Capacitor-wrapped for Android/iOS) sometimes
  // deliver a duplicate touchend/click "ghost tap" for one physical tap, and
  // both calls can land in the same React batch -- before the first call's
  // setCurrentOver/setCurrentBallOfOver updates have re-rendered this
  // component. Since `processEvent` closes over the *pre-update*
  // currentBallOfOver, a second call in that window sees the exact same
  // stale value as the first: the ball still gets appended to
  // recentEvents (so the ball-by-ball history looks right), but the
  // over-completing ball's `isOverBall` check evaluates against a
  // currentBallOfOver that hasn't advanced yet, so it can come out false
  // when it should be true and the over never rolls over -- leaving the
  // over/ball counter one ball behind what the history shows. Blocking a
  // second call until this render has actually committed (the effect
  // below flips the flag back) closes that window without changing
  // behavior for any single, real tap.
  const isProcessingBallRef = useRef(false);

  useEffect(() => {
    isProcessingBallRef.current = false;
  });

  const processEvent = (
    type: BallEvent["type"],
    value: number,
    extra_type?: "no-ball-extra" | "wide",
    options?: {
      outBatsman?: string;
      incomingBatsman?: string;
      wicketType?: WicketType;
      dismissalBy?: string;
      runOutEnd?: RunOutEnd;
    },
  ) => {
    if (isProcessingBallRef.current) {
      return;
    }
    isProcessingBallRef.current = true;
    if (!dummy) {
      if (!Object.values(recentEvents).some((list) => list.length)) paceGuard.reset(); // a new innings
      setPaceStep(paceGuard.ball(Date.now()));
    }
    // Play goes on: lunch, tea or the night is over.
    if (test?.pause) resumeTest();

    const isExtra =
      ["wide", "no-ball", "penalty"].includes(type) ||
      extra_type === "no-ball-extra" ||
      extra_type === "wide";
    const isOverBall = !isExtra && currentBallOfOver + 1 >= ballsPerOver;

    const newEvent: BallEvent = {
      type,
      extra_type,
      value,
      striker: activePlayers.striker,
      nonStriker: activePlayers.nonStriker,
      bowler: activePlayers.bowler,
      battingTeam,
      bowlingTeam,
      outBatsman: options?.outBatsman,
      wicketType: options?.wicketType,
      dismissalBy: options?.dismissalBy,
      ...(options?.runOutEnd ? { runOutEnd: options.runOutEnd } : {}),
    };
    const updatedEvents = recentEvents[currentOver] ?? [];
    const newEvents = [...updatedEvents, newEvent];
    setRecentEvents((prev) => ({ ...prev, [currentOver]: newEvents }));
    if (shotTracking && hasRosteredMode && type === "run" && value > 0) {
      setPendingShot({ event: newEvent, team: battingTeam, runs: value, batter: activePlayers.striker || undefined });
    } else {
      setPendingShot(null);
    }

    if (!isExtra) {
      if (isOverBall) {
        setCurrentOver((prev) => prev + 1);
        setCurrentBallOfOver(0);
      } else {
        setCurrentBallOfOver((prev) => prev + 1);
      }
      if (targetScore) {
        setRemainingBalls((prev) => prev - 1);
      }
    }

    if (
      ["run", "wide", "no-ball", "no-ball-extra", "bye", "leg-bye", "penalty"].includes(
        type,
      )
    ) {
      const eventValue = extra_type === "no-ball-extra" ? value + 1 : value;
      setScore((prev) => prev + eventValue);
    }
    if (type === "wicket") {
      setWickets((prev) => prev + 1);
      const wicketScoreDelta =
        extra_type === "no-ball-extra" ? value + 1 : value;
      if (wicketScoreDelta > 0) {
        setScore((prev) => prev + wicketScoreDelta);
      }
    }

    const strikeRuns =
      type === "wide" || extra_type === "wide"
        ? Math.max(0, value - 1)
        : type === "bye" || type === "leg-bye"
          ? value
          : type === "penalty"
            ? 0
        : extra_type === "no-ball-extra"
          ? value
          : value;
    let nextStriker = activePlayers.striker;
    let nextNonStriker = activePlayers.nonStriker;
    // Run out with a known end: the new batter comes in at the end where the
    // wicket was broken and the other batter is at the opposite end. That
    // already accounts for any runs/crossing, so no odd-run swap below.
    const placedByRunOutEnd =
      type === "wicket" &&
      options?.wicketType === "run-out" &&
      Boolean(options?.runOutEnd) &&
      Boolean(options?.outBatsman);

    if (placedByRunOutEnd) {
      const placed = battersAfterRunOut({
        striker: activePlayers.striker,
        nonStriker: activePlayers.nonStriker,
        outBatsman: options!.outBatsman!,
        incoming: options!.incomingBatsman,
        end: options!.runOutEnd!,
      });
      nextStriker = placed.striker;
      nextNonStriker = placed.nonStriker;
    } else if (type === "wicket" && options?.outBatsman && options?.incomingBatsman) {
      if (options.outBatsman === activePlayers.striker) {
        nextStriker = options.incomingBatsman;
      } else {
        nextNonStriker = options.incomingBatsman;
      }
    } else if (
      type === "wicket" &&
      options?.outBatsman &&
      singlePlayerModeEnabled &&
      !options?.incomingBatsman
    ) {
      if (options.outBatsman === activePlayers.striker) {
        nextStriker = activePlayers.nonStriker;
      }
      nextNonStriker = "";
      if (!nextStriker) {
        nextStriker = activePlayers.striker;
      }
    }

    if (!placedByRunOutEnd && strikeRuns % 2 === 1 && nextNonStriker) {
      const tmp = nextStriker;
      nextStriker = nextNonStriker;
      nextNonStriker = tmp;
    }

    if (isOverBall && hasRosteredMode) {
      const tmp = nextStriker;
      if (nextNonStriker) {
        nextStriker = nextNonStriker;
        nextNonStriker = tmp;
      }
      setPendingNextOverState({
        striker: nextStriker,
        nonStriker: nextNonStriker,
        previousBowler: activePlayers.bowler,
      });
      setIsManualBowlerChange(false);
      setActivePlayers({
        striker: nextStriker,
        nonStriker: nextNonStriker,
        bowler: "",
      });
      onOpenNextBowlerModal();
    } else {
      setActivePlayers((prev) => ({
        ...prev,
        striker: nextStriker,
        nonStriker: nextNonStriker,
      }));
    }
  };

  // A retired-hurt batter who comes back in is no longer "retired".
  useEffect(() => {
    if (!battingTeam) return;
    const list = retiredByTeam[battingTeam] ?? [];
    if (!list.length) return;
    const back = list.filter((name) => name === activePlayers.striker || name === activePlayers.nonStriker);
    if (!back.length) return;
    setRetiredByTeam((prev) => ({
      ...prev,
      [battingTeam]: (prev[battingTeam] ?? []).filter((name) => !back.includes(name)),
    }));
  }, [activePlayers.striker, activePlayers.nonStriker, battingTeam, retiredByTeam]);

  /** Retired hurt: not a ball and not a wicket, just a change of batter. */
  const retireBatter = (retiring: string, incoming?: string) => {
    if (!battingTeam || !retiring) return;
    const wasStriker = retiring === activePlayers.striker;
    const other = wasStriker ? activePlayers.nonStriker : activePlayers.striker;
    setRetiredByTeam((prev) => ({
      ...prev,
      [battingTeam]: Array.from(new Set([...(prev[battingTeam] ?? []), retiring])),
    }));
    setActivePlayers((prev) =>
      incoming
        ? { ...prev, striker: wasStriker ? incoming : prev.striker, nonStriker: wasStriker ? prev.nonStriker : incoming }
        : { ...prev, striker: other, nonStriker: "" }, // single batter carries on
    );
  };

  // ---- Change batters after the innings has started (wrong striker picked,
  // strike mixed up, or the wrong batter selected).
  const battedThisInnings = useMemo(() => battersInEvents(recentEvents), [recentEvents]);
  const changeBatterCandidates = useMemo(
    () =>
      battingPlayers.filter(
        (name) => !playerScorecardByTeam[battingTeam]?.batting?.[name]?.out,
      ),
    [battingPlayers, battingTeam, playerScorecardByTeam],
  );
  const canChangeBatters =
    hasRosteredMode &&
    Boolean(activePlayers.striker) &&
    !winningTeam &&
    !isOpenOpeningPlayersModal &&
    !isOpenNextBowlerModal;

  const applyChangeBatters = ({
    striker: nextStriker,
    nonStriker: nextNonStriker,
    scope,
  }: {
    striker: string;
    nonStriker: string;
    scope: ChangeBattersScope;
  }) => {
    if (
      !battingPlayers.includes(nextStriker) ||
      (nextNonStriker && !battingPlayers.includes(nextNonStriker)) ||
      nextStriker === nextNonStriker
    ) {
      return;
    }
    if (scope === "whole-innings") {
      // They were picked wrongly from the start: move the balls already
      // scored to the right names (the whole mapping is applied at once, so
      // a straight swap works).
      const mapping: Record<string, string> = {};
      if (activePlayers.striker && activePlayers.striker !== nextStriker) {
        mapping[activePlayers.striker] = nextStriker;
      }
      if (activePlayers.nonStriker && activePlayers.nonStriker !== nextNonStriker && nextNonStriker) {
        mapping[activePlayers.nonStriker] = nextNonStriker;
      }
      setRecentEvents((prev) => relabelBatters(prev, mapping));
      if (battingTeam) {
        setRetiredByTeam((prev) => ({
          ...prev,
          [battingTeam]: (prev[battingTeam] ?? []).map((name) => mapping[name] ?? name),
        }));
      }
    }
    setActivePlayers((prev) => ({ ...prev, striker: nextStriker, nonStriker: nextNonStriker }));
    setChangeBattersOpen(false);
  };

  // ---- Change bowler during the innings (wrong bowler picked, or the bowler
  // can't finish the over).
  const deliveriesThisOver = (recentEvents[currentOver] ?? []).length;
  const canChangeBowler =
    hasRosteredMode &&
    targetOvers > 0 &&
    Boolean(activePlayers.bowler) &&
    !winningTeam &&
    !isOpenOpeningPlayersModal &&
    !isOpenNextBowlerModal;

  const applyChangeBowler = ({ bowler: nextBowler, scope }: { bowler: string; scope: ChangeBowlerScope }) => {
    if (!bowlingPlayers.includes(nextBowler) || nextBowler === previousOverBowler) return;
    if (scope === "whole-over" && deliveriesThisOver > 0) {
      setRecentEvents((prev) => relabelBowlerInOver(prev, currentOver, activePlayers.bowler, nextBowler));
    }
    setActivePlayers((prev) => ({ ...prev, bowler: nextBowler }));
    setChangeBowlerOpen(false);
  };

  // Writes the tapped direction onto the ball it belongs to (found by
  // identity, so a later innings switch can't patch the wrong ball).
  const patchBall = (target: BallEvent, team: string, patched: BallEvent) => {
    const patchOvers = (overs: { [key: number]: BallEvent[] }) => {
      let changed = false;
      const next = { ...overs };
      Object.keys(overs).forEach((key) => {
        const list = overs[Number(key)];
        const index = list ? list.indexOf(target) : -1;
        if (index >= 0) {
          const copy = [...list];
          copy[index] = patched;
          next[Number(key)] = copy;
          changed = true;
        }
      });
      return changed ? next : overs;
    };
    setRecentEvents((prev) => patchOvers(prev));
    setRecentEventsByTeams((prev) =>
      prev[team] ? { ...prev, [team]: patchOvers(prev[team]) } : prev,
    );
  };
  const recordShot = (target: BallEvent, team: string, shot: BallEvent["shot"] | null) => {
    const { shot: _removed, ...rest } = target;
    patchBall(target, team, shot ? { ...rest, shot } : rest);
  };

  // Dropped catch: a mark on the last ball, never a ball of its own.
  const [droppedCatchOpen, setDroppedCatchOpen] = useState(false);
  const openDroppedCatch = useCallback(() => setDroppedCatchOpen(true), []);
  const lastBall = useMemo(() => {
    for (let over = currentOver; over >= 0; over -= 1) {
      const events = recentEvents[over];
      if (events?.length) return events[events.length - 1];
    }
    return undefined;
  }, [currentOver, recentEvents]);
  const canMarkDrop =
    hasRosteredMode && !winningTeam && Boolean(lastBall?.striker) && lastBall?.type !== "wicket" && lastBall?.type !== "penalty";
  const lastKeeper = useMemo(() => {
    const stumpings = Object.values(recentEvents).flat().filter((e) => e?.wicketType === "stumped" && e.dismissalBy);
    return stumpings[stumpings.length - 1]?.dismissalBy ?? "";
  }, [recentEvents]);

  // Career cards for a new batter / bowler (linked profiles only).
  const [sheetTarget, setSheetTarget] = useState<PlayerSheetTarget | null>(null);
  const previewOf = useSquadPreviews(teams, {
    enabled: hasRosteredMode,
    tournamentMatchId: tournamentContext?.tournamentMatchId || undefined,
  });

  // Automatic Player of the Match (MVP points) for the result dialog.
  const playerOfTheMatch = useMemo(() => {
    if (!hasWinner(winningTeam) || !hasRosteredMode) return null;
    // A tie decided by a super over: judge the regulation match.
    const regulation = isTieBreakerActive ? regulationSnapshotRef.current : null;
    const top = rankMatchMvp(
      regulation
        ? { ...regulation, winningTeam }
        : { teams, recentEventsByTeams: mergedEventsByTeam, playerRosterByTeam, winningTeam, matchLengthMode, test },
    )[0];
    return top ? { name: top.name, team: top.team, summary: top.summary, points: top.points.total } : null;
  }, [winningTeam, hasRosteredMode, teams, mergedEventsByTeam, playerRosterByTeam, matchLengthMode, isTieBreakerActive, test]);

  // Load batting hands from the squads' player profiles once shot tracking
  // is on, so the picker starts on the striker's side.
  const tournamentMatchIdForHands = tournamentContext?.tournamentMatchId;
  useEffect(() => {
    if (!shotTracking || !hasRosteredMode || !teams[0] || !teams[1]) return;
    let cancelled = false;
    PlayerStatsService.battingHands([teams[0], teams[1]], tournamentMatchIdForHands || undefined)
      .then(({ hands }) => {
        if (cancelled) return;
        const next: Record<string, boolean> = {};
        Object.entries(hands ?? {}).forEach(([team, players]) =>
          Object.entries(players ?? {}).forEach(([player, hand]) => {
            next[`${team.trim().toLowerCase()}|${player.trim().toLowerCase()}`] = hand === "left";
          }),
        );
        setProfileHands(next);
      })
      .catch(() => {
        // Not signed in, offline or unlinked players: the scorer picks the hand.
      });
    return () => {
      cancelled = true;
    };
  }, [shotTracking, hasRosteredMode, teams, tournamentMatchIdForHands]);

  // The striker's batting hand for the picker, in order: the scorer's choice
  // this match, the player's profile, the last shot recorded for them,
  // otherwise right-handed.
  const handFor = useCallback((team: string, batter?: string): { leftHanded: boolean; source: "match" | "profile" | "shots" | "default" } => {
    if (!batter) return { leftHanded: false, source: "default" };
    if (batter in leftHandedBatters) return { leftHanded: leftHandedBatters[batter], source: "match" };
    const profileKey = `${team.trim().toLowerCase()}|${batter.trim().toLowerCase()}`;
    if (profileKey in profileHands) return { leftHanded: profileHands[profileKey], source: "profile" };
    const overs = mergedEventsByTeam[team] ?? {};
    let found: boolean | null = null;
    Object.values(overs).forEach((list) =>
      (list ?? []).forEach((e) => {
        if (e.striker === batter && e.shot) found = !!e.shot.lh;
      }),
    );
    return found === null ? { leftHanded: false, source: "default" } : { leftHanded: found, source: "shots" };
  }, [leftHandedBatters, profileHands, mergedEventsByTeam]);
  const pickerHand = useMemo(
    () => (pendingShot ? handFor(pendingShot.team, pendingShot.batter) : handFor("")),
    [pendingShot, handFor],
  );
  // Editing from the history: the ball's own saved hand wins.
  const editingHand = useMemo(() => {
    if (!editingShot) return { leftHanded: false, source: "default" as const };
    const batter = editingShot.event.striker;
    if (batter && batter in leftHandedBatters) return { leftHanded: leftHandedBatters[batter], source: "match" as const };
    if (editingShot.event.shot) return { leftHanded: !!editingShot.event.shot.lh, source: "shots" as const };
    return handFor(editingShot.team, batter);
  }, [editingShot, leftHandedBatters, handFor]);

  const handleEventNew = (
    type: BallEvent["type"],
    value: number,
    extra_type?: "no-ball-extra",
  ): void => {
    if (!targetOvers) {
      onOpen();
      return;
    }
    if (paceStep === "pause" || isInningsBallsComplete) {
      return;
    }
    if (isAllOut) {
      return;
    }
    if (
      hasRosteredMode &&
      (!activePlayers.striker ||
        (!singlePlayerModeEnabled && !activePlayers.nonStriker) ||
        !activePlayers.bowler)
    ) {
      return;
    }
    if (
      hasRosteredMode &&
      (!battingPlayers.includes(activePlayers.striker) ||
        (!!activePlayers.nonStriker &&
          !battingPlayers.includes(activePlayers.nonStriker)) ||
        (!!activePlayers.nonStriker &&
          activePlayers.striker === activePlayers.nonStriker) ||
        !bowlingPlayers.includes(activePlayers.bowler))
    ) {
      return;
    }
    if (type === "no-ball") {
      onOpenNoBallModal();
      return;
    }
    if (type === "wicket") {
      const runOutShortcut =
        extra_type === "no-ball-extra" ||
        (value > 0 && extra_type !== "no-ball-extra");
      setPendingWicketEvent({
        value,
        extra_type,
        forcedWicketType: runOutShortcut ? "run-out" : undefined,
        lockWicketType: runOutShortcut,
      });
      onOpenWicketDetailsModal();
      return;
    }
    processEvent(type, value, extra_type);
    if (type !== "wide") {
      onCloseNoBallModal();
    }
  };

  const confirmNextBowler = (nextBowler: string) => {
    const previousBowler = isManualBowlerChange
      ? previousOverBowler
      : (pendingNextOverState?.previousBowler ?? activePlayers.bowler);
    if (!bowlingPlayers.includes(nextBowler) || nextBowler === previousBowler) return;
    setActivePlayers((prev) => ({
      striker: pendingNextOverState?.striker ?? prev.striker,
      nonStriker: pendingNextOverState?.nonStriker ?? prev.nonStriker,
      bowler: nextBowler,
    }));
    setPendingNextOverState(null);
    setIsManualBowlerChange(false);
    setBowlerPick((n) => n + 1);
    onCloseNextBowlerModal();
  };

  // --- Rain -------------------------------------------------------------------
  const eventsThisInnings = Object.values(recentEvents).reduce((n, list) => n + list.length, 0);
  const applyChase = (next: ChaseSetup) => {
    setRain(next.rain);
    setTargetScore(next.targetScore);
    setTotalBalls(next.totalBalls);
    setTargetOvers(next.targetOvers);
    setRemainingBalls(next.remainingBalls);
  };
  const takeBackRain = () => {
    if (!rain || !lastCutOf(rain, targetScore > 0)) return;
    const before = undoCut(rain, targetScore, ballsBowledThisInnings, matchLengthMode);
    applyChase(before);
    setRainOpen(false);
    // The first innings can go on again.
    if (!targetScore && !isAllOut && ballsBowledThisInnings < before.totalBalls) onCloseTargetScoreModal();
    setSaveNotice({ open: true, severity: "info", message: t("Rain change taken back.") });
  };
  // --- Test match ---------------------------------------------------------------
  const inningsNo = testNow ? testInnings(testNow).length : 0;
  const testShown = testNow ? testHeader(testNow) : undefined;
  const halves = test?.first ? testHalves(getMatchSnapshot()) : null;
  const shownHalf = halves && cardHalf === 0 ? halves[0] : null;
  // The side that must win or draw can't close an innings it is behind in: that would lose the match.
  const canDeclare = Boolean(test) && !winningTeam && !isAllOut && inningsNo < 4 && !(inningsNo === 3 && testNow && testOutcome(testNow, true));
  const testBreak = Boolean(testNow) && !winningTeam && inningsNo < 4 && (declaring || (isAllOut && !(testNow && testOutcome(testNow, true))));
  function resumeTest() {
    setTest((prev) => (prev?.pause ? { ...prev, pause: undefined, day: prev.day + (prev.pause === "stumps" ? 1 : 0) } : prev));
  }
  const pauseTest = (pause: TestBreak) => {
    setTest((prev) => (prev ? { ...prev, pause } : prev));
    setTestMenuOpen(false);
  };
  const dummyGoesOn =
    targetOvers > 0 && !winningTeam && !isInningsBallsComplete && !isAllOut && !testBreak && !movedReason &&
    !isOpenOpeningPlayersModal && !isOpenWicketDetailsModal && !isOpenNoBallModal;
  const startTestInnings = (followOn: boolean) => {
    if (!test || !testNow) return;
    const { pause, ...rest } = test;
    const base: TestState = {
      ...rest,
      day: test.day + (pause === "stumps" ? 1 : 0),
      ...(isAllOut ? {} : { declared: [...(test.declared ?? []), inningsNo] }),
    };
    setDeclaring(false);
    setCardHalf(1);
    if (inningsNo === 2) {
      resetAllState({
        resetTargetScore: 0,
        resetTeamNames: followOn ? [teams[1], teams[0]] : teams,
        promptForOpeners: true,
        preserveSuperOverContext: true,
      });
      setTest({ ...base, ...(followOn ? { followOn: true } : {}), first: freezeHalf({ teams, recentEventsByTeams: mergedEventsByTeam, retiredByTeam }) });
    } else {
      resetAllState({ resetTargetScore: nextTargetScore(testNow), promptForOpeners: true, preserveSuperOverContext: true });
      setTest(base);
    }
  };
  const restartTest = () => {
    if (!test) return;
    const order = test.first?.teams ?? teams;
    resetAllState({ resetTargetScore: 0, resetTeamNames: order, promptForOpeners: true });
    setTest({ days: test.days, day: 1 });
    setRestartOpen(false);
  };

  const nextChase = startChase({ score, totalBalls, rain }, matchLengthMode);
  const beginChase = (choice?: TargetChoice) => {
    const chase = choice ? startChase({ score, totalBalls, rain }, matchLengthMode, choice) : nextChase;
    openChase(chase);
  };
  const openChase = (chase: ChaseSetup) => {
    setRain(chase.rain);
    resetAllState({
      resetTargetScore: chase.targetScore,
      resetTargetOvers: chase.totalBalls === totalBalls ? targetOvers : chase.targetOvers,
      resetTotalBalls: chase.totalBalls,
      resetRemainingBalls: chase.remainingBalls,
      promptForOpeners: true,
      // Just an innings-1 -> innings-2 transition (whether this is a
      // regular match or a super over's own two mini-innings) — never
      // the moment to decide whether a tie is still being resolved.
      preserveSuperOverContext: true,
    });
  };

  const undoLastEvent = (): void => {
    // The last thing done was a rain change: take that back first.
    if (lastCutOf(rain, targetScore > 0)?.events === eventsThisInnings) {
      takeBackRain();
      return;
    }
    let over = currentOver;
    let events = recentEvents[over];

    // If current over is empty, move to previous
    while ((!events || events.length === 0) && over > 0) {
      over -= 1;
      events = recentEvents[over];
    }

    if (!events || events.length === 0) {
      // Nothing to undo
      return;
    }

    const lastEvent = events[events.length - 1];

    if (!lastEvent) return;
    paceGuard.undo();
    setPendingShot(null);
    const effect = ballEffect(lastEvent);

    if (effect.legal) {
      if (currentBallOfOver > 0) {
        // Simply go back one ball
        setCurrentBallOfOver(currentBallOfOver - 1);
      } else if (currentOver > 0) {
        // Move to previous over and count its valid deliveries
        const previousOver = currentOver - 1;
        const validBalls = legalBallsIn(recentEvents[previousOver]);

        setCurrentOver(previousOver);
        setCurrentBallOfOver(validBalls > 0 ? validBalls - 1 : 0);
      } else {
        // Already at start, reset to 0
        setCurrentBallOfOver(0);
      }

      // Update remaining balls
      if (targetScore) {
        setRemainingBalls((prev) => prev + 1);
      }
    }

    const updatedEvents = events.slice(0, -1);

    // Put the batters (and bowler) back where they were for that delivery,
    // so undoing a wicket or a run out also undoes who came in and where.
    if (hasRosteredMode && lastEvent.striker) {
      setActivePlayers({
        striker: lastEvent.striker,
        nonStriker: lastEvent.nonStriker ?? "",
        bowler: lastEvent.bowler ?? activePlayers.bowler,
      });
    }

    setRecentEvents((prev) => ({
      ...prev,
      [over]: updatedEvents,
    }));

    // Reverse score/wickets
    setScore((prev) => Math.max(0, prev - effect.runs));
    if (effect.wickets) setWickets((prev) => Math.max(0, prev - 1));
  };

  /** Undo from "Who bowls next?", "Target Ready!" or the result: close them and carry on. */
  const canUndoLastBall =
    eventsThisInnings > 0 && !rain?.stopped && lastCutOf(rain, targetScore > 0)?.events !== eventsThisInnings;
  const undoFromPopup = () => {
    if (winningTeam === DRAW) {
      setWinningTeam("");
      onCloseMatchWinnerModal();
      return;
    }
    undoLastEvent();
    setPendingNextOverState(null);
    setWinningTeam("");
    onCloseNextBowlerModal();
    onCloseTargetScoreModal();
    onCloseMatchWinnerModal();
  };

  const resetAllState = ({
    resetTargetOvers,
    resetMatchLengthMode,
    resetTotalBalls,
    resetTargetScore,
    resetRemainingBalls,
    resetTeamNames,
    promptForOpeners = false,
    preserveSuperOverContext = false,
  }: {
    resetTargetOvers?: number;
    resetMatchLengthMode?: MatchLengthMode;
    resetTotalBalls?: number;
    resetTargetScore?: number;
    resetRemainingBalls?: number;
    resetTeamNames?: string[];
    promptForOpeners?: boolean;
    // True only for the automatic reset that kicks off a super over after a
    // tie, so the frozen regulation-match snapshot isn't discarded. Every
    // other reset (manual "Reset Game", a genuinely new match, innings 2
    // setup) clears it, since those aren't part of a tie being broken.
    preserveSuperOverContext?: boolean;
  }) => {
    if (!preserveSuperOverContext) {
      clearSuperOverContext();
      superOverBroadcastRef.current = null;
      setTest(undefined);
    }
    setDeclaring(false);
    setScore(0);
    setWickets(0);
    setCurrentOver(0);
    setCurrentBallOfOver(0);
    setRecentEvents({});
    setWinningTeam("");
    setPendingWicketEvent(null);
    setPendingNextOverState(null);
    onCloseWicketDetailsModal();
    onCloseNextBowlerModal();
    if (resetTeamNames !== undefined) {
      setTeams(resetTeamNames);
    }
    if (resetTargetOvers !== undefined) {
      setTargetOvers(resetTargetOvers);
    }
    if (resetMatchLengthMode !== undefined) {
      setMatchLengthMode(resetMatchLengthMode);
    }
    if (resetTotalBalls !== undefined) {
      setTotalBalls(resetTotalBalls);
    }
    if (resetTargetScore !== undefined) {
      setTargetScore(resetTargetScore);
      if (!resetTargetScore) {
        setRain(undefined);
        setRecentEventsByTeams({});
        setRemainingBalls(0);
        setRetiredByTeam({});
      }
    }
    if (resetRemainingBalls !== undefined) {
      setRemainingBalls(resetRemainingBalls);
    }
    const nextTargetScore = resetTargetScore ?? targetScore;
    const nextTeams = resetTeamNames ?? teams;
    if (hasRosteredMode && !promptForOpeners) {
      initializeActivePlayers(nextTargetScore, nextTeams, playerRosterByTeam);
    } else {
      setActivePlayers({ striker: "", nonStriker: "", bowler: "" });
    }
    if (promptForOpeners && hasRosteredMode) {
      promptOpeningPlayers();
    }
  };

  const rainStage: RainStage = targetScore ? "chase" : isInningsBallsComplete || isAllOut ? "break" : "first";
  const firstForRain = (() => {
    if (!targetScore) return { runs: score, bowled: ballsBowledThisInnings, wickets, allOut: isAllOut };
    const inn = summarizeInning(teams[0], mergedEventsByTeam);
    const players = (playerRosterByTeam[teams[0]] ?? []).length;
    const firstAllOutAt = hasRosteredMode && players ? Math.max(1, singlePlayerModeEnabled ? players : players - 1) : allOutAt?.[teams[0]] ?? DEFAULT_ALL_OUT;
    return {
      runs: firstInningsRuns({ targetScore, rain }),
      bowled: inn.balls,
      wickets: inn.wickets,
      allOut: inn.wickets >= firstAllOutAt,
    };
  })();

  const currentOverEvents = recentEvents[currentOver] ?? [];
  const isWaitingForNextOver =
    currentOver > 0 &&
    currentBallOfOver === 0 &&
    currentOverEvents.length === 0 &&
    !winningTeam;
  const previousOverEvents = recentEvents[currentOver - 1] ?? [];
  // Between overs, keep showing the over that just finished under a small
  // label; fall back to the full message if we have no balls for it.
  const showPreviousOver = isWaitingForNextOver && previousOverEvents.length > 0;
  const eventsToShow = showPreviousOver ? previousOverEvents : currentOverEvents;
  const recentEventsLabel = showPreviousOver
    ? t("Over {{n}} complete · Waiting for next over", { n: currentOver })
    : undefined;
  const recentEventsStatusMessage =
    isWaitingForNextOver && !showPreviousOver
      ? t("Over complete. Waiting for next over.")
      : undefined;

  // Last payload sent to the live socket: re-renders that end on the same
  // match state shouldn't send the whole match again.
  const lastLiveBroadcastRef = useRef("");
  // A Test's finished innings go to the server once (utils/keptInnings.ts):
  // the id of those it has, on this connection.
  const serverHasInningsRef = useRef("");
  const lastFullPayloadRef = useRef<unknown>(null);
  useEffect(() => {
    const onKept = (data: unknown) => {
      try {
        const kept = (typeof data === "string" ? JSON.parse(data) : data) as { gameId?: string; id?: string };
        if (kept?.gameId !== gameId) return;
        serverHasInningsRef.current = kept.id ?? "";
        if (!kept.id && lastFullPayloadRef.current) {
          webSocketService.send(SocketIOClientEvents.GAME_SCORE_UPDATE, lastFullPayloadRef.current);
        }
      } catch {
        // not a message for us
      }
    };
    const onDisconnect = () => {
      serverHasInningsRef.current = "";
    };
    webSocketService.startListening(SocketIOServerEvents.INNINGS_KEPT, onKept);
    webSocketService.startListening(SocketIOServerEvents.DISCONNECT, onDisconnect);
    return () => {
      webSocketService.stopListening(SocketIOServerEvents.INNINGS_KEPT, onKept);
      webSocketService.stopListening(SocketIOServerEvents.DISCONNECT, onDisconnect);
    };
  }, [gameId, webSocketService]);
  /** The match as viewers get it. */
  const livePayload = useCallback(
    (data: ScoreState) => {
      // Trim the snapshot down to what actually needs to travel over the
      // wire -- `recentEvents`, `playerScorecardByTeam`, and each event's
      // battingTeam/bowlingTeam are all fully derivable on the receiving end
      // (see utils/scoreStateWire.ts), so re-sending them on every single
      // ball would just be duplicate bytes.
      const superOverContext = superOverBroadcastRef.current;
      return {
        ...encodeScoreStateForWire(data),
        ...(streamTheme ? { overlayTheme: streamTheme } : {}),
        ...(streamBar ? { overlayBar: streamBar } : {}),
        ...(superOverContext ? { superOverContext: encodeSuperOverContext(superOverContext) } : {}),
        ...(dummy ? { dummy: true } : {}),
        gameId,
      };
    },
    [gameId, streamTheme, streamBar, dummy],
  );
  const handleStateUpdate = useCallback(
    (data: ScoreState) => {
      if (movedReason) return;
      const payload = { ...livePayload(data), scorerDevice: scorerDevice() };
      const { id, full, short } = splitInnings(payload);
      const serialized = JSON.stringify(short);
      if (serialized === lastLiveBroadcastRef.current) return;
      lastLiveBroadcastRef.current = serialized;
      lastFullPayloadRef.current = full;
      // Offline, a long Test isn't queued up ball by ball: the latest state
      // goes out on reconnecting anyway.
      const shortDoes = !id || serverHasInningsRef.current === id;
      if (dummy) {
        const meter = dummyMeterRef.current;
        meter.liveLast = shortDoes ? serialized.length : JSON.stringify(full).length;
        meter.live += meter.liveLast;
      }
      if (!id || webSocketService.isConnected()) {
        webSocketService.send(SocketIOClientEvents.GAME_SCORE_UPDATE, shortDoes ? short : full);
      }
      webSocketService.resendOnReconnect(SocketIOClientEvents.GAME_SCORE_UPDATE, full);
    },
    [webSocketService, livePayload, movedReason, dummy],
  );
  // For the preview in "Show on stream".
  const streamPreview = useMemo(
    () => (streamControlsOpen && gameId ? { code: gameId, payload: livePayload(getMatchSnapshot()) } : undefined),
    [streamControlsOpen, gameId, livePayload, getMatchSnapshot],
  );

  const applySnapshot = useCallback((snapshot: ScoreState) => {
    setScore(snapshot.score ?? 0);
    setTargetScore(snapshot.targetScore ?? 0);
    setWickets(snapshot.wickets ?? 0);
    setCurrentOver(snapshot.currentOver ?? 0);
    setCurrentBallOfOver(snapshot.currentBallOfOver ?? 0);
    setTargetOvers(snapshot.targetOvers ?? 0);
    setMatchLengthMode(snapshot.matchLengthMode ?? "overs");
    // Older saved matches never had totalBalls; fall back to the
    // overs-derived ball count so they keep working.
    setTotalBalls(snapshot.test ? 0 : snapshot.totalBalls ?? (snapshot.targetOvers ?? 0) * 6);
    setTest(snapshot.test);
    lastTestSavedRef.current = testSaveKey(snapshot.test, snapshot.targetScore ?? 0, false);
    setRain(snapshot.rain);
    lastRainSavedRef.current = JSON.stringify(snapshot.rain ?? null);
    setTeams(snapshot.teams ?? defaultTeams);
    setRemainingBalls(snapshot.remainingBalls ?? 0);
    setRecentEvents(snapshot.recentEvents ?? {});
    setRecentEventsByTeams(snapshot.recentEventsByTeams ?? {});
    setWinningTeam(snapshot.winningTeam ?? "");
    setPlayerRosterByTeam(snapshot.playerRosterByTeam ?? {});
    setRetiredByTeam(snapshot.retiredByTeam ?? {});
    setPlayerRosterEnabled(
      Object.values(snapshot.playerRosterByTeam ?? {}).some(
        (players) => players.length > 0,
      ),
    );
    setActivePlayers(
      snapshot.activePlayers ?? { striker: "", nonStriker: "", bowler: "" },
    );
    setBowlerPick(snapshot.bowlerPick ?? 0);
    setShotTracking(!!snapshot.shotTracking);
    setBallType(snapshot.ballType);
    setAllOutAt(snapshot.allOutAt);
    setToss(snapshot.toss);
    lastAutoSavedOverRef.current = `${snapshot.test?.first ? "b" : ""}${snapshot.targetScore ? 2 : 1}-${
      snapshot.currentOver ?? 0
    }`;
    setTeamNameModalOpen(false);
    setIsLoading(false);
  }, []);

  const handleSaveMatch = useCallback(
    async (
      forcedWinner?: string,
      options: { silent?: boolean; snapshotOverride?: ScoreState } = {},
    ) => {
      if (movedReason) return;
      if (dummyRef.current) {
        const meter = dummyMeterRef.current;
        meter.saveLast = JSON.stringify(options.snapshotOverride ?? getMatchSnapshot()).length;
        meter.saves += meter.saveLast;
        if (!options.silent) setSaveNotice({ open: true, severity: "info", message: "This is a dummy match: nothing is saved." });
        return;
      }
      if (!AuthService.isLoggedIn()) {
        if (!options.silent) {
          setSaveNotice({
            open: true,
            severity: "info",
            message: t("Please login to save this match."),
          });
        }
        return;
      }

      try {
        // A tie decided by one or more super overs passes the merged
        // regulation+super-over snapshot here, so the saved record reflects
        // the whole game instead of just whichever phase is currently live.
        const snapshot = {
          ...(options.snapshotOverride ?? getMatchSnapshot()),
          winningTeam: forcedWinner ?? winningTeam,
        };
        // (Not into a helper's own player list, when they score for an organizer.)
        const helping = tournamentContext?.role === "scorer" || tournamentContext?.role === "guest";
        if (!helping && playerRosterEnabled && Object.keys(playerRosterByTeam).length) {
          await PlayerMatchService.savePlayers(playerRosterByTeam);
        }
        const savedMatch = await PlayerMatchService.saveMatch({
          clientMatchId: savedMatchClientIdRef.current || gameId,
          tournamentId: tournamentContext?.tournamentId,
          tournamentMatchId: tournamentContext?.tournamentMatchId,
          snapshot,
          status: snapshot.winningTeam ? "completed" : "in_progress",
          resultText: snapshot.winningTeam
            ? getWinningSummaryFromSnapshot(snapshot, snapshot.winningTeam)
                .resultText
            : winningResultText,
        });
        savedMatchClientIdRef.current = savedMatch.clientMatchId;
        if (!options.silent) {
          setSaveNotice({
            open: true,
            severity: "success",
            message: t("Match saved successfully."),
          });
        }
        return savedMatch;
      } catch (error) {
        if (error instanceof ApiError && error.code === "scoring_moved") {
          setMovedReason((prev) => prev ?? "busy");
          return;
        }
        if (error instanceof ApiError && error.code === "match_reset") {
          sessionStorage.removeItem(TOURNAMENT_SCORER_SETUP_KEY);
          setMovedReason("reset");
          return;
        }
        if (!options.silent) {
          setSaveNotice({
            open: true,
            severity: "error",
            message:
              error instanceof Error
                ? error.message
                : t("Unable to save match."),
          });
        }
      }
    },
    [
      gameId,
      getMatchSnapshot,
      playerRosterByTeam,
      playerRosterEnabled,
      t,
      tournamentContext?.role,
      tournamentContext?.tournamentId,
      tournamentContext?.tournamentMatchId,
      movedReason,
      winningResultText,
      winningTeam,
    ],
  );

  /** Opens a match exactly as it was on the phone that scored it. */
  const applyHandoff = useCallback(
    ({ state, setup, clientMatchId }: MatchHandoff) => {
      if (setup) {
        setTournamentContext(setup);
        sessionStorage.setItem(TOURNAMENT_SCORER_SETUP_KEY, JSON.stringify(setup));
      }
      if (clientMatchId) savedMatchClientIdRef.current = clientMatchId;
      if (!state) return;
      const { superOverContext, dummy: isDummy, ...wire } = state;
      setDummy(Boolean(isDummy));
      if (isDummy) setTournamentContext(null);
      const match = decodeScoreStateWire(wire);
      const context = superOverContext ? decodeSuperOverContext(superOverContext) : null;
      superOverBroadcastRef.current = context;
      regulationSnapshotRef.current = context?.regulation ?? null;
      tiedSuperOversRef.current = context ? [...context.completed] : [];
      setIsTieBreakerActive(Boolean(context));
      if (match.overlayTheme) setStreamTheme(match.overlayTheme);
      if (match.overlayBar) setStreamBar(parseOverlayBar(match.overlayBar));
      applySnapshot(match);

      // A choice the other phone was still waiting for: ask it here.
      const batting = match.teams[match.targetScore ? 1 : 0];
      const bowling = match.teams[match.targetScore ? 0 : 1];
      const roster = match.playerRosterByTeam ?? {};
      if (match.winningTeam || !roster[batting]?.length || !roster[bowling]?.length) return;
      const overs = match.recentEventsByTeams[batting] ?? {};
      const balls = Object.values(overs).flat();
      const limit = match.test ? Infinity : match.totalBalls || match.targetOvers * getBallsPerOver(match.matchLengthMode);
      if (!balls.length) {
        promptOpeningPlayers();
      } else if (
        match.currentBallOfOver === 0 &&
        !(overs[match.currentOver] ?? []).length &&
        !match.activePlayers?.bowler &&
        balls.filter(isLegalDelivery).length < limit
      ) {
        setPendingNextOverState({
          striker: match.activePlayers?.striker ?? "",
          nonStriker: match.activePlayers?.nonStriker ?? "",
          previousBowler: (overs[match.currentOver - 1] ?? []).slice(-1)[0]?.bowler ?? "",
        });
        setIsManualBowlerChange(false);
        onOpenNextBowlerModal();
      }
    },
    [applySnapshot, onOpenNextBowlerModal, promptOpeningPlayers, setDummy],
  );
  const takeScoringHere = async () => {
    applyHandoff(await ScorerService.claim(gameId));
    lastLiveBroadcastRef.current = "";
    setMovedReason(null);
  };

  useEffect(() => {
    if (handoffCode) {
      let cancelled = false;
      setIsLoading(true);
      const ready = dummyKind ? dummyMatch(dummyKind) : takeHandoff(handoffCode);
      // No hand-off in memory: the page was refreshed. Ask for the latest state.
      (ready ? Promise.resolve(ready) : ScorerService.claim(handoffCode))
        .then((handoff) => {
          if (cancelled) return;
          clearHandoff();
          if (!handoff.state) {
            if (!handoff.setup) throw new Error(t("This match isn't live any more."));
            // Not live any more (this page was refreshed or left): open the
            // tournament match from its last save, like Resume does.
            const { tournamentMatchId, tournamentId } = handoff.setup;
            sessionStorage.setItem(TOURNAMENT_SCORER_SETUP_KEY, JSON.stringify(handoff.setup));
            navigate(
              `/create-game?resume=${encodeURIComponent(tournamentMatchId)}&tournamentId=${encodeURIComponent(tournamentId)}`,
              { replace: true },
            );
            return;
          }
          applyHandoff(handoff);
          setIsStateHydrated(true);
          setSaveNotice({ open: true, severity: "success", message: t("You're scoring this match now.") });
        })
        .catch((error) => {
          if (cancelled) return;
          setSaveNotice({ open: true, severity: "error", message: error instanceof Error ? error.message : t("Unable to load saved match.") });
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (resumeMatchId && resumeTournamentId && AuthService.isLoggedIn()) {
      let cancelled = false;
      setIsLoading(true);

      const loadTournamentResume = async () => {
        const match = await PlayerMatchService.getMatch(resumeMatchId);
        const rawSetup = sessionStorage.getItem(TOURNAMENT_SCORER_SETUP_KEY);
        let setup =
          rawSetup
            ? (JSON.parse(rawSetup) as TournamentScorerSetup)
            : null;

        if (
          setup?.tournamentId !== resumeTournamentId ||
          setup.tournamentMatchId !== resumeMatchId
        ) {
          const tournament = await TournamentService.getTournament(
            resumeTournamentId,
          );
          const tournamentMatch = [...(tournament.matches ?? []), ...(tournament.practiceMatches ?? [])].find(
            (candidate) =>
              candidate.id === resumeMatchId ||
              candidate.scorerMatchId === resumeMatchId,
          );
          const snapshotTeams = match.snapshot.teams ?? [];
          const team1 =
            tournament.teams.find(
              (team) =>
                team.id === tournamentMatch?.team1Id ||
                team.name === tournamentMatch?.team1Name,
            ) ??
            tournament.teams.find((team) => team.name === snapshotTeams[0]);
          const team2 =
            tournament.teams.find(
              (team) =>
                team.id === tournamentMatch?.team2Id ||
                team.name === tournamentMatch?.team2Name,
            ) ??
            tournament.teams.find((team) => team.name === snapshotTeams[1]);

          setup = {
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            tournamentMatchId: tournamentMatch?.id ?? resumeMatchId,
            liveCode: tournamentMatch?.liveCode || undefined,
            resumeMatch: true,
            oversPerMatch: tournamentMatch?.overs || tournament.oversPerMatch || match.snapshot.targetOvers,
            matchLengthMode: tournament.matchLengthMode,
            ballsPerMatch: tournament.ballsPerMatch || match.snapshot.totalBalls,
            matchType: tournament.matchType,
            testDays: tournament.testDays,
            battingFirstTeamId: team1?.id ?? "",
            battingFirstTeamName: team1?.name ?? snapshotTeams[0] ?? "",
            team1: {
              id: team1?.id ?? "",
              name: team1?.name ?? snapshotTeams[0] ?? "",
              players: playingNames(team1, tournamentMatch?.team1Lineup),
            },
            team2: {
              id: team2?.id ?? "",
              name: team2?.name ?? snapshotTeams[1] ?? "",
              players: playingNames(team2, tournamentMatch?.team2Lineup),
            },
          };

          sessionStorage.setItem(
            TOURNAMENT_SCORER_SETUP_KEY,
            JSON.stringify(setup),
          );
        }

        if (cancelled || !setup) return;
        // Broadcast under the match's permanent watch code (looked up when
        // an older stored setup doesn't carry it).
        let liveCode = setup.liveCode ?? "";
        if (!liveCode) {
          try {
            const tournament = await TournamentService.getTournament(resumeTournamentId);
            liveCode =
              [...(tournament.matches ?? []), ...(tournament.practiceMatches ?? [])].find(
                (candidate) => candidate.id === setup?.tournamentMatchId || candidate.scorerMatchId === resumeMatchId,
              )?.liveCode ?? "";
          } catch {
            // keep the current code: scoring works either way
          }
        }
        if (cancelled) return;
        if (/^T[A-Z0-9]{6}$/.test(liveCode)) {
          setup = { ...setup, liveCode };
          sessionStorage.setItem(TOURNAMENT_SCORER_SETUP_KEY, JSON.stringify(setup));
          setGameId(liveCode);
        }
        const roster = {
          [setup.team1.name]: setup.team1.players,
          [setup.team2.name]: setup.team2.players,
        };
        const hasTournamentPlayers =
          setup.team1.players.length > 0 || setup.team2.players.length > 0;
        savedMatchClientIdRef.current = match.clientMatchId || resumeMatchId;
        setTournamentContext(setup);
        setPlayerRosterEnabled(
          hasTournamentPlayers ||
            Object.values(match.snapshot.playerRosterByTeam ?? {}).some(
              (players) => players.length > 0,
            ),
        );
        applySnapshot({
          ...match.snapshot,
          // A tournament match can be marked "in progress" before any ball
          // is scored, so its saved snapshot may still have targetOvers at
          // 0. Backfill it from the tournament's configured overs so the
          // scorer isn't stuck without a valid overs limit.
          targetOvers: match.snapshot.targetOvers || setup.oversPerMatch,
          matchLengthMode: match.snapshot.matchLengthMode || setupMatchLengthMode(setup),
          totalBalls: match.snapshot.totalBalls || setupTotalBalls(setup),
          test: match.snapshot.test ?? setupTest(setup),
          playerRosterByTeam: match.snapshot.playerRosterByTeam ?? roster,
        });
        setSaveNotice({
          open: true,
          severity: "success",
          message: t("Tournament match resumed."),
        });
      };

      loadTournamentResume()
        .catch(async () => {
          // The saved match snapshot could not be found (this happens when a
          // tournament match is "in progress" but hasn't linked back to a
          // scorer match yet). Fall back to reconstructing the match setup
          // from the tournament record so the scorer opens configured —
          // rather than falling through to the un-configured default state,
          // which would incorrectly surface the team name entry modal.
          if (cancelled) return;
          try {
            const rawSetup = sessionStorage.getItem(
              TOURNAMENT_SCORER_SETUP_KEY,
            );
            let setup = rawSetup
              ? (JSON.parse(rawSetup) as TournamentScorerSetup)
              : null;

            if (
              !setup ||
              setup.tournamentId !== resumeTournamentId ||
              setup.tournamentMatchId !== resumeMatchId
            ) {
              const tournament = await TournamentService.getTournament(
                resumeTournamentId,
              );
              const tournamentMatch = [...(tournament.matches ?? []), ...(tournament.practiceMatches ?? [])].find(
                (candidate) =>
                  candidate.id === resumeMatchId ||
                  candidate.scorerMatchId === resumeMatchId,
              );
              const team1 =
                tournament.teams.find(
                  (team) => team.id === tournamentMatch?.team1Id,
                ) ?? tournament.teams[0];
              const team2 =
                tournament.teams.find(
                  (team) => team.id === tournamentMatch?.team2Id,
                ) ?? tournament.teams[1];

              setup = {
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                tournamentMatchId: tournamentMatch?.id ?? resumeMatchId,
                resumeMatch: true,
                oversPerMatch: tournamentMatch?.overs || tournament.oversPerMatch,
                matchLengthMode: tournament.matchLengthMode,
                ballsPerMatch: tournament.ballsPerMatch,
                matchType: tournament.matchType,
                testDays: tournament.testDays,
                battingFirstTeamId: team1?.id ?? "",
                battingFirstTeamName: team1?.name ?? "",
                team1: {
                  id: team1?.id ?? "",
                  name: team1?.name ?? "",
                  players: playingNames(team1, tournamentMatch?.team1Lineup),
                },
                team2: {
                  id: team2?.id ?? "",
                  name: team2?.name ?? "",
                  players: playingNames(team2, tournamentMatch?.team2Lineup),
                },
              };
              sessionStorage.setItem(
                TOURNAMENT_SCORER_SETUP_KEY,
                JSON.stringify(setup),
              );
            }

            if (cancelled || !setup) return;
            const roster = {
              [setup.team1.name]: setup.team1.players,
              [setup.team2.name]: setup.team2.players,
            };
            const hasTournamentPlayers =
              setup.team1.players.length > 0 ||
              setup.team2.players.length > 0;
            savedMatchClientIdRef.current = resumeMatchId;
            setTournamentContext(setup);
            setPlayerRosterEnabled(hasTournamentPlayers);
            applySnapshot({
              ...defaultState,
              targetOvers: setup.oversPerMatch,
              matchLengthMode: setupMatchLengthMode(setup),
              totalBalls: setupTotalBalls(setup),
            test: setupTest(setup),
              teams: [setup.team1.name, setup.team2.name],
              playerRosterByTeam: roster,
              recentEventsByTeams: {},
            });
            setSaveNotice({
              open: true,
              severity: "info",
              message: t("Tournament match loaded."),
            });
          } catch {
            setSaveNotice({
              open: true,
              severity: "error",
              message: t("Unable to resume tournament match."),
            });
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoading(false);
            setIsStateHydrated(true);
          }
        });

      return () => {
        cancelled = true;
        setIsLoading(false);
      };
    }

    if (resumeMatchId && AuthService.isLoggedIn()) {
      let cancelled = false;
      setIsLoading(true);
      PlayerMatchService.getMatch(resumeMatchId)
        .then((match) => {
          if (cancelled) return;
          savedMatchClientIdRef.current = match.clientMatchId;
          applySnapshot(match.snapshot);
          setSaveNotice({
            open: true,
            severity: "success",
            message: t("Saved match loaded."),
          });
        })
        .catch(() => {
          if (cancelled) return;
          setSaveNotice({
            open: true,
            severity: "error",
            message: t("Unable to load saved match."),
          });
        })
        .finally(() => {
          if (!cancelled) setIsStateHydrated(true);
        });

      return () => {
        cancelled = true;
        setIsLoading(false);
      };
    }

    if (tournamentSetupId && AuthService.isLoggedIn()) {
      try {
        const rawSetup = sessionStorage.getItem(TOURNAMENT_SCORER_SETUP_KEY);
        const setup = rawSetup
          ? (JSON.parse(rawSetup) as TournamentScorerSetup)
          : null;
        if (setup?.tournamentMatchId === tournamentSetupId) {
          const teamOrder =
            setup.battingFirstTeamId === setup.team2.id
              ? [setup.team2.name, setup.team1.name]
              : [setup.team1.name, setup.team2.name];
          const roster = {
            [setup.team1.name]: setup.team1.players,
            [setup.team2.name]: setup.team2.players,
          };
          const hasTournamentPlayers =
            setup.team1.players.length > 0 || setup.team2.players.length > 0;
          savedMatchClientIdRef.current = setup.tournamentMatchId;
          setTournamentContext(setup);
          setPlayerRosterEnabled(hasTournamentPlayers);

          if (setup.resumeMatch) {
            let cancelled = false;
            setIsLoading(true);
            PlayerMatchService.getMatch(setup.tournamentMatchId)
              .then((match) => {
                if (cancelled) return;
                savedMatchClientIdRef.current =
                  match.clientMatchId || setup.tournamentMatchId;
                applySnapshot({
                  ...match.snapshot,
                  // Backfill overs from the tournament setup if the saved
                  // snapshot never had them set (match started but no ball
                  // was scored before it was last saved).
                  targetOvers: match.snapshot.targetOvers || setup.oversPerMatch,
                  matchLengthMode: match.snapshot.matchLengthMode || setupMatchLengthMode(setup),
                  totalBalls: match.snapshot.totalBalls || setupTotalBalls(setup),
          test: match.snapshot.test ?? setupTest(setup),
                  playerRosterByTeam:
                    match.snapshot.playerRosterByTeam ?? roster,
                });
                setSaveNotice({
                  open: true,
                  severity: "success",
                  message: t("Tournament match resumed."),
                });
              })
              .catch(() => {
                if (cancelled) return;
                applySnapshot({
                  ...defaultState,
                  targetOvers: setup.oversPerMatch,
                  matchLengthMode: setupMatchLengthMode(setup),
                  totalBalls: setupTotalBalls(setup),
            test: setupTest(setup),
                  teams: teamOrder,
                  playerRosterByTeam: roster,
                  recentEventsByTeams: {},
                });
                setSaveNotice({
                  open: true,
                  severity: "info",
                  message: t("Tournament match loaded."),
                });
              })
              .finally(() => {
                if (!cancelled) {
                  setIsLoading(false);
                  setIsStateHydrated(true);
                }
              });

            return () => {
              cancelled = true;
              setIsLoading(false);
            };
          }

          applySnapshot({
            ...defaultState,
            targetOvers: setup.oversPerMatch,
            matchLengthMode: setupMatchLengthMode(setup),
            totalBalls: setupTotalBalls(setup),
            test: setupTest(setup),
            teams: teamOrder,
            playerRosterByTeam: roster,
            recentEventsByTeams: {},
          });
          if (hasTournamentPlayers) {
            promptOpeningPlayers();
          }
          setSaveNotice({
            open: true,
            severity: "success",
            message: t("Tournament match loaded."),
          });
        }
      } catch {
        setSaveNotice({
          open: true,
          severity: "error",
          message: t("Unable to load tournament match."),
        });
      }
      setIsStateHydrated(true);
      return undefined;
    }

    setIsStateHydrated(true);
    return undefined;
  }, [
    applyHandoff,
    applySnapshot,
    dummyKind,
    handoffCode,
    navigate,
    promptOpeningPlayers,
    resumeMatchId,
    resumeTournamentId,
    t,
    tournamentSetupId,
  ]);

  useEffect(() => {
    if (!isStateHydrated) return;
    if (teamNameModalOpen && linkShared && preMatchDraft) {
      handleStateUpdate(preMatchState(preMatchDraft));
      return;
    }
    const snapshot = getMatchSnapshot();
    try {
      // (Not a dummy: it would replace the real match kept here.)
      if (!dummy) localStorage.setItem(LOCAL_MATCH_STATE_KEY, JSON.stringify(snapshot));
    } catch {
      // The browser's space is full (a long Test match): scoring goes on without this copy.
    }
    handleStateUpdate(snapshot);
  }, [dummy, getMatchSnapshot, handleStateUpdate, isStateHydrated, linkShared, preMatchDraft, teamNameModalOpen]);

  useEffect(() => {
    if (!isStateHydrated || !AuthService.isLoggedIn()) return;
    if (
      !targetOvers ||
      winningTeam ||
      currentOver <= 0 ||
      currentBallOfOver !== 0
    ) {
      return;
    }

    const autoSaveKey = `${test?.first ? "b" : ""}${targetScore ? 2 : 1}-${currentOver}`;
    if (lastAutoSavedOverRef.current === autoSaveKey) return;

    lastAutoSavedOverRef.current = autoSaveKey;
    handleSaveMatch(undefined, {
      silent: true,
      snapshotOverride: getFullMatchSnapshot(),
    });
  }, [
    currentBallOfOver,
    currentOver,
    getFullMatchSnapshot,
    handleSaveMatch,
    isStateHydrated,
    targetOvers,
    targetScore,
    test?.first,
    winningTeam,
  ]);

  // Rain breaks are long and phones get closed: save each rain change at once.
  useEffect(() => {
    if (!isStateHydrated) return;
    const key = JSON.stringify(rain ?? null);
    if (lastRainSavedRef.current === key) return;
    lastRainSavedRef.current = key;
    if (!targetOvers || winningTeam || rain?.stopped || !AuthService.isLoggedIn()) return;
    handleSaveMatch(undefined, { silent: true, snapshotOverride: getFullMatchSnapshot() });
  }, [getFullMatchSnapshot, handleSaveMatch, isStateHydrated, rain, targetOvers, winningTeam]);

  // A Test match goes on for days: save it at every break, not only after an over.
  useEffect(() => {
    if (!isStateHydrated) return;
    const key = testSaveKey(test, targetScore, isAllOut);
    if (lastTestSavedRef.current === key) return;
    lastTestSavedRef.current = key;
    if (!test || !targetOvers || winningTeam || !AuthService.isLoggedIn()) return;
    handleSaveMatch(undefined, { silent: true, snapshotOverride: getFullMatchSnapshot() });
  }, [getFullMatchSnapshot, handleSaveMatch, isAllOut, isStateHydrated, targetOvers, targetScore, test, winningTeam]);

  if (!gameId) {
    return null;
  }

  const matchLink = () => {
    const publicBaseUrl = (
      process.env.REACT_APP_SITE_URL ||
      "https://www.cricket-score-counter.com"
    ).replace(/\/+$/, "");
    const isNativeWebView = (() => {
      const ua =
        navigator.userAgent ||
        navigator.vendor ||
        (window as any).opera ||
        "";
      return (
        /wv|WebView|; wv\)|capacitor/i.test(ua) ||
        "ReactNativeWebView" in window ||
        "cordova" in window ||
        window.location.protocol === "capacitor:" ||
        ((window as any).Capacitor?.isNativePlatform?.() ?? false)
      );
    })();
    return `${isNativeWebView ? publicBaseUrl : window.location.origin}/join-game/${gameId}`;
  };

  if (teamNameModalOpen) {
    return (
      <>
        <MetaHelmet
          pageTitle="Create Cricket Scorecard"
          canonical={location.pathname}
          description="Create a cricket match, set overs and teams, then score every ball live with wickets, extras, and shareable match links."
          keywords="create cricket scorecard, cricket scoring app, track cricket score live, cricket overs tracker, cricket match scoring"
          robots="noindex,follow"
        />
        <TeamNameModal
          open={teamNameModalOpen}
          // Always offer "Add players" (and the wagon wheel switch under it).
          // playerRosterEnabled reflects the *previous* match; passing it here
          // hid the section for every later match once one was scored without
          // players (native apps never reload, so it stuck until a restart).
          requirePlayerRoster
          early={{
            shared: linkShared,
            onShare: (names) => {
              earlyCodeRef.current = gameId;
              rememberEarlyLink(gameId);
              setLinkShared(true);
              setEarlyShareTeams(names);
            },
            onStop: () => {
              // A new code: the old link says the match isn't live.
              const code = newGameCode();
              forgetEarlyLink();
              earlyCodeRef.current = "";
              savedMatchClientIdRef.current = code;
              setLinkShared(false);
              setPreMatchDraft(null);
              setGameId(code);
            },
            onDraft: setPreMatchDraft,
          }}
          defaultMatchLengthMode={
            (location.state as { defaultMatchLengthMode?: "overs" | "balls" } | null)
              ?.defaultMatchLengthMode
          }
          onSubmit={(
            team1,
            team2,
            overs,
            team1Players,
            team2Players,
            playerRosterEnabled,
            newMatchLengthMode,
            newTotalBalls,
            newShotTracking,
            newBallType,
            newAllOutAt,
            newToss,
          ) => {
            setDummy(false);
            setBallType(newBallType);
            setAllOutAt(newAllOutAt);
            setToss(newToss);
            // The same link is the live score from here on.
            setLinkShared(false);
            setPreMatchDraft(null);
            forgetEarlyLink();
            setTeams([team1, team2]);
            setShotTracking(!!newShotTracking);
            setPendingShot(null);
            setLeftHandedBatters({});
            const roster = {
              [team1]: team1Players,
              [team2]: team2Players,
            };
            setPlayerRosterEnabled(playerRosterEnabled);
            setPlayerRosterByTeam(roster);
            setRetiredByTeam({});
            setTargetOvers(overs);
            setMatchLengthMode(newMatchLengthMode);
            setTotalBalls(newTotalBalls);
            setTargetScore(0);
            setRain(undefined);
            setRecentEvents({});
            setRecentEventsByTeams({});
            setScore(0);
            setWickets(0);
            setCurrentOver(0);
            setCurrentBallOfOver(0);
            setRemainingBalls(0);
            setActivePlayers({ striker: "", nonStriker: "", bowler: "" });
            if (playerRosterEnabled) {
              promptOpeningPlayers();
            }
            setTeamNameModalOpen(false);
          }}
        />
        <ShareSheet
          open={Boolean(earlyShareTeams)}
          onClose={() => setEarlyShareTeams(null)}
          title={t("Share match link")}
          url={matchLink()}
          text={
            earlyShareTeams
              ? t("{{team1}} vs {{team2}}: watch the toss, then every ball live", { team1: earlyShareTeams[0], team2: earlyShareTeams[1] })
              : undefined
          }
        />
      </>
    );
  }


  const handleShare = () => {
    // Share sheet: story image of the score, native share or copy.
    setShareUrl(matchLink());
    setShareModalOpen(true);
  };
  const sendOverlayScene = (scene: { kind: OverlaySceneKind; seconds: number } & OverlaySceneExtra) => {
    if (!gameId) return;
    webSocketService.send(SocketIOClientEvents.OVERLAY_SCENE_SET, { gameId, ...scene });
  };
  return (
    <>
      <MetaHelmet
        pageTitle="Create Cricket Scorecard"
        canonical={location.pathname}
        description="Create a cricket match, set overs and teams, then score every ball live with wickets, extras, and shareable match links."
        keywords="create cricket scorecard, cricket scoring app, track cricket score live, cricket overs tracker, cricket match scoring"
        robots="noindex,follow"
      />
      {/* Ads disabled on interactive scoring screens to comply with AdSense content policies */}
      <Box
        sx={{
          // Fill the space left under the app bar rather than adding a
          // second full screen height (which caused a needless scrollbar,
          // most visibly on iOS).
          flex: 1,
          minHeight: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          position: "relative",
          overflowX: "hidden",
        }}
      >
        <LoadingOverlay isLoading={isLoading} />
        <AppBarSection
          gameId={gameId}
          confirmBeforeLeave={score > 0 || wickets > 0 || targetOvers > 0}
          onLeaveGame={sendGameEndOnce}
          onHomeNavigate={() => {
            const shouldPromptLeave =
              score > 0 || wickets > 0 || targetOvers > 0;
            if (shouldPromptLeave) {
              setLeaveConfirmOpen(true);
              return;
            }
            sendGameEndOnce();
            window.location.replace("/");
          }}
          onShare={handleShare}
          onMoveScoring={hasNewAppFeatures() && gameId && targetOvers > 0 && !winningTeam ? () => setMoveOpen(true) : undefined}
          // Cards for the TV view: every match. The overlay link for OBS and
          // the like: only matches scored with players.
          onStreamControls={gameId ? () => setStreamControlsOpen(true) : undefined}
          streamOverlayEnabled={hasRosteredMode}
          onReset={test ? () => setRestartOpen(true) : onOpenResetScoreModal}
          onShowHistory={onOpenHistoryModal}
          onShowPlayerScorecard={
            hasRosteredMode
              ? () => {
                  setPlayerPreferencesOnlyFlow(false);
                  setPlayerPreferencesTrigger(0);
                  onOpenPlayerScorecardModal();
                }
              : undefined
          }
          onShowPlayerPreferences={
            hasRosteredMode
              ? () => {
                  setPlayerPreferencesOnlyFlow(true);
                  setPlayerPreferencesTrigger((prev) => prev + 1);
                  onOpenPlayerScorecardModal();
                }
              : undefined
          }
          onSaveMatch={
            AuthService.isLoggedIn() && targetOvers > 0
              ? () => handleSaveMatch()
              : undefined
          }
          isShareModalOpen={isShareModalOpen}
          shareTeams={teams}
          shareUrl={shareUrl}
          setShareModalOpen={setShareModalOpen}
          makeShareImage={() => {
            if (testNow) {
              return matchStoryCard({
                heading: tournamentContext?.tournamentName || `${teams[0]} vs ${teams[1]}`,
                live: !winningTeam,
                teams: teams.map((name) => ({ name, score: testScoreLine(testNow, name) || undefined, batting: !winningTeam && name === battingTeam })),
                status: winningTeam ? winningResultText : [testShown?.day, testShown?.situation].filter(Boolean).join(" · "),
                url: shareUrl,
              });
            }
            // teams never rotate: teams[0] bats first, teams[1] chases.
            const chasing = targetScore > 0;
            const overs = `${currentOver}.${currentBallOfOver}`;
            const balls = currentOver * ballsPerOver + currentBallOfOver;
            const crr = balls ? ((score * ballsPerOver) / balls).toFixed(2) : "0.00";
            return matchStoryCard({
              heading: tournamentContext?.tournamentName || `${teams[0]} vs ${teams[1]}`,
              live: !winningTeam,
              teams: [
                chasing
                  ? { name: teams[0], score: String(firstInningsRuns({ targetScore, rain })) }
                  : { name: teams[0], score: `${score}/${wickets}`, overs, batting: true },
                chasing
                  ? { name: teams[1], score: `${score}/${wickets}`, overs, batting: true }
                  : { name: teams[1] },
              ],
              status: winningTeam
                ? winningResultText
                : chasing
                  ? `${teams[1]} need ${Math.max(targetScore - score, 0)} runs${isRevisedTarget({ targetScore, rain }) ? `. ${revisedTargetText({ targetScore, rain, totalBalls, targetOvers, matchLengthMode })}` : ""}`
                  : `Current run rate ${crr}`,
              url: shareUrl,
            });
          }}
          onChangeOvers={
            canChangeOvers ? () => setChangeOversModalOpen(true) : undefined
          }
          onRain={canUseRain ? () => setRainOpen(true) : undefined}
          onTestMatch={test && !winningTeam ? () => setTestMenuOpen(true) : undefined}
          onChangeBatters={
            canChangeBatters ? () => setChangeBattersOpen(true) : undefined
          }
          onChangeBowler={
            canChangeBowler ? () => setChangeBowlerOpen(true) : undefined
          }
          shotTracking={hasRosteredMode && shotTracking}
          onToggleShotTracking={
            // Wagon wheel needs batters, so only offer it in matches with players.
            hasRosteredMode && targetOvers > 0 && !winningTeam
              ? () => {
                  setShotTracking((prev) => !prev);
                  setPendingShot(null);
                }
              : undefined
          }
          onEndInning={
            targetOvers > 0 && !targetScore && !test
              ? // Forces the innings-1 -> innings-2 transition early — not a
                // reason to abandon a super over in progress.
                () => beginChase()
              : undefined
          }
          onEndGame={() => {
            resetAllState({});
            navigate("/");
          }}
        />
        {pendingShot && shotTracking && hasRosteredMode && (
          <ShotDirectionPicker
            open
            batter={pendingShot.batter}
            runs={pendingShot.runs}
            leftHanded={pickerHand.leftHanded}
            handFromProfile={pickerHand.source === "profile"}
            onLeftHandedChange={(lh) => {
              const batter = pendingShot.batter;
              if (batter) setLeftHandedBatters((prev) => ({ ...prev, [batter]: lh }));
            }}
            onPick={(shot) => {
              recordShot(pendingShot.event, pendingShot.team, shot);
              setPendingShot(null);
            }}
            onSkip={() => setPendingShot(null)}
            onStopTracking={() => {
              setShotTracking(false);
              setPendingShot(null);
            }}
          />
        )}
        <PlayerSheet
          target={sheetTarget}
          onClose={() => setSheetTarget(null)}
          snapshot={{ teams, recentEventsByTeams: mergedEventsByTeam, playerRosterByTeam, winningTeam, matchLengthMode, test }}
          ballsPerOver={ballsPerOver}
          preview={sheetTarget ? previewOf(sheetTarget.team, sheetTarget.name) : undefined}
          hideProfileLink
        />
        {editingShot && (
          <ShotDirectionPicker
            open
            batter={editingShot.event.striker}
            runs={editingShot.event.value}
            context={t("Over {{over}}, ball {{ball}}", { over: editingShot.over + 1, ball: editingShot.ball })}
            initialShot={editingShot.event.shot ?? null}
            leftHanded={editingHand.leftHanded}
            handFromProfile={editingHand.source === "profile"}
            onLeftHandedChange={(lh) => {
              const batter = editingShot.event.striker;
              if (batter) setLeftHandedBatters((prev) => ({ ...prev, [batter]: lh }));
            }}
            onPick={(shot) => {
              recordShot(editingShot.event, editingShot.team, shot);
              setEditingShot(null);
            }}
            onClear={
              editingShot.event.shot
                ? () => {
                    recordShot(editingShot.event, editingShot.team, null);
                    setEditingShot(null);
                  }
                : undefined
            }
            onSkip={() => setEditingShot(null)}
          />
        )}
        {isChangeOversModalOpen && canChangeOvers && (
          <ChangeOversModal
            open
            matchLengthMode={matchLengthMode}
            targetOvers={targetOvers}
            totalBalls={totalBalls}
            currentOver={currentOver}
            currentBallOfOver={currentBallOfOver}
            onClose={() => setChangeOversModalOpen(false)}
            onSubmit={(next) => {
              setTargetOvers(next.targetOvers);
              setTotalBalls(next.totalBalls);
              setChangeOversModalOpen(false);
            }}
          />
        )}
        {isRainOpen && canUseRain && (
          <RainModal
            stage={rainStage}
            teams={teams}
            matchLengthMode={matchLengthMode}
            totalBalls={totalBalls}
            targetScore={targetScore}
            score={score}
            at={{ bowled: ballsBowledThisInnings, wickets, events: eventsThisInnings }}
            rain={rain}
            first={firstForRain}
            smallTeams={teams.some((team) =>
              hasRosteredMode ? (playerRosterByTeam[team] ?? []).length < 11 : (allOutAt?.[team] ?? DEFAULT_ALL_OUT) < DEFAULT_ALL_OUT,
            )}
            onClose={() => setRainOpen(false)}
            onCutFirst={(next, balls) => {
              setRain(next);
              setTotalBalls(balls);
              setTargetOvers(Math.ceil(balls / ballsPerOver));
              setRainOpen(false);
            }}
            onChase={(next) => {
              setRainOpen(false);
              if (rainStage === "break") {
                onCloseTargetScoreModal();
                openChase(next);
              } else applyChase(next);
            }}
            onNoResult={() => {
              setRainOpen(false);
              onCloseTargetScoreModal();
              setWinningTeam(NO_RESULT);
            }}
            onUndo={takeBackRain}
          />
        )}
        {dummy && (
          <DummyMatchBar
            balls={eventsThisInnings}
            ready={dummyGoesOn && !isOpenNextBowlerModal && Boolean(activePlayers.striker && activePlayers.nonStriker && activePlayers.bowler)}
            needsBowler={dummyGoesOn && isOpenNextBowlerModal}
            onPlaying={setDummyPlaying}
            onRuns={(runs) => handleEventNew("run", runs)}
            onBowler={() => {
              // The next of the last five in the list, never the same one twice.
              const five = bowlingPlayers.slice(-5);
              const last = five.indexOf(pendingNextOverState?.previousBowler ?? "");
              confirmNextBowler(five[(last + 1) % five.length]);
            }}
            meter={dummyMeterRef}
          />
        )}
        <MainScoreSection
          score={score}
          wickets={wickets}
          currentOver={currentOver}
          currentBallOfOver={currentBallOfOver}
          targetOvers={targetOvers}
          matchLengthMode={matchLengthMode}
          totalBalls={totalBalls}
          targetScore={targetScore}
          rain={rain}
          test={testShown}
          remainingBalls={remainingBalls}
          teams={teams}
          eventsToShow={eventsToShow}
          recentEventsStatusMessage={recentEventsStatusMessage}
          recentEventsLabel={recentEventsLabel}
          currentStriker={hasRosteredMode ? currentStrikerStats : undefined}
          currentNonStriker={hasRosteredMode ? currentNonStrikerStats : undefined}
          currentBowler={hasRosteredMode ? currentBowlerStats : undefined}
          currentPartnership={currentPartnership}
          onEditBatters={canChangeBatters ? () => setChangeBattersOpen(true) : undefined}
          onEditBowler={canChangeBowler ? () => setChangeBowlerOpen(true) : undefined}
          onPlayerClick={
            hasRosteredMode
              ? (name, role) => setSheetTarget({ name, team: role === "batter" ? battingTeam : bowlingTeam })
              : undefined
          }
          previewSlot={
            hasRosteredMode && !winningTeam ? (
              <NewPlayerPreview
                battingTeam={battingTeam}
                bowlingTeam={bowlingTeam}
                striker={activePlayers.striker}
                nonStriker={activePlayers.nonStriker}
                bowler={activePlayers.bowler}
                inningsEvents={Object.values(mergedEventsByTeam[battingTeam] ?? {}).flat()}
                lookup={previewOf}
                compact
              />
            ) : null
          }
          shotTracking={shotTracking}
          onToggleShotTracking={
            hasRosteredMode && targetOvers > 0 && !winningTeam
              ? () => {
                  setShotTracking((prev) => !prev);
                  setPendingShot(null);
                }
              : undefined
          }
          onDroppedCatch={canMarkDrop ? openDroppedCatch : undefined}
          handleEventNew={handleEventNew}
          undoLastEvent={undoLastEvent}
        />
        {hasRosteredMode && (
          <>
            <PlayerScorecardModal
              open={isOpenPlayerScorecardModal}
              onClose={() => {
                setPlayerPreferencesOnlyFlow(false);
                setPlayerPreferencesTrigger(0);
                onClosePlayerScorecardModal();
              }}
              toolbar={halves ? <Box sx={{ mb: 1 }}><TestHalfTabs value={cardHalf} onChange={setCardHalf} /></Box> : undefined}
              inningNames={test ? (shownHalf ?? { teams }).teams : undefined}
              teams={shownHalf?.teams ?? teams}
              targetScore={shownHalf?.targetScore ?? targetScore}
              targetNote={revisedTargetText({ targetScore, rain, totalBalls, targetOvers, matchLengthMode })}
              matchLengthMode={matchLengthMode}
              playerRosterByTeam={playerRosterByTeam}
              playerScorecardByTeam={shownHalf?.playerScorecardByTeam ?? playerScorecardByTeam}
              recentEventsByTeams={shownHalf?.recentEventsByTeams ?? mergedEventsByTeam}
              striker={shownHalf ? undefined : activePlayers.striker}
              bowler={shownHalf ? undefined : activePlayers.bowler}
              editable={!shownHalf}
              onChangeBowler={() => {
                if (!canChangeBowler) return;
                onClosePlayerScorecardModal();
                setChangeBowlerOpen(true);
              }}
              canChangeBowler={canChangeBowler}
              onAddPlayer={addPlayer}
              onRemovePlayer={removePlayer}
              canRemovePlayer={canRemovePlayer}
              hidePreferencesButton
              openPreferencesTrigger={playerPreferencesTrigger}
              preferencesOnly={isPlayerPreferencesOnlyFlow}
              onClosePreferencesOnly={() => {
                setPlayerPreferencesOnlyFlow(false);
                setPlayerPreferencesTrigger(0);
                onClosePlayerScorecardModal();
              }}
              footer={
                <MatchCentre
                  teams={shownHalf?.teams ?? teams}
                  recentEventsByTeams={shownHalf?.recentEventsByTeams ?? mergedEventsByTeam}
                  wholeMatch={testNow ?? undefined}
                  targetScore={shownHalf?.targetScore ?? targetScore}
                  totalBalls={test ? 0 : totalBalls || targetOvers * ballsPerOver}
                  firstInningsBalls={rain?.firstBalls}
                  ballsPerOver={ballsPerOver}
                  playerRosterByTeam={playerRosterByTeam}
                  allOutAt={allOutAt}
                  winningTeam={winningTeam}
                />
              }
            />
            <OpeningPlayersModal
              open={isOpenOpeningPlayersModal}
              battingTeam={battingTeam}
              bowlingTeam={bowlingTeam}
              battingPlayers={battingPlayers}
              bowlingPlayers={bowlingPlayers}
              striker={openingPlayersSelection.striker}
              nonStriker={openingPlayersSelection.nonStriker}
              bowler={openingPlayersSelection.bowler}
              onChange={setOpeningPlayersSelection}
              onAddPlayer={addPlayer}
              onBack={
                // Only a friendly match has a setup screen to go back to.
                !tournamentContext && !targetScore && !isTieBreakerActive && eventsThisInnings === 0
                  ? () => {
                      onCloseOpeningPlayersModal();
                      setTargetOvers(0);
                    }
                  : undefined
              }
              onConfirm={() => {
                const sanitized = sanitizeActivePlayers(
                  openingPlayersSelection,
                );
                if (
                  sanitized.striker &&
                  (sanitized.nonStriker || singlePlayerModeEnabled) &&
                  sanitized.bowler &&
                  (singlePlayerModeEnabled ||
                    sanitized.striker !== sanitized.nonStriker)
                ) {
                  setOpeningPlayersSelection(sanitized);
                  setActivePlayers(sanitized);
                  setBowlerPick((n) => n + 1);
                  onCloseOpeningPlayersModal();
                }
              }}
            />
            <NextBowlerModal
              // The ball that ends an innings also ends an over: no next bowler then.
              open={isOpenNextBowlerModal && !dummyPlaying && !isInningsBallsComplete && !isAllOut && !winningTeam}
              bowlers={bowlingPlayers}
              figures={playerScorecardByTeam[bowlingTeam]?.bowling}
              ballsPerOver={ballsPerOver}
              likely={(recentEvents[currentOver - 2] ?? []).find((event) => event.bowler)?.bowler}
              taken={[...battingPlayers, ...bowlingPlayers]}
              onAddPlayer={(name) => addPlayer(bowlingTeam, name)}
              onUndo={canUndoLastBall ? undoFromPopup : undefined}
              currentBowler={
                isManualBowlerChange
                  ? previousOverBowler
                  : (pendingNextOverState?.previousBowler ??
                    activePlayers.bowler)
              }
              onConfirm={confirmNextBowler}
            />
          </>
        )}
        <ChangeBowlerModal
          open={isChangeBowlerOpen}
          currentBowler={activePlayers.bowler}
          bowlers={bowlingPlayers}
          previousOverBowler={previousOverBowler}
          ballsThisOver={deliveriesThisOver}
          onConfirm={applyChangeBowler}
          onClose={() => setChangeBowlerOpen(false)}
        />
        <ChangeBattersModal
          open={isChangeBattersOpen}
          striker={activePlayers.striker}
          nonStriker={activePlayers.nonStriker}
          candidates={changeBatterCandidates}
          battedThisInnings={battedThisInnings}
          hasBallsBowled={battedThisInnings.length > 0}
          allowSinglePlayerMode={singlePlayerModeEnabled}
          onConfirm={applyChangeBatters}
          onClose={() => setChangeBattersOpen(false)}
        />
        <DroppedCatchModal
          open={droppedCatchOpen && canMarkDrop}
          ball={
            lastBall
              ? `${lastBall.bowler ?? ""} ${t("to")} ${lastBall.striker ?? ""}, ${getEventTotalRuns(lastBall)} ${t(getEventTotalRuns(lastBall) === 1 ? "run" : "runs")}`
              : ""
          }
          fielders={bowlingPlayers}
          current={lastBall?.dropped}
          onConfirm={(fielder) => {
            if (lastBall) {
              const { dropped: _removed, ...rest } = lastBall;
              patchBall(lastBall, battingTeam, fielder ? { ...rest, dropped: fielder } : rest);
            }
            setDroppedCatchOpen(false);
          }}
          onClose={() => setDroppedCatchOpen(false)}
        />
        <WicketDetailsModal
          open={isOpenWicketDetailsModal}
          striker={hasRosteredMode ? activePlayers.striker : ""}
          nonStriker={hasRosteredMode ? activePlayers.nonStriker : ""}
          fieldingPlayers={hasRosteredMode ? bowlingPlayers : []}
          bowler={activePlayers.bowler}
          lastKeeper={lastKeeper}
          availableIncomingBatters={
            hasRosteredMode ? availableIncomingBatters : []
          }
          takenNames={[...battingPlayers, ...bowlingPlayers]}
          onAddBatter={hasRosteredMode ? (name) => addPlayer(battingTeam, name) : undefined}
          allowSinglePlayerMode={singlePlayerModeEnabled}
          initialWicketType={pendingWicketEvent?.forcedWicketType}
          lockWicketType={pendingWicketEvent?.lockWicketType}
          overEndsAfterThisBall={
            pendingWicketEvent?.extra_type !== "no-ball-extra" &&
            currentBallOfOver + 1 >= ballsPerOver
          }
          onConfirm={({
            outBatsman,
            incomingBatsman,
            wicketType,
            dismissalBy,
            runOutRuns,
            runOutEnd,
            offWide,
          }) => {
            if (!pendingWicketEvent) return;
            if (wicketType === "retired-hurt") {
              if (
                hasRosteredMode &&
                (![activePlayers.striker, activePlayers.nonStriker].includes(outBatsman) ||
                  (incomingBatsman && !battingPlayers.includes(incomingBatsman)))
              ) {
                return;
              }
              retireBatter(outBatsman, incomingBatsman);
              setPendingWicketEvent(null);
              onCloseWicketDetailsModal();
              return;
            }
            const effectiveWicketType =
              pendingWicketEvent.forcedWicketType ?? wicketType;
            const wicketRuns =
              (effectiveWicketType === "run-out"
                ? Math.max(0, runOutRuns ?? 0)
                : pendingWicketEvent.value) + (offWide ? 1 : 0);
            const hasIncoming = Boolean(incomingBatsman);
            if (hasRosteredMode) {
              if (
                ![activePlayers.striker, activePlayers.nonStriker].includes(
                  outBatsman,
                ) ||
                (hasIncoming &&
                  !battingPlayers.includes(incomingBatsman as string)) ||
                (hasIncoming &&
                  (incomingBatsman === activePlayers.striker ||
                    incomingBatsman === activePlayers.nonStriker))
              ) {
                return;
              }
            }
            if (
              ["caught", "run-out", "stumped"].includes(effectiveWicketType) &&
              hasRosteredMode &&
              (!dismissalBy || !bowlingPlayers.includes(dismissalBy))
            ) {
              return;
            }
            processEvent("wicket", wicketRuns, offWide ? "wide" : pendingWicketEvent.extra_type, {
              outBatsman,
              incomingBatsman,
              wicketType: effectiveWicketType,
              dismissalBy,
              runOutEnd: effectiveWicketType === "run-out" ? runOutEnd : undefined,
            });
            setPendingWicketEvent(null);
            onCloseWicketDetailsModal();
            onCloseNoBallModal();
          }}
          onClose={() => {
            setPendingWicketEvent(null);
            onCloseWicketDetailsModal();
          }}
        />
        <ModalsSection
          isOpen={isOpen}
          onClose={onClose}
          setTargetOvers={setTargetOvers}
          isOpenNoBallModal={isOpenNoBallModal}
          onCloseNoBallModal={onCloseNoBallModal}
          handleEventNew={handleEventNew}
          isOpenResetScoreModal={isOpenResetScoreModal}
          onCloseResetScoreModal={onCloseResetScoreModal}
          resetAllState={resetAllState}
          isOpenTargetScoreModal={isOpenTargetScoreModal}
          nextChase={nextChase}
          onBeginChase={() => beginChase()}
          onUndoLastBall={canUndoLastBall ? undoFromPopup : undefined}
          onRainAtBreak={canUseRain ? () => setRainOpen(true) : undefined}
          test={Boolean(test)}
          earlierInnings={halves?.[0]}
          endsHere={Boolean(test) || winningTeam === NO_RESULT || (winningTeam === "Tied" && Boolean(rain?.stopped))}
          teams={teams}
          onCloseTargetScoreModal={onCloseTargetScoreModal}
          isOpenMatchWinnerModal={isOpenMatchWinnerModal}
          winningTeam={winningTeam}
          teamsArr={teams}
          onCloseMatchWinnerModal={onCloseMatchWinnerModal}
          setTeamNameModalOpen={setTeamNameModalOpen}
          isOpenHistoryModal={isOpenHistoryModal}
          onEditShot={
            hasRosteredMode && !winningTeam
              ? (team, over, index, event) => {
                  const ball =
                    (mergedEventsByTeam[team]?.[over] ?? [])
                      .slice(0, index + 1)
                      .filter(isLegalDelivery).length ||
                    index + 1;
                  setEditingShot({ event, team, over, ball });
                }
              : undefined
          }
          onCloseHistoryModal={onCloseHistoryModal}
          recentEventsByTeams={recentEventsByTeams}
          winningResultText={winningResultText}
          playerOfTheMatch={playerOfTheMatch}
          onFinalizeMatch={async (winner) => {
            const snapshot = getMatchSnapshot();

            if (winner === "Tied" && !snapshot.rain?.stopped && !snapshot.test) {
              // Don't save or finalize anything yet — a tie isn't the end
              // of the game, it just means a super over is next. Freeze
              // this phase's data so it isn't lost once resetAllState()
              // clears the live score for the super over, and let the
              // caller start it.
              if (!regulationSnapshotRef.current) {
                regulationSnapshotRef.current = snapshot;
              } else {
                tiedSuperOversRef.current = [
                  ...tiedSuperOversRef.current,
                  toSuperOverPhase(snapshot, "Tied"),
                ];
              }
              superOverBroadcastRef.current = {
                regulation: regulationSnapshotRef.current,
                completed: [...tiedSuperOversRef.current],
              };
              setIsTieBreakerActive(true);
              return undefined;
            }

            // A real winner. If a tie sent us into one or more super overs,
            // fold the frozen regulation-match snapshot and every super
            // over phase into a single ScoreState so the whole thing saves
            // and reports as one game, not a separate match per phase.
            const isDecidedBySuperOver = Boolean(regulationSnapshotRef.current);
            const finalSnapshot: ScoreState = isDecidedBySuperOver
              ? {
                  ...(regulationSnapshotRef.current as ScoreState),
                  winningTeam: winner,
                  superOvers: [
                    ...tiedSuperOversRef.current,
                    toSuperOverPhase(snapshot, winner),
                  ],
                }
              : snapshot;
            clearSuperOverContext();

            if (dummyRef.current) {
              await handleSaveMatch(winner, { snapshotOverride: finalSnapshot });
              return undefined;
            }
            const record = saveCompletedMatch(
              {
                ...finalSnapshot,
                winningTeam: winner,
              },
              winner,
              tournamentContext ? {} : { phoneOnly: true, clientMatchId: savedMatchClientIdRef.current || gameId },
            );
            const savedMatch = await handleSaveMatch(winner, {
              snapshotOverride: finalSnapshot,
              // MatchOverDialog says it in its own words.
              silent: !tournamentContext && !AuthService.isLoggedIn(),
            });
            if (!tournamentContext) {
              if (savedMatch) markMatchKept(record.id);
              // Not when the match was moved to another phone meanwhile.
              if (!movedReason) setFinished(record);
              return undefined;
            }
            askForRatingAfter(finalSnapshot);

            const winnerTeam =
              tournamentContext.team1.name === winner
                ? tournamentContext.team1
                : tournamentContext.team2.name === winner
                  ? tournamentContext.team2
                  : null;
            if (!winnerTeam && hasWinner(winner)) {
              // Can't identify the winning team against the tournament's
              // roster, so there's nothing to sync — but the match itself
              // was already saved above. Don't strand the user behind a
              // modal that can never succeed; let it close normally.
              setSaveNotice({
                open: true,
                severity: "error",
                message: t("Match saved, but tournament result sync failed."),
              });
              return undefined;
            }

            try {
              await TournamentService.completeMatch(
                tournamentContext.tournamentId,
                tournamentContext.tournamentMatchId,
                {
                  winnerTeamId: winnerTeam?.id,
                  winnerTeamName: winner,
                  resultText: getWinningSummaryFromSnapshot(
                    finalSnapshot,
                    winner,
                  ).resultText,
                  scorerMatchId:
                    savedMatch?.clientMatchId ??
                    savedMatchClientIdRef.current ??
                    gameId,
                  snapshot: {
                    ...finalSnapshot,
                    winningTeam: winner,
                  },
                  // (The server works a Test match out from its four innings.)
                  statistics: finalSnapshot.test ? undefined : buildTournamentCompletionStatistics({
                    ...finalSnapshot,
                    winningTeam: winner,
                  }),
                },
              );
              sessionStorage.removeItem(TOURNAMENT_SCORER_SETUP_KEY);
              setSaveNotice({
                open: true,
                severity: "success",
                message: t("Tournament result synced."),
              });
              // Handed only this match: the tournament page isn't theirs to open.
              if (tournamentContext.role === "guest") {
                navigate(`/join-game/${gameId}`);
                return false;
              }
              // The tournament page opens the Man of the Match picker for it.
              navigate(`/tournaments/${tournamentContext.tournamentId}`, {
                state: { justCompletedMatchId: tournamentContext.tournamentMatchId },
              });
              return false;
            } catch {
              // The match is already saved (handleSaveMatch above) — only
              // the tournament-side sync failed (e.g. the user logged out
              // mid-match, so the request had no valid session). Surface
              // the error but still let the winner modal close and reset
              // state normally, instead of leaving it stuck forever since
              // a retry here would just fail the same way.
              setSaveNotice({
                open: true,
                severity: "error",
                message: t("Match saved, but tournament result sync failed."),
              });
              return undefined;
            }
          }}
        />
        {finished && !isOpenMatchWinnerModal && <MatchOverDialog match={finished} onClose={() => setFinished(null)} />}
        {testBreak && testNow && !isOpenMatchWinnerModal && (
          <TestBreakModal
            state={testNow}
            allOut={isAllOut}
            onStart={startTestInnings}
            onUndo={canUndoLastBall ? undoFromPopup : undefined}
            onClose={() => setDeclaring(false)}
            onStopPlay={() => setTestMenuOpen(true)}
          />
        )}
        {testMenuOpen && test && !winningTeam && (
          <TestMatchModal
            test={test}
            situation={[testShown?.scores, testShown?.situation].filter(Boolean).join(" · ")}
            onDeclare={
              canDeclare
                ? () => {
                    setTestMenuOpen(false);
                    setDeclaring(true);
                  }
                : undefined
            }
            onPause={pauseTest}
            onResume={() => {
              resumeTest();
              setTestMenuOpen(false);
            }}
            onDraw={() => {
              setTestMenuOpen(false);
              setDeclaring(false);
              setWinningTeam(DRAW);
            }}
            onClose={() => setTestMenuOpen(false)}
          />
        )}
        <ConfirmDialog
          open={restartOpen}
          title={t("Start this match again?")}
          content={t("Every ball of all innings is removed. This can't be undone.")}
          cancelText={t("Keep scoring")}
          confirmText={t("Start again")}
          onClose={() => setRestartOpen(false)}
          onConfirm={restartTest}
        />
        <Snackbar
          open={saveNotice.open}
          autoHideDuration={2400}
          onClose={() => setSaveNotice((prev) => ({ ...prev, open: false }))}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
        >
          <Alert
            severity={saveNotice.severity}
            variant="filled"
            onClose={() => setSaveNotice((prev) => ({ ...prev, open: false }))}
            sx={{ fontWeight: 800 }}
          >
            {saveNotice.message}
          </Alert>
        </Snackbar>
        <ConfirmDialog
          open={isLeaveConfirmOpen}
          title="Unsaved changes"
          content="You have unsaved changes. Are you sure you want to leave?"
          cancelText="Stay"
          confirmText="Leave"
          onClose={() => setLeaveConfirmOpen(false)}
          onConfirm={() => {
            setLeaveConfirmOpen(false);
            sendGameEndOnce();
            window.location.replace("/");
          }}
        />
        <MoveScoringDialog
          open={moveOpen}
          onClose={() => setMoveOpen(false)}
          code={gameId}
          clientMatchId={savedMatchClientIdRef.current || gameId}
          isTournament={/^T[A-Z0-9]{6}$/.test(gameId)}
        />
        <ScoringPaceNotice
          step={paceStep}
          onClose={() => setPaceStep(null)}
          onUndo={
            canUndoLastBall
              ? () => {
                  undoFromPopup();
                  if (paceStep !== "mistake") setPaceStep(null);
                }
              : undefined
          }
          onCatchingUp={() => {
            paceGuard.catchingUp();
            setPaceStep(null);
          }}
          onMistake={() => {
            paceGuard.reset();
            setPaceStep("mistake");
          }}
        />
        <ScoringMovedDialog
          reason={movedReason}
          onTakeOver={takeScoringHere}
          onWatch={() => navigate(`/join-game/${gameId}`)}
          onLeave={() => navigate(tournamentContext?.tournamentId && tournamentContext.role !== "guest" ? `/tournaments/${tournamentContext.tournamentId}` : "/")}
        />
        <StreamControlsDialog
          open={streamControlsOpen}
          onClose={() => setStreamControlsOpen(false)}
          onSend={sendOverlayScene}
          preview={streamPreview}
          theme={streamTheme}
          bar={streamBar}
          onBar={(bar) => {
            setStreamBar(bar);
            saveStreamBar(bar);
          }}
          onTheme={(theme) => {
            setStreamTheme(theme);
            saveStreamTheme(theme);
          }}
          squads={teams.slice(0, 2).map((team) => ({ team, players: playerRosterByTeam[team] ?? [] }))}
          onField={[
            ...(activePlayers.striker ? [{ team: battingTeam, name: activePlayers.striker }] : []),
            ...(activePlayers.nonStriker ? [{ team: battingTeam, name: activePlayers.nonStriker }] : []),
            ...(activePlayers.bowler ? [{ team: bowlingTeam, name: activePlayers.bowler }] : []),
          ]}
          isTournament={/^T[A-Z0-9]{6}$/.test(gameId)}
          sponsors={streamSponsors}
          chasing={test ? inningsNo > 1 : targetScore > 0}
          hasShots={shotTracking}
          withPlayers={hasRosteredMode}
          onGetOverlayLink={
            hasRosteredMode
              ? () => {
                  setStreamControlsOpen(false);
                  handleShare();
                }
              : undefined
          }
        />
      </Box>
    </>
  );
};

export default CricketScorer;
