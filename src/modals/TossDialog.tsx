import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Dialog, IconButton } from "@mui/material";
import { CloseSharp, TuneRounded, VolumeOffRounded, VolumeUpRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";
import { getStoredAppPreferences } from "../utils/appPreferences";
import { buzz, isTossMuted, playBoom, playFlick, playStep, setTossMuted } from "../utils/tossSound";
import StepsWalk, { stepCount, stepTimes } from "./toss/StepsWalk";
import { Boom, Confetti, SpeedLines, StageLights } from "./toss/TossEffects";
import type { PreMatchToss } from "../types/cricket";
import TossPicker from "./toss/TossPicker";
import { FlipObject, OBJECT_SIZE, savedTossKind, saveTossKind, TOSS_KINDS, type TossKindId } from "./toss/tossKinds";

type Side = 0 | 1;
type Team = 1 | 2;

interface TossDialogProps {
  open: boolean;
  team1: string;
  /** Calls, unless the other team is picked. */
  team2: string;
  onClose: () => void;
  onDone: (winner: string, choice: "bat" | "ball") => void;
  /** Every step of the toss, for people watching the link; undefined when it is closed. */
  onStage?: (stage: PreMatchToss | undefined) => void;
}

const FLIGHT_MS = 2200;
/** It hits the ground at 82% of the flight; everything booms then. */
const IMPACT_MS = Math.round(FLIGHT_MS * 0.82);
const wantsLessMotion = () =>
  getStoredAppPreferences().reducedMotion ||
  (typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches));

/** The toss, full screen: call it, it flies up at you and lands with a bang. The settings change what is tossed. */
const TossDialog: React.FC<TossDialogProps> = ({ open, team1, team2, onClose, onDone, onStage }) => {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<"call" | "flying" | "landed">("call");
  const [kindId, setKindId] = useState<TossKindId>(savedTossKind);
  const [picking, setPicking] = useState(false);
  // Calls the side, or takes the first step.
  const [callingTeam, setCallingTeam] = useState<Team>(2);
  const [call, setCall] = useState<Side>(0);
  const [result, setResult] = useState<Side>(0);
  const [winningTeam, setWinningTeam] = useState<Team>(1);
  const [muted, setMuted] = useState(isTossMuted);
  const [calm, setCalm] = useState(false);
  const timers = useRef<number[]>([]);
  const stopTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => {
    if (open) {
      setPhase("call");
      setPicking(false);
      setCallingTeam(2);
      setCalm(wantsLessMotion());
    }
    return stopTimers;
  }, [open]);

  const kind = TOSS_KINDS.find((item) => item.id === kindId) ?? TOSS_KINDS[0];
  const isSteps = !kind.sides;
  const nameOf = (team: Team) => (team === 1 ? team1 : team2);
  const caller = nameOf(callingTeam);
  const winner = nameOf(winningTeam);

  const onStageRef = useRef(onStage);
  onStageRef.current = onStage;
  useEffect(() => {
    onStageRef.current?.(
      open
        ? {
            phase,
            kind: kindId,
            caller,
            ...(phase !== "call" && !isSteps ? { call } : {}),
            // Only once it has landed: nobody watching knows before the captains do.
            ...(phase === "landed" ? { winner, ...(isSteps ? {} : { result }) } : {}),
          }
        : undefined,
    );
  }, [open, phase, kindId, caller, call, result, winner, isSteps]);

  const land = (after: number) => {
    timers.current.push(
      window.setTimeout(() => {
        setPhase("landed");
        playBoom(kind.sound);
        buzz([90, 40, 50]);
      }, after),
    );
  };

  const flip = (side: Side) => {
    if (phase !== "call") return;
    const landsOn: Side = Math.random() < 0.5 ? 0 : 1;
    setCall(side);
    setResult(landsOn);
    setWinningTeam(side === landsOn ? callingTeam : callingTeam === 1 ? 2 : 1);
    setPhase("flying");
    playFlick(kind.sound);
    buzz(20);
    land(calm ? 500 : IMPACT_MS);
  };

  const walk = () => {
    if (phase !== "call") return;
    // The winner is drawn first, so going first gives no edge.
    const wins: Team = Math.random() < 0.5 ? 1 : 2;
    setWinningTeam(wins);
    setPhase("flying");
    const times = stepTimes(stepCount(callingTeam, wins));
    if (!calm) {
      times.slice(0, -1).forEach((at) => {
        timers.current.push(
          window.setTimeout(() => {
            playStep();
            buzz(15);
          }, at),
        );
      });
    }
    land(calm ? 500 : times[times.length - 1]);
  };

  const landed = phase === "landed";
  const boom = landed && !calm;
  const moving = phase !== "call" && !calm && !isSteps;
  // A bat turns round its handle, the rest over the top.
  const axis = kindId === "bat" ? "Y" : "X";
  const faceTurn = result === 1 ? 180 : 0;
  const endTurn = 360 * 7 + faceTurn;

  const goldButtonSx = {
    minHeight: { xs: 52, sm: 60 },
    px: 1.5,
    py: 1,
    borderRadius: 3,
    fontFamily: "inherit",
    fontWeight: 900,
    fontSize: "calc(17px * var(--app-font-scale, 1))",
    color: BOARD.green,
    background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
    transition: "transform 0.12s",
    "&:active": { transform: "scale(0.96)" },
    "&:focus-visible": { outline: "3px solid #fff", outlineOffset: 3 },
  } as const;
  const topButtonSx = {
    width: 44,
    height: 44,
    color: "#fff",
    background: "rgba(255,255,255,0.1)",
    "&:hover": { background: "rgba(255,255,255,0.2)" },
  } as const;

  return (
    <Dialog open={open} onClose={() => (picking ? setPicking(false) : onClose())} fullScreen aria-label={t("Toss")}>
      <Box
        sx={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          color: "#fff",
          background: "radial-gradient(90% 60% at 50% 38%, #24624e 0%, #0f2e25 48%, #061411 100%)",
        }}
      >
        {!calm && <StageLights />}
        {moving && phase === "flying" && <SpeedLines ms={FLIGHT_MS} />}
        {boom && <Confetti />}
        <Box
          sx={{
            position: "relative",
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            animation: boom ? "tossShake 0.5s linear" : "none",
            "@keyframes tossShake": {
              "0%": { transform: "translate(0, 0)" },
              "10%": { transform: "translate(-12px, 10px) rotate(-0.8deg)" },
              "25%": { transform: "translate(11px, -8px) rotate(0.7deg)" },
              "40%": { transform: "translate(-8px, 6px) rotate(-0.4deg)" },
              "60%": { transform: "translate(5px, -4px)" },
              "80%": { transform: "translate(-2px, 2px)" },
              "100%": { transform: "translate(0, 0)" },
            },
          }}
        >
          <Box sx={{ position: "relative", zIndex: 3, display: "flex", alignItems: "center", gap: 1, p: 2 }}>
            <Box sx={{ flex: 1, fontWeight: 900, fontSize: "calc(20px * var(--app-font-scale, 1))" }}>{t("Toss")}</Box>
            {phase === "call" && (
              <ButtonBase
                data-ga-click="toss_settings"
                aria-label={t("Change what you toss: {{name}}", { name: t(kind.label) })}
                onClick={() => setPicking(true)}
                sx={{
                  ...topButtonSx,
                  width: "auto",
                  px: 1.75,
                  gap: 0.75,
                  borderRadius: 99,
                  fontFamily: "inherit",
                  fontWeight: 800,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  "&:focus-visible": { outline: "2px solid #fff" },
                }}
              >
                <TuneRounded sx={{ fontSize: 20, color: BOARD.goldLight }} />
                {t(kind.label)}
              </ButtonBase>
            )}
            <IconButton
              data-ga-click="toss_sound"
              aria-label={muted ? t("Turn sound on") : t("Turn sound off")}
              onClick={() => {
                setTossMuted(!muted);
                setMuted(!muted);
              }}
              sx={topButtonSx}
            >
              {muted ? <VolumeOffRounded /> : <VolumeUpRounded />}
            </IconButton>
            <IconButton data-ga-click="toss_close" aria-label={t("Close")} onClick={onClose} sx={topButtonSx}>
              <CloseSharp />
            </IconButton>
          </Box>

          {/* The stage */}
          <Box aria-hidden sx={{ position: "relative", flex: 1, minHeight: 210, display: "grid", placeItems: "center" }}>
            {boom && <Boom />}

            {isSteps ? (
              <StepsWalk team1={team1} team2={team2} first={callingTeam} winner={winningTeam} phase={phase} calm={calm} />
            ) : (
              <>
                {/* Shadow on the ground: small and faint while it is up */}
                <Box
                  sx={{
                    position: "absolute",
                    top: `calc(50% + ${OBJECT_SIZE / 2 + 14}px)`,
                    width: OBJECT_SIZE * 0.9,
                    height: 20,
                    borderRadius: "50%",
                    background: "radial-gradient(closest-side, rgba(0,0,0,0.6), transparent)",
                    animation: moving ? `tossShadow ${FLIGHT_MS}ms both` : "none",
                    "@keyframes tossShadow": {
                      "0%, 8%, 82%, 100%": { transform: "scale(1)", opacity: 1 },
                      "48%": { transform: "scale(0.35)", opacity: 0.25 },
                    },
                  }}
                />
                <Box
                  // Changing the thing drops the new one in.
                  key={kindId}
                  sx={{
                    position: "relative",
                    zIndex: 2,
                    perspective: "900px",
                    animation: moving
                      ? `tossFly ${FLIGHT_MS}ms both`
                      : phase === "call"
                        ? "tossDrop 0.55s cubic-bezier(0.2, 1.3, 0.4, 1), tossFloat 2.6s 0.55s ease-in-out infinite"
                        : "none",
                    "@keyframes tossFly": {
                      "0%": { transform: "translateY(0) scale(1)", animationTimingFunction: "ease-in" },
                      "8%": { transform: "translateY(22px) scale(0.88)", animationTimingFunction: "cubic-bezier(0.15, 0.7, 0.4, 1)" },
                      "48%": { transform: "translateY(-15vh) scale(1.8)", animationTimingFunction: "cubic-bezier(0.6, 0, 0.9, 0.4)" },
                      "82%": { transform: "translateY(0) scale(1)" },
                      "85%": { transform: "translateY(6px) scale(1.16, 0.86)", animationTimingFunction: "ease-out" },
                      "91%": { transform: "translateY(-34px) scale(1.05)", animationTimingFunction: "ease-in" },
                      "96%": { transform: "translateY(0) scale(1.04, 0.97)" },
                      "100%": { transform: "translateY(0) scale(1)" },
                    },
                    "@keyframes tossDrop": {
                      from: { transform: "translateY(-50vh) scale(0.6)", opacity: 0 },
                      to: { transform: "translateY(0) scale(1)", opacity: 1 },
                    },
                    "@keyframes tossFloat": {
                      "0%, 100%": { transform: "translateY(0)" },
                      "50%": { transform: "translateY(-10px)" },
                    },
                  }}
                >
                  {/* Sways gently while it waits, and again once it has landed */}
                  <Box
                    sx={{
                      transformStyle: "preserve-3d",
                      animation: phase === "flying" || calm ? "none" : `tossSway 5s ${landed ? "0.6s" : "0s"} ease-in-out infinite`,
                      "@keyframes tossSway": {
                        "0%, 50%, 100%": { transform: "rotateY(0deg) rotateX(0deg)" },
                        "25%": { transform: "rotateY(-30deg) rotateX(7deg)" },
                        "75%": { transform: "rotateY(30deg) rotateX(-7deg)" },
                      },
                    }}
                  >
                    <Box
                      style={{ ["--turn" as string]: `${endTurn}deg` }}
                      sx={{
                        position: "relative",
                        width: OBJECT_SIZE,
                        height: OBJECT_SIZE,
                        transformStyle: "preserve-3d",
                        transform: phase === "call" ? "none" : `rotate${axis}(${faceTurn}deg)`,
                        animation: moving ? `tossSpin${axis} ${FLIGHT_MS}ms both` : "none",
                        "@keyframes tossSpinX": {
                          "0%, 8%": { transform: "rotateZ(0deg) rotateX(0deg)", animationTimingFunction: "linear" },
                          "45%": { transform: "rotateZ(14deg) rotateX(calc(var(--turn) * 0.5))", animationTimingFunction: "linear" },
                          "82%, 100%": { transform: "rotateZ(0deg) rotateX(var(--turn))" },
                        },
                        // The bat also goes end over end, twice.
                        "@keyframes tossSpinY": {
                          "0%, 8%": { transform: "rotateZ(0deg) rotateY(0deg)", animationTimingFunction: "linear" },
                          "82%, 100%": { transform: "rotateZ(720deg) rotateY(var(--turn))" },
                        },
                      }}
                    >
                      <FlipObject kind={kind} labels={kind.sides ? [t(kind.sides[0]), t(kind.sides[1])] : ["", ""]} />
                    </Box>
                  </Box>
                </Box>
              </>
            )}
          </Box>

          {/* Words and buttons: always the same height, so the coin never jumps */}
          <Box
            aria-live="polite"
            sx={{
              position: "relative",
              zIndex: 3,
              width: "100%",
              maxWidth: 460,
              minHeight: 252,
              mx: "auto",
              px: 2,
              pb: 2.5,
              boxSizing: "border-box",
              textAlign: "center",
            }}
          >
            {phase === "call" && (
              <>
                <Box id="toss-caller" sx={{ fontWeight: 700, fontSize: "calc(15px * var(--app-font-scale, 1))", color: "rgba(255,255,255,0.85)" }}>
                  {isSteps ? t("Which team steps first?") : t("Which team calls?")}
                </Box>
                <Box
                  role="radiogroup"
                  aria-labelledby="toss-caller"
                  sx={{
                    mt: 1,
                    p: 0.5,
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                    gap: 0.5,
                    borderRadius: 3,
                    background: "rgba(255,255,255,0.1)",
                  }}
                >
                  {([1, 2] as const).map((team) => {
                    const selected = callingTeam === team;
                    return (
                      <ButtonBase
                        key={team}
                        role="radio"
                        aria-checked={selected}
                        data-ga-click={`toss_caller_team${team}`}
                        onClick={() => setCallingTeam(team)}
                        sx={{
                          minHeight: 46,
                          px: 1,
                          py: 0.75,
                          borderRadius: 2.25,
                          fontFamily: "inherit",
                          fontWeight: 800,
                          fontSize: "calc(15px * var(--app-font-scale, 1))",
                          lineHeight: 1.25,
                          overflowWrap: "anywhere",
                          color: selected ? BOARD.green : "#fff",
                          background: selected ? "#fff" : "transparent",
                          "&:focus-visible": { outline: "2px solid #fff", outlineOffset: 2 },
                        }}
                      >
                        {team === 1 ? team1 : team2}
                      </ButtonBase>
                    );
                  })}
                </Box>
                {kind.sides ? (
                  <>
                    <Box sx={{ mt: 2, fontWeight: 900, fontSize: "calc(20px * var(--app-font-scale, 1))", lineHeight: 1.25, overflowWrap: "anywhere" }}>
                      {t("{{team}}, call it", { team: caller })}
                    </Box>
                    <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 1.25 }}>
                      {([0, 1] as const).map((side) => (
                        <ButtonBase key={side} data-ga-click={side === 0 ? "choose_heads" : "choose_tails"} onClick={() => flip(side)} sx={goldButtonSx}>
                          {t(kind.sides![side])}
                        </ButtonBase>
                      ))}
                    </Box>
                  </>
                ) : (
                  <>
                    <Box sx={{ mt: 1.5, fontWeight: 600, fontSize: "calc(15px * var(--app-font-scale, 1))", lineHeight: 1.4, color: "rgba(255,255,255,0.85)" }}>
                      {t("Both walk heel to toe. Whoever steps on the other's foot wins.")}
                    </Box>
                    <ButtonBase data-ga-click="toss_walk" onClick={walk} sx={{ ...goldButtonSx, mt: 1.5, width: "100%" }}>
                      {t("Start walking")}
                    </ButtonBase>
                  </>
                )}
              </>
            )}
            {phase === "flying" && (
              <Box sx={{ fontWeight: 800, fontSize: "calc(20px * var(--app-font-scale, 1))", lineHeight: 1.3, overflowWrap: "anywhere" }}>
                {isSteps ? t("{{team}} stepped first", { team: caller }) : t(kind.called[call], { caller })}
              </Box>
            )}
            {landed && (
              <>
                <Box
                  sx={{
                    fontWeight: 900,
                    fontSize: "calc(40px * var(--app-font-scale, 1))",
                    lineHeight: 1.1,
                    color: BOARD.goldLight,
                    textShadow: "0 4px 24px rgba(217,180,90,0.55)",
                    animation: boom ? "tossSlam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both" : "none",
                    "@keyframes tossSlam": {
                      from: { transform: "scale(2.8)", opacity: 0 },
                      to: { transform: "scale(1)", opacity: 1 },
                    },
                  }}
                >
                  {isSteps ? t("Last step!") : t(kind.results[result])}
                </Box>
                <Box sx={{ mt: 1, fontWeight: 700, fontSize: "calc(17px * var(--app-font-scale, 1))", lineHeight: 1.35, overflowWrap: "anywhere" }}>
                  {t("{{team}} won the toss. What do they choose?", { team: winner })}
                </Box>
                <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 1.25 }}>
                  <ButtonBase data-ga-click="choose_bat_first" onClick={() => onDone(winner, "bat")} sx={goldButtonSx}>
                    {t("Bat first")}
                  </ButtonBase>
                  <ButtonBase data-ga-click="choose_ball_first" onClick={() => onDone(winner, "ball")} sx={goldButtonSx}>
                    {t("Bowl first")}
                  </ButtonBase>
                </Box>
                <ButtonBase
                  data-ga-click="toss_again"
                  onClick={() => setPhase("call")}
                  sx={{
                    mt: 0.75,
                    minHeight: 44,
                    px: 2,
                    borderRadius: 2,
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: "calc(14px * var(--app-font-scale, 1))",
                    color: "rgba(255,255,255,0.85)",
                    "&:focus-visible": { outline: "2px solid #fff" },
                  }}
                >
                  {t("Redo the toss")}
                </ButtonBase>
              </>
            )}
          </Box>
        </Box>

        {picking && (
          <TossPicker
            value={kindId}
            onClose={() => setPicking(false)}
            onPick={(id) => {
              setKindId(id);
              saveTossKind(id);
              setPicking(false);
            }}
          />
        )}

        {boom && (
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: 0,
              zIndex: 4,
              pointerEvents: "none",
              opacity: 0,
              background: "radial-gradient(circle at 50% 40%, #fff 0%, #ffe9a8 30%, rgba(217,180,90,0.25) 70%, transparent 100%)",
              animation: "tossFlash 0.4s ease-out",
              "@keyframes tossFlash": { from: { opacity: 0.85 }, to: { opacity: 0 } },
            }}
          />
        )}
      </Box>
    </Dialog>
  );
};

export default TossDialog;
