import React, { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from "@mui/material";
import { AddRounded, RemoveRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../components/ConfirmDialog";
import { getBallsPerOver, type MatchLengthMode, type RainState, type TargetMethod } from "../types/cricket";
import { lengthText, methodLabel, stoppedResult } from "../utils/rain";
import {
  canUseDls,
  cutFirstInnings,
  DEFAULT_G50,
  defaultChaseBalls,
  lastCutOf,
  resourcesOf,
  reviseChase,
  startChase,
  type ChasePoint,
  type ChaseSetup,
} from "../utils/rainMath";

export type RainStage = "first" | "break" | "chase";

interface RainModalProps {
  /** First innings running, first innings over, or the chase running. */
  stage: RainStage;
  teams: string[];
  matchLengthMode: MatchLengthMode;
  /** Length of the innings now, in legal balls. */
  totalBalls: number;
  targetScore: number;
  score: number;
  /** Where the innings being played is. */
  at: ChasePoint;
  rain?: RainState;
  /** What the first side made and how far they got (break and chase). */
  first: { runs: number; bowled: number; wickets: number; allOut: boolean };
  /** Fewer than 11 players a side: DLS isn't made for that. */
  smallTeams?: boolean;
  onClose: () => void;
  onCutFirst: (rain: RainState, totalBalls: number) => void;
  onChase: (setup: ChaseSetup) => void;
  onNoResult: () => void;
  onUndo: () => void;
}

type Action = "shorten" | "ended" | "stop";

const ink = "var(--app-accent-text, #185a9d)";
const gradient = "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)";
const primarySx = {
  fontWeight: 800,
  borderRadius: 2,
  px: 2.5,
  color: "#fff",
  background: gradient,
  "&:hover": { background: gradient, filter: "brightness(0.94)" },
  "&.Mui-disabled": { background: "#8b98a3", color: "#fff" },
};
const small = { fontSize: "calc(13px * var(--app-font-scale, 1))", color: "#44525f", lineHeight: 1.4 };
const heading = { fontWeight: 800, color: ink, fontSize: "calc(15px * var(--app-font-scale, 1))", mt: 1.75, mb: 0.5 };

/** Rain: shorten the match, set the revised target, or end the match. */
const RainModal: React.FC<RainModalProps> = ({
  stage,
  teams,
  matchLengthMode,
  totalBalls,
  targetScore,
  score,
  at,
  rain,
  first,
  smallTeams = false,
  onClose,
  onCutFirst,
  onChase,
  onNoResult,
  onUndo,
}) => {
  const { t } = useTranslation();
  const ballsMode = matchLengthMode === "balls";
  const bpo = getBallsPerOver(matchLengthMode);
  const unit = ballsMode ? 1 : bpo;
  const chaseTeam = teams[1] ?? "";
  const len = (balls: number) => lengthText(balls, matchLengthMode);

  const firstBalls = rain?.firstBalls ?? totalBalls;
  const dlsOk = canUseDls(rain?.cuts ?? [], firstBalls);
  const [action, setAction] = useState<Action>("shorten");
  const [method, setMethod] = useState<TargetMethod>(rain?.method ?? (dlsOk && !smallTeams ? "dls" : "run-rate"));
  const [typed, setTyped] = useState(stage === "chase" && rain?.method === "umpires" ? String(targetScore) : "");
  const [g50Text, setG50Text] = useState(String(rain?.g50 ?? DEFAULT_G50));
  const [confirming, setConfirming] = useState<"par" | "none" | null>(null);

  // --- Length -----------------------------------------------------------------
  // First innings: down to the balls bowled. Chase: at least one more ball.
  const minUnits =
    stage === "first" ? Math.max(1, Math.ceil(at.bowled / unit)) : stage === "break" ? 1 : Math.floor(at.bowled / unit) + 1;
  const maxUnits = Math.floor(totalBalls / unit);
  const startBalls = stage === "break" ? defaultChaseBalls(totalBalls, matchLengthMode) : totalBalls;
  const [unitsText, setUnitsText] = useState(String(Math.floor(startBalls / unit)));
  const [touched, setTouched] = useState(false);
  const units = Number(unitsText);
  const lengthValid = !touched || (unitsText.trim() !== "" && Number.isInteger(units) && units >= minUnits && units <= maxUnits);
  const after = touched && lengthValid ? units * unit : startBalls;
  const setUnits = (n: number) => {
    setTouched(true);
    setUnitsText(String(Math.min(maxUnits, Math.max(minUnits, n))));
  };

  // --- Target -----------------------------------------------------------------
  // The first innings ended early and nobody told the app why.
  const askFirstStopped =
    stage === "chase" && !first.allOut && first.bowled > 0 && first.bowled < firstBalls && !(rain?.cuts.length);
  const [firstStopped, setFirstStopped] = useState(true);
  const stopping = action === "stop" && stage === "chase";
  const g50 = Number(g50Text);
  const g50Valid = Number.isFinite(g50) && g50 >= 50 && g50 <= 400;
  const typedNumber = Number(typed);
  const typedValid = typed.trim() !== "" && Number.isInteger(typedNumber) && typedNumber >= (stopping ? 0 : 1) && typedNumber <= 2000;
  const setupWith = (m: TargetMethod): ChaseSetup => {
    const choice = {
      after,
      method: m,
      g50: g50Valid ? g50 : DEFAULT_G50,
      // Stopped: the scorer types the par score, one less than a target.
      typedTarget: typedValid ? typedNumber + (stopping ? 1 : 0) : undefined,
      stopped: stopping,
      ...(askFirstStopped && firstStopped ? { firstStopped: { bowled: first.bowled, wickets: first.wickets } } : {}),
    };
    return stage === "break"
      ? startChase({ score: first.runs, totalBalls, rain }, matchLengthMode, choice)
      : reviseChase(first.runs, { totalBalls, targetScore, rain }, at, choice, matchLengthMode);
  };
  const setup = stage === "first" ? null : setupWith(method);
  const dlsCuts = stage === "first" ? null : setupWith("dls").rain;
  const needsG50 =
    method === "dls" && dlsCuts ? (({ r1, r2 }) => r2 > r1)(resourcesOf(dlsCuts.cuts, dlsCuts.firstBalls ?? firstBalls)) : false;
  const targetValid = (method !== "umpires" || typedValid) && (!needsG50 || g50Valid);
  const shown = (m: "dls" | "run-rate") => {
    const target = setupWith(m).targetScore;
    return stopping ? t("Par {{n}}", { n: target - 1 }) : t("Target {{n}}", { n: target });
  };

  // --- Ending the match ---------------------------------------------------------
  const canUsePar = stage === "chase" && at.bowled > 0;
  const result = setup ? stoppedResult(teams, score, setup.targetScore) : null;
  const by = method === "umpires" ? "" : ` (${methodLabel(method)})`;
  const resultText = !result
    ? ""
    : result.winner === "Tied"
      ? `${t("Match tied")}${by}`
      : `${result.winner} ${t("won by")} ${result.runs} ${t(result.runs === 1 ? "run" : "runs")}${by}`;
  const longMatch = firstBalls > 20 * 6;
  const minBalls = (longMatch ? 20 : 5) * 6;
  const tooFew = at.bowled < minBalls;

  const lastCut = lastCutOf(rain, stage === "chase");
  const unchanged = stage === "first" ? after >= totalBalls : stage === "chase" && after === totalBalls && setup?.targetScore === targetScore;
  const alreadyThere = stage === "chase" && action === "shorten" && targetValid && setup && score >= setup.targetScore;

  const submit = () => {
    if (stage === "first") {
      const balls = action === "ended" ? at.bowled : after;
      onCutFirst(cutFirstInnings(rain, totalBalls, balls, at), balls);
    } else if (setup) onChase(setup);
  };

  const actions: Array<{ value: Action; label: string }> = [
    {
      value: "shorten",
      label: stage === "first" ? t("Fewer overs for both teams") : t("Change the overs or the target of the chase"),
    },
    ...(stage === "first" && at.bowled > 0 ? [{ value: "ended" as const, label: t("This innings can't go on, the chase can") }] : []),
    { value: "stop", label: t("The match can't go on") },
  ];

  const methodPicker = (
    <>
      <Typography sx={heading}>{stopping ? t("Par score now") : t("Target")}</Typography>
      <RadioGroup value={method} onChange={(e) => setMethod(e.target.value as TargetMethod)}>
        <FormControlLabel
          value="dls"
          disabled={!dlsOk}
          control={<Radio size="small" />}
          label={
            <Box sx={{ py: 0.4 }}>
              <Box component="span" sx={{ fontWeight: 800, color: ink }}>
                {dlsOk ? `${shown("dls")} · ` : ""}
                {t("DLS method")}
              </Box>
              <Typography sx={small}>
                {dlsOk
                  ? t("Duckworth-Lewis-Stern, Standard Edition. Counts overs and wickets left. Internationals use another edition, so their target can differ.")
                  : t("Only for matches of up to 50 overs.")}
                {dlsOk && smallTeams ? ` ${t("It is made for teams of 11.")}` : ""}
              </Typography>
            </Box>
          }
        />
        {method === "dls" && needsG50 && (
          <Box sx={{ pl: 4, pb: 0.5 }}>
            <TextField
              label={t("Average 50-over score (G50)")}
              size="small"
              value={g50Text}
              error={!g50Valid}
              onChange={(e) => setG50Text(e.target.value.replace(/\D/g, ""))}
              inputProps={{ inputMode: "numeric" }}
              sx={{ mt: 1.25, mb: 0.5, width: 240, "& .MuiInputBase-root": { background: "#fff" } }}
            />
            <Typography sx={small}>
              {t("Used because the chasing team has more left to use than the first team had. 245 for top-level matches, 200 for most others.")}
            </Typography>
          </Box>
        )}
        <FormControlLabel
          value="run-rate"
          control={<Radio size="small" />}
          label={
            <Box sx={{ py: 0.4 }}>
              <Box component="span" sx={{ fontWeight: 800, color: ink }}>
                {shown("run-rate")} · {t("Average run rate")}
              </Box>
              <Typography sx={small}>{t("Simple: the first team's run rate for the overs of the chase. Wickets don't count.")}</Typography>
            </Box>
          }
        />
        <FormControlLabel
          value="umpires"
          control={<Radio size="small" />}
          label={
            <Box component="span" sx={{ fontWeight: 800, color: ink }}>
              {stopping ? t("Type the umpires' par score") : t("Type the umpires' target")}
            </Box>
          }
        />
      </RadioGroup>
      {method === "umpires" && (
        <TextField
          label={stopping ? t("Par score") : t("Target (runs to win)")}
          size="small"
          autoFocus
          value={typed}
          onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
          inputProps={{ inputMode: "numeric" }}
          sx={{ ml: 4, mt: 1, width: 200, "& .MuiInputBase-root": { background: "#fff" } }}
        />
      )}
    </>
  );

  return (
    <Dialog
      open
      disableScrollLock
      onClose={onClose}
      sx={{
        "& .MuiDialog-paper": {
          borderRadius: 5,
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--app-accent-start, #43cea2) 14%, #e0eafc 86%) 0%, #f8fffc 100%)",
          border: "2px solid var(--app-accent-start, #43cea2)",
          width: { xs: "94vw", sm: "480px" },
          maxWidth: "94vw",
          margin: "8px",
        },
      }}
    >
      <DialogTitle sx={{ fontWeight: 800, fontSize: "calc(21px * var(--app-font-scale, 1))", color: ink, textAlign: "center", pb: 0.5 }}>
        {t("Rain")}
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        {stage !== "first" && (
          <Typography sx={{ ...small, fontWeight: 700, textAlign: "center" }}>
            {teams[0]} {first.runs}/{first.wickets} ({len(first.bowled)})
            {stage === "chase" ? ` · ${chaseTeam} ${score}/${at.wickets} (${len(at.bowled)})` : ""}
          </Typography>
        )}

        <RadioGroup value={action} onChange={(e) => setAction(e.target.value as Action)} sx={{ mt: 0.5 }}>
          {actions.map((a) => (
            <FormControlLabel
              key={a.value}
              value={a.value}
              control={<Radio size="small" />}
              label={<Box component="span" sx={{ fontWeight: 700, color: ink }}>{a.label}</Box>}
            />
          ))}
        </RadioGroup>

        {action === "shorten" && (
          <>
            <Typography sx={heading}>
              {stage === "first"
                ? ballsMode ? t("Balls per team") : t("Overs per team")
                : ballsMode
                  ? t("Balls for {{team}}, for the whole chase", { team: chaseTeam })
                  : t("Overs for {{team}}, for the whole chase", { team: chaseTeam })}
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <IconButton
                aria-label={t("Decrease")}
                disabled={(Number.isFinite(units) ? units : 0) <= minUnits}
                onClick={() => setUnits((units || 0) - 1)}
                sx={{ color: "#fff", background: gradient, "&.Mui-disabled": { background: "#b8c3cc", color: "#fff" } }}
              >
                <RemoveRounded />
              </IconButton>
              <TextField
                size="small"
                value={unitsText}
                error={!lengthValid}
                onChange={(e) => {
                  setTouched(true);
                  setUnitsText(e.target.value.replace(/\D/g, ""));
                }}
                inputProps={{
                  inputMode: "numeric",
                  "aria-label": ballsMode ? t("Balls") : t("Overs"),
                  style: { textAlign: "center", fontWeight: 800, fontSize: "calc(22px * var(--app-font-scale, 1))", width: 64, padding: "6px 0" },
                }}
                sx={{ background: "#fff", borderRadius: 1 }}
              />
              <IconButton
                aria-label={t("Increase")}
                disabled={units >= maxUnits}
                onClick={() => setUnits((units || 0) + 1)}
                sx={{ color: "#fff", background: gradient, "&.Mui-disabled": { background: "#b8c3cc", color: "#fff" } }}
              >
                <AddRounded />
              </IconButton>
            </Box>
            <Typography sx={{ ...small, mt: 0.5, ...(lengthValid ? {} : { color: "#b3261e", fontWeight: 700 }) }}>
              {maxUnits < minUnits
                ? t("Only the target can still change.")
                : t("Now {{now}}. Allowed: {{min}} to {{max}}.", { now: len(totalBalls), min: minUnits, max: maxUnits })}
            </Typography>
            {stage === "first" && (
              <Typography sx={{ ...small, mt: 0.75 }}>
                {touched && lengthValid && after === at.bowled
                  ? t("They have already bowled that many: the first innings ends now.")
                  : t("The target is worked out when the chase starts, and you can change it there.")}
              </Typography>
            )}
          </>
        )}

        {action === "ended" && (
          <Typography sx={{ ...small, mt: 1.25 }}>
            {t("The first innings ends at {{score}} after {{overs}}. Next you set the overs and target of the chase.", {
              score: `${score}/${at.wickets}`,
              overs: len(at.bowled),
            })}
          </Typography>
        )}

        {stage !== "first" && askFirstStopped && (action === "shorten" || canUsePar) && (
          <FormControlLabel
            sx={{ mt: 1, alignItems: "flex-start" }}
            control={<Checkbox size="small" checked={firstStopped} onChange={(e) => setFirstStopped(e.target.checked)} />}
            label={
              <Typography sx={{ ...small, pt: 1 }}>
                {t("{{team}} batted {{bowled}} of {{total}} because of rain", {
                  team: teams[0],
                  bowled: len(first.bowled),
                  total: len(firstBalls),
                })}
              </Typography>
            }
          />
        )}

        {stage !== "first" && (action === "shorten" || (action === "stop" && canUsePar)) && methodPicker}

        {alreadyThere && (
          <Typography sx={{ ...small, mt: 1, color: "#8a4b00", fontWeight: 700 }}>
            {t("{{team}} already have {{score}}: with this target they win now.", { team: chaseTeam, score })}
          </Typography>
        )}

        {action === "stop" && (
          <Box sx={{ mt: 1.5 }}>
            {canUsePar && (
              <>
                {targetValid && (
                  <Typography data-testid="rain-result" sx={{ fontWeight: 800, color: "#0d6b3d", fontSize: "calc(16px * var(--app-font-scale, 1))" }}>
                    {resultText}
                  </Typography>
                )}
                <Typography sx={{ ...small, mt: 0.5, ...(tooFew ? { color: "#8a4b00", fontWeight: 700 } : {}) }}>
                  {tooFew
                    ? t("Most competitions need at least {{n}} overs of the chase for a result, and only {{bowled}} were bowled. If yours does too, choose No result.", {
                        n: minBalls / 6,
                        bowled: len(at.bowled),
                      })
                    : t("Most competitions need at least {{n}} overs of the chase for a result.", { n: minBalls / 6 })}
                </Typography>
              </>
            )}
            {!canUsePar && (
              <Typography sx={small}>{t("The chase hasn't started, so there is no result. Everything scored so far is kept.")}</Typography>
            )}
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.25 }}>
              {canUsePar && (
                <Button data-ga-click="rain_par_result" variant="contained" disabled={!targetValid} onClick={() => setConfirming("par")} sx={primarySx}>
                  {t("Finish with this result")}
                </Button>
              )}
              <Button
                data-ga-click="rain_no_result"
                variant="contained"
                onClick={() => setConfirming("none")}
                sx={{ ...primarySx, background: "#4a5560", "&:hover": { background: "#3a444d" } }}
              >
                {t("No result")}
              </Button>
            </Box>
          </Box>
        )}

        {lastCut && (
          <Box sx={{ mt: 2, pt: 1.25, borderTop: "1px solid rgba(24,90,157,0.2)" }}>
            <Typography sx={small}>
              {lastCut.after < lastCut.before
                ? t("Last rain change: {{before}} became {{after}}.", { before: len(lastCut.before), after: len(lastCut.after) })
                : t("Last rain change: a new target.")}
            </Typography>
            <Button data-ga-click="rain_undo" onClick={onUndo} sx={{ textTransform: "none", fontWeight: 800, px: 0, color: ink }}>
              {t("Take it back")}
            </Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between", px: { xs: 2, sm: 3 }, pb: 2, gap: 1 }}>
        <Button data-ga-click="rain_cancel" onClick={onClose} variant="outlined" sx={{ fontWeight: 700, borderRadius: 2, background: "#fff" }}>
          {t("Cancel")}
        </Button>
        {action !== "stop" && (
          <Button
            data-ga-click="rain_apply"
            variant="contained"
            onClick={submit}
            disabled={action === "shorten" && (!lengthValid || unchanged || (stage !== "first" && !targetValid))}
            sx={primarySx}
          >
            {action === "ended"
              ? t("End the innings")
              : stage === "first"
                ? t("Change to {{overs}}", { overs: len(after) })
                : stage === "break"
                  ? t("Start the chase")
                  : t("Use this target")}
          </Button>
        )}
      </DialogActions>
      <ConfirmDialog
        open={confirming !== null}
        title={confirming === "par" ? resultText : t("No result?")}
        content={t("This ends the match. It can't be undone.")}
        confirmText={t("End the match")}
        cancelText={t("Go back")}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          const how = confirming;
          setConfirming(null);
          if (how === "none") onNoResult();
          else if (setup) onChase(setup);
        }}
      />
    </Dialog>
  );
};

export default RainModal;
