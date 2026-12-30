import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Switch,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DirectionsRunIcon from "@mui/icons-material/DirectionsRun";
import PanToolIcon from "@mui/icons-material/PanTool";
import SportsBaseballIcon from "@mui/icons-material/SportsBaseball";
import SportsCricketIcon from "@mui/icons-material/SportsCricket";
import GavelIcon from "@mui/icons-material/Gavel";
import HealingIcon from "@mui/icons-material/Healing";
import { useTranslation } from "react-i18next";
import type { RunOutEnd, WicketType } from "../types/cricket";
import { battersAfterRunOut } from "../utils/runOut";
import { AddPlayerRow, PICK, PickButton, PickGrid, PickTitle, pickDialogSx } from "./PickKit";

/** Retired hurt isn't a wicket, but it is picked from the same dialog. */
export type WicketChoice = WicketType | "retired-hurt";

interface WicketDetailsModalProps {
  open: boolean;
  striker: string;
  nonStriker: string;
  fieldingPlayers: string[];
  /** Bowling this ball, so not the wicketkeeper. */
  bowler?: string;
  /** Who made the last stumping, chosen first for the next one. */
  lastKeeper?: string;
  availableIncomingBatters: string[];
  /** Every name in the match, so a new one can't clash. */
  takenNames?: string[];
  onAddBatter?: (name: string) => void;
  allowSinglePlayerMode?: boolean;
  initialWicketType?: WicketType;
  lockWicketType?: boolean;
  /** True when this delivery completes the over (ends swap afterwards). */
  overEndsAfterThisBall?: boolean;
  onConfirm: (payload: {
    outBatsman: string;
    incomingBatsman?: string;
    wicketType: WicketChoice;
    dismissalBy?: string;
    runOutRuns?: number;
    runOutEnd?: RunOutEnd;
    /** The ball was a wide: one extra run, and it isn't a legal ball. */
    offWide?: boolean;
  }) => void;
  onClose?: () => void;
}

const WicketDetailsModal: React.FC<WicketDetailsModalProps> = ({
  open,
  striker,
  nonStriker,
  fieldingPlayers,
  bowler = "",
  lastKeeper = "",
  availableIncomingBatters,
  takenNames = [],
  onAddBatter,
  allowSinglePlayerMode = false,
  initialWicketType,
  lockWicketType = false,
  overEndsAfterThisBall = false,
  onConfirm,
  onClose,
}) => {
  const { t } = useTranslation();
  const [outBatsman, setOutBatsman] = useState(striker);
  const [incomingBatsman, setIncomingBatsman] = useState(
    availableIncomingBatters[0] ?? "",
  );
  const [wicketType, setWicketType] = useState<WicketChoice>("bowled");
  const [runOutEnd, setRunOutEnd] = useState<RunOutEnd | "">("");
  const [dismissalBy, setDismissalBy] = useState("");
  const [runOutRuns, setRunOutRuns] = useState(0);
  const [offWide, setOffWide] = useState(false);
  const [error, setError] = useState("");
  // The run-out "which end" section can be off-screen when Continue is
  // tapped; we scroll it into view and outline it when it's what's missing.
  const runOutEndRef = useRef<HTMLDivElement | null>(null);
  const fielderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setOutBatsman(striker);
    setIncomingBatsman(availableIncomingBatters[0] ?? "");
    setWicketType(initialWicketType ?? "bowled");
    // Never guessed: the catch or run out would go to the wrong fielder.
    setDismissalBy("");
    setRunOutRuns(0);
    setRunOutEnd("");
    setOffWide(false);
    setError("");
    // Only when it opens: adding a late player changes the lists, and that
    // must not wipe what has been chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const activeBatters = useMemo(
    () => [striker, nonStriker].filter(Boolean),
    [striker, nonStriker],
  );
  const hasPlayerDetails = activeBatters.length > 0;
  const hasFieldingPlayers = fieldingPlayers.length > 0;
  const noIncomingBatter = availableIncomingBatters.length === 0;
  const isRetiring = wicketType === "retired-hurt";
  const isRunOut = wicketType === "run-out";
  const isStumped = wicketType === "stumped";
  const eitherBatter = isRunOut || isRetiring;
  const needsFielder = wicketType === "caught" || isRunOut || isStumped;
  const fielderOptions = isStumped ? fieldingPlayers.filter((name) => name !== bowler) : fieldingPlayers;
  // These can also happen off a wide (a run out off a no-ball has its own key).
  const canBeWide = (isStumped || isRunOut || wicketType === "hit-wicket") && !lockWicketType;
  const wide = canBeWide && offWide;

  const pickWicketType = (next: WicketChoice) => {
    setError("");
    setWicketType(next);
    // Only a run out (or retiring) can be the batter at the other end.
    if (next !== "run-out" && next !== "retired-hurt") setOutBatsman(striker);
    // The fielder has to be chosen: guessing would credit the wrong player.
    setDismissalBy(next === "stumped" && fieldingPlayers.includes(lastKeeper) && lastKeeper !== bowler ? lastKeeper : "");
  };
  // Retiring with nobody to replace them only works in single-batter mode.
  const cannotRetire = isRetiring && hasPlayerDetails && noIncomingBatter && !allowSinglePlayerMode;
  const canSubmit = useMemo(
    () =>
      Boolean(
        (!hasPlayerDetails ||
          (outBatsman &&
            (noIncomingBatter ||
              (incomingBatsman && outBatsman !== incomingBatsman)))) &&
        (!needsFielder ||
          !hasFieldingPlayers ||
          dismissalBy.trim()) &&
        (!isRunOut || !hasPlayerDetails || runOutEnd) &&
        !cannotRetire,
      ),
    [
      cannotRetire,
      dismissalBy,
      hasFieldingPlayers,
      hasPlayerDetails,
      incomingBatsman,
      isRunOut,
      needsFielder,
      noIncomingBatter,
      outBatsman,
      runOutEnd,
    ],
  );

  // Who stands where after a run out: the new batter comes in at the end
  // where the wicket was broken, the surviving batter is at the other end.
  // The batter at the striker's end faces next, unless the over is over.
  const runOutPreview = useMemo(() => {
    if (!isRunOut || !hasPlayerDetails || !runOutEnd || !outBatsman) return null;
    const placed = battersAfterRunOut({
      striker,
      nonStriker,
      outBatsman,
      incoming: noIncomingBatter ? undefined : incomingBatsman,
      end: runOutEnd,
    });
    const facing = overEndsAfterThisBall && !wide && placed.nonStriker ? placed.nonStriker : placed.striker;
    return { atStrikerEnd: placed.striker, atOtherEnd: placed.nonStriker, facing };
  }, [hasPlayerDetails, incomingBatsman, isRunOut, noIncomingBatter, nonStriker, outBatsman, overEndsAfterThisBall, runOutEnd, striker, wide]);

  const types: { value: WicketChoice; label: string; icon: React.ReactNode }[] = [
    { value: "bowled", label: t("Bowled"), icon: <SportsCricketIcon /> },
    { value: "caught", label: t("Catch"), icon: <SportsBaseballIcon /> },
    { value: "lbw", label: t("LBW"), icon: <GavelIcon /> },
    { value: "run-out", label: t("Run Out"), icon: <DirectionsRunIcon /> },
    { value: "stumped", label: t("Stumped"), icon: <PanToolIcon /> },
    { value: "hit-wicket", label: t("Hit wicket"), icon: <SportsCricketIcon /> },
    ...(hasPlayerDetails
      ? [{ value: "retired-hurt" as const, label: t("Retired hurt"), icon: <HealingIcon /> }]
      : []),
  ];
  const noteSx = { color: PICK.muted, fontWeight: 600, fontSize: "calc(13px * var(--app-font-scale, 1))", lineHeight: 1.4 };

  return (
    <Dialog open={open} disableScrollLock onClose={onClose} sx={pickDialogSx}>
      <DialogTitle>
        {isRetiring ? t("Retired hurt") : lockWicketType ? t("Run Out") : t("Wicket! How was it?")}
        {hasPlayerDetails && !eitherBatter ? (
          <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
            {t("{{name}} is out", { name: striker })}
          </Box>
        ) : null}
        {onClose ? (
          <IconButton aria-label={t("Close")} onClick={onClose} sx={{ position: "absolute", top: 12, right: 12 }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        ) : null}
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 1.75, sm: 2.5 }, pb: 2 }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
          {!lockWicketType && (
            <PickGrid label={t("Wicket type")}>
              {types.map((option) => (
                <PickButton
                  key={option.value}
                  label={option.label}
                  icon={option.icon}
                  selected={wicketType === option.value}
                  onClick={() => pickWicketType(option.value)}
                />
              ))}
            </PickGrid>
          )}
          {eitherBatter && hasPlayerDetails && (
            <Box>
              <PickTitle hint={isRetiring && !cannotRetire ? t("Not a wicket and no ball is bowled. The new batter takes their place at the same end, and they can come back in later.") : undefined}>
                {isRetiring ? t("Who is retiring hurt?") : t("Which batsman is out?")}
              </PickTitle>
              <PickGrid label={t("Which batsman is out?")}>
                {activeBatters.map((name) => (
                  <PickButton
                    key={name}
                    label={name}
                    meta={name === striker ? t("On strike") : t("Non-striker")}
                    selected={outBatsman === name}
                    onClick={() => {
                      setError("");
                      setOutBatsman(name);
                    }}
                  />
                ))}
              </PickGrid>
              {cannotRetire && (
                <Box sx={{ ...noteSx, mt: 1, color: "#9b2c22" }}>
                  {t("There's no one left to come in, so this batter can't retire. Turn on single batter mode to let the other batter carry on alone.")}
                </Box>
              )}
            </Box>
          )}
          {needsFielder && hasFieldingPlayers && (
            <Box ref={fielderRef} sx={{ scrollMarginTop: 8 }}>
              <PickTitle>
                {wicketType === "caught" ? t("Caught by") : isStumped ? t("Stumped by (wicketkeeper)") : t("Run out by")}
              </PickTitle>
              <PickGrid label={t("Fielder")}>
                {fielderOptions.map((name) => (
                  <PickButton
                    key={name}
                    label={name}
                    meta={name === bowler ? t("Bowler") : undefined}
                    selected={dismissalBy === name}
                    onClick={() => {
                      setError("");
                      setDismissalBy(name);
                    }}
                  />
                ))}
              </PickGrid>
            </Box>
          )}
          {isRunOut && (
            <Box>
              <PickTitle>{t("Runs completed")}</PickTitle>
              <Box role="group" aria-label={t("Runs completed")} sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 1 }}>
                {[0, 1, 2, 3].map((runs) => (
                  <PickButton
                    key={runs}
                    label={String(runs)}
                    selected={runOutRuns === runs}
                    onClick={() => {
                      setError("");
                      setRunOutRuns(runs);
                    }}
                  />
                ))}
              </Box>
            </Box>
          )}
          {isRunOut && hasPlayerDetails && (
            <Box
              ref={runOutEndRef}
              sx={{
                scrollMarginTop: 8,
                ...(error && !runOutEnd ? { outline: "2px solid #e53935", outlineOffset: 6, borderRadius: 1 } : {}),
              }}
            >
              <PickTitle>{t("Where was the wicket broken?")}</PickTitle>
              <PickGrid label={t("Where was the wicket broken?")}>
                {(
                  [
                    { value: "striker", label: t("Striker's end"), hint: t("the batting end") },
                    { value: "non-striker", label: t("Non-striker's end"), hint: t("the bowler's end") },
                  ] as const
                ).map((option) => (
                  <PickButton
                    key={option.value}
                    label={option.label}
                    meta={option.hint}
                    selected={runOutEnd === option.value}
                    onClick={() => {
                      setError("");
                      setRunOutEnd(option.value);
                    }}
                  />
                ))}
              </PickGrid>
            </Box>
          )}
          {canBeWide && (
            <FormControlLabel
              sx={{ m: 0, gap: 1, alignItems: "center" }}
              control={
                <Switch
                  checked={offWide}
                  onChange={(_e, on) => {
                    setError("");
                    setOffWide(on);
                  }}
                  inputProps={{ role: "switch", "aria-label": t("The ball was a wide") }}
                />
              }
              label={
                <Box>
                  <Box sx={{ color: PICK.ink, fontWeight: 800 }}>{t("The ball was a wide")}</Box>
                  <Box sx={noteSx}>{t("Adds 1 run and the ball is bowled again")}</Box>
                </Box>
              }
            />
          )}
          {hasPlayerDetails && (availableIncomingBatters.length > 0 || onAddBatter) && (
            <Box>
              <PickTitle>{isRetiring ? t("Who comes in?") : t("Who bats next?")}</PickTitle>
              {availableIncomingBatters.length > 0 && (
                <PickGrid label={t("Who bats next?")}>
                  {availableIncomingBatters.map((name) => (
                    <PickButton
                      key={name}
                      label={name}
                      selected={incomingBatsman === name}
                      onClick={() => {
                        setError("");
                        setIncomingBatsman(name);
                      }}
                    />
                  ))}
                </PickGrid>
              )}
              {onAddBatter && (
                <AddPlayerRow
                  taken={takenNames}
                  onAdd={(name) => {
                    onAddBatter(name);
                    setIncomingBatsman(name);
                  }}
                />
              )}
            </Box>
          )}
          {runOutPreview && (
            <Box sx={{ p: 1.25, borderRadius: 2.5, background: "#fff", border: `1px dashed ${PICK.line}`, color: PICK.ink, fontSize: "calc(13px * var(--app-font-scale, 1))" }}>
              <div>
                {t("Striker's end")}: <b>{runOutPreview.atStrikerEnd || t("nobody (single batter)")}</b>
              </div>
              <div>
                {t("Non-striker's end")}: <b>{runOutPreview.atOtherEnd || t("nobody (single batter)")}</b>
              </div>
              <Box sx={{ mt: 0.5, fontWeight: 800 }}>
                {t("Next ball")}: {runOutPreview.facing} {t("faces")}
                {overEndsAfterThisBall ? ` (${t("the over ends, so the batters swap ends")})` : ""}
              </Box>
            </Box>
          )}
          {hasPlayerDetails && noIncomingBatter && !isRetiring && (
            <Box sx={{ ...noteSx, color: allowSinglePlayerMode ? PICK.muted : "#9b2c22" }}>
              {allowSinglePlayerMode
                ? t("No next batsman available. Continue with single batter mode.")
                : t("No available incoming batsman left. Innings will end after this wicket.")}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexDirection: "column", alignItems: "stretch", gap: 1 }}>
        {/* Shown here, next to Continue, so it's always on screen however far
            the wicket details are scrolled. */}
        {error && (
          <Typography
            role="alert"
            sx={{
              m: "0 !important",
              color: "#e53935",
              fontWeight: 700,
              textAlign: "center",
              fontSize: "calc(13px * var(--app-font-scale, 1))",
            }}
          >
            {error}
          </Typography>
        )}
        <Button
          data-ga-click="confirm_wicket_details"
          variant="contained"
          onClick={() => {
            if (!canSubmit) {
              const missingFielder = needsFielder && hasFieldingPlayers && !dismissalBy;
              const missingRunOutEnd = !missingFielder && isRunOut && hasPlayerDetails && !runOutEnd;
              setError(
                missingRunOutEnd
                  ? t("Choose the end where the run out happened.")
                  : missingFielder
                  ? isStumped
                    ? t("Choose the wicketkeeper who made the stumping.")
                    : isRunOut
                      ? t("Choose who made the run out.")
                      : t("Choose who took the catch.")
                  : t(
                      "Please complete wicket details. Striker/non-striker replacement must be valid.",
                    ),
              );
              if (missingFielder) {
                fielderRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
              }
              if (missingRunOutEnd) {
                runOutEndRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }
              return;
            }
            onConfirm({
              outBatsman,
              incomingBatsman: noIncomingBatter ? undefined : incomingBatsman,
              wicketType,
              dismissalBy: needsFielder ? dismissalBy.trim() : undefined,
              runOutRuns: wicketType === "run-out" ? runOutRuns : 0,
              runOutEnd: isRunOut && runOutEnd ? runOutEnd : undefined,
              offWide: wide,
            });
          }}
          sx={{ minHeight: { xs: 40, sm: 46 }, borderRadius: 2.5, fontWeight: 900 }}
        >
          {isRetiring ? t("Continue") : t("Save wicket")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WicketDetailsModal;
