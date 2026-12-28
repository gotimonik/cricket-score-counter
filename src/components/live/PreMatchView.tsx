import React from "react";
import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { LIVE_BOARD, goldGlow } from "../../utils/brand";
import { TOSS_KINDS } from "../../modals/toss/tossKinds";
import TossObject from "./TossObject";
import type { PreMatchToss, ScoreState } from "../../types/cricket";

const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;
const COIN = 116;

const BALL_NAMES = { tennis: "Tennis ball", leather: "Leather ball", other: "Other ball" } as const;

/** The toss as the scorer does it: who calls, in the air, and what it landed on. */
const TossLive: React.FC<{ toss: PreMatchToss }> = ({ toss }) => {
  const { t } = useTranslation();
  const kind = TOSS_KINDS.find((item) => item.id === toss.kind) ?? TOSS_KINDS[0];
  const { sides } = kind;
  const flying = toss.phase === "flying";
  const landed = toss.phase === "landed";
  const line = landed
    ? sides
      ? t(kind.results[toss.result ?? 0])
      : t("Last step!")
    : flying
      ? sides
        ? t(kind.called[toss.call ?? 0], { caller: toss.caller })
        : t("{{team}} stepped first", { team: toss.caller })
      : sides
        ? t("{{team}} will call", { team: toss.caller })
        : t("{{team}} will step first", { team: toss.caller });
  return (
    <Box data-testid="live-toss" sx={{ mt: 2.5, pt: 2.5, borderTop: `1px solid ${goldGlow(30)}`, textAlign: "center" }}>
      <TossObject toss={toss} size={COIN} labels={sides ? [t(sides[0]), t(sides[1])] : undefined} />
      <Box aria-live="polite">
        <Box sx={{ mt: 1, fontWeight: 800, fontSize: size(landed ? 20 : 18), lineHeight: 1.3, overflowWrap: "anywhere", color: landed ? LIVE_BOARD.goldLight : "#fff" }}>
          {line}
        </Box>
        {landed && toss.winner && (
          <>
            <Box sx={{ mt: 0.5, fontWeight: 900, fontSize: size(22), lineHeight: 1.25, overflowWrap: "anywhere" }}>
              {t("{{team}} won the toss", { team: toss.winner })}
            </Box>
            <Box sx={{ mt: 0.5, fontWeight: 600, fontSize: size(15), color: "rgba(255,255,255,0.85)" }}>
              {t("They are choosing to bat or bowl")}
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
};

/** The match page before the match: the teams, their players, and the toss live. */
const PreMatchView: React.FC<{ state: ScoreState }> = ({ state }) => {
  const { t } = useTranslation();
  const [team1, team2] = state.teams;
  const toss = state.preMatch?.toss;
  const players = [team1, team2].map((team) => state.playerRosterByTeam?.[team] ?? []);
  const facts = [
    state.matchLengthMode === "balls"
      ? state.totalBalls
        ? t("{{n}} balls each", { n: state.totalBalls })
        : ""
      : state.targetOvers
        ? t("{{n}} overs each", { n: state.targetOvers })
        : "",
    state.ballType && state.ballType !== "other" ? t(BALL_NAMES[state.ballType]) : "",
  ].filter(Boolean);
  const nameSx = { minWidth: 0, fontWeight: 900, fontSize: { xs: size(21), sm: size(28) }, lineHeight: 1.2, overflowWrap: "anywhere" } as const;
  return (
    <Box
      data-testid="pre-match"
      sx={{
        width: "100%",
        maxWidth: 640,
        boxSizing: "border-box",
        p: { xs: 2, sm: 3 },
        borderRadius: 4,
        color: "#fff",
        background: `linear-gradient(160deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 55%, ${LIVE_BOARD.greenDeep} 100%)`,
        border: `1px solid ${LIVE_BOARD.gold}`,
        boxShadow: "0 10px 28px rgba(0,0,0,0.25)",
      }}
    >
      <Box component="h1" sx={{ m: 0, textAlign: "center", fontWeight: 900, fontSize: size(16), color: LIVE_BOARD.goldLight }}>
        {toss ? t("Toss time") : t("Match starting soon")}
      </Box>
      <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", alignItems: "center", gap: { xs: 1.25, sm: 2.5 } }}>
        <Box sx={{ ...nameSx, textAlign: "right" }}>{team1}</Box>
        <Box sx={{ fontWeight: 800, fontSize: size(15), color: "rgba(255,255,255,0.75)" }}>{t("vs")}</Box>
        <Box sx={nameSx}>{team2}</Box>
      </Box>
      {facts.length > 0 && (
        <Box sx={{ mt: 1.25, textAlign: "center", fontWeight: 700, fontSize: size(15), color: "rgba(255,255,255,0.85)" }}>{facts.join(" · ")}</Box>
      )}
      {toss && <TossLive toss={toss} />}
      {players.some((list) => list.length > 0) && (
        <Box sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${goldGlow(30)}`, display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 2 }}>
          {[team1, team2].map((team, i) => (
            <Box key={i}>
              <Box sx={{ fontWeight: 900, fontSize: size(15), color: LIVE_BOARD.goldLight, overflowWrap: "anywhere" }}>{team}</Box>
              <Box component="ul" sx={{ m: 0, mt: 0.75, p: 0, listStyle: "none", fontWeight: 600, fontSize: size(15), lineHeight: 1.7 }}>
                {players[i].map((name) => (
                  <Box component="li" key={name} sx={{ overflowWrap: "anywhere" }}>{name}</Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}
      <Box sx={{ mt: 2.5, textAlign: "center", fontWeight: 600, fontSize: size(14), lineHeight: 1.45, color: "rgba(255,255,255,0.8)" }}>
        {t("The live score opens here by itself when the match starts.")}
      </Box>
    </Box>
  );
};

export default PreMatchView;
