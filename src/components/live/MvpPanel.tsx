import React from "react";
import { Box, Button, Collapse, Typography } from "@mui/material";
import { EmojiEventsRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import type { MvpRow } from "../../utils/mvpPoints";
import { LIVE_BOARD, goldGlow } from "../../utils/brand";

const PART_COLORS = { batting: "#c79a2a", bowling: "#1f7a5c", fielding: "#2876b8" } as const;
const SHOW = 8;

const PointsBar: React.FC<{ row: MvpRow; max: number }> = ({ row, max }) => {
  const parts = (["batting", "bowling", "fielding"] as const).map((k) => ({ k, v: Math.max(0, row.points[k]) }));
  const width = max > 0 ? Math.max(4, (Math.max(0, row.points.total) / max) * 100) : 4;
  return (
    <Box sx={{ display: "flex", height: 6, borderRadius: 99, overflow: "hidden", width: `${width}%`, gap: "2px", mt: 0.4, background: "#e6ecf2" }}>
      {parts.map((p) => (p.v > 0 ? <Box key={p.k} sx={{ flex: p.v, background: PART_COLORS[p.k] }} /> : null))}
    </Box>
  );
};

/**
 * MVP points for a match: the leader (Player of the Match once the result is
 * in), then everyone else, with batting / bowling / fielding shares.
 */
const MvpPanel: React.FC<{ rows: MvpRow[]; decided: boolean }> = ({ rows, decided }) => {
  const { t } = useTranslation();
  const [all, setAll] = React.useState(false);
  const [how, setHow] = React.useState(false);
  if (rows.length === 0) {
    return <Typography sx={{ color: "#5b6976", fontWeight: 600, fontSize: 14, py: 1 }}>{t("No performances yet.")}</Typography>;
  }
  const top = rows[0];
  const max = Math.max(1, ...rows.map((r) => r.points.total));
  const list = all ? rows.slice(1) : rows.slice(1, SHOW);

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          p: 1.25,
          borderRadius: 2.5,
          color: "#fff",
          background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 60%, ${LIVE_BOARD.greenDeep} 100%)`,
          border: `1px solid ${goldGlow(50)}`,
        }}
      >
        <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", background: `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`, flex: "none" }}>
          <EmojiEventsRounded sx={{ color: LIVE_BOARD.onGold }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ color: LIVE_BOARD.goldLight, fontWeight: 900, fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.6 }}>
            {decided ? t("Player of the Match") : t("MVP so far")}
          </Typography>
          <Typography sx={{ fontWeight: 900, fontSize: 17, lineHeight: 1.2, whiteSpace: "normal", overflowWrap: "break-word" }}>
            {top.name}
          </Typography>
          <Typography sx={{ fontWeight: 600, fontSize: 12.5, opacity: 0.85 }}>
            {[top.team, top.summary].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Box sx={{ textAlign: "right" }}>
          <Typography sx={{ fontWeight: 900, fontSize: 22, color: LIVE_BOARD.goldLight, lineHeight: 1 }}>{Math.round(top.points.total)}</Typography>
          <Typography sx={{ fontWeight: 800, fontSize: 10.5, opacity: 0.8, textTransform: "uppercase" }}>{t("pts")}</Typography>
        </Box>
      </Box>

      <Box sx={{ mt: 0.75 }}>
        {list.map((r, i) => (
          <Box key={`${r.team}-${r.name}`} sx={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr) auto", gap: 1, alignItems: "center", py: 0.8, borderBottom: "1px solid #edf1f4" }}>
            <Typography sx={{ fontWeight: 900, color: "#5b6976", fontSize: 13 }}>{i + 2}</Typography>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, color: "#1f2d3a", fontSize: 14, whiteSpace: "normal", overflowWrap: "break-word" }}>
                {r.name}{" "}
                <Box component="span" sx={{ fontWeight: 600, color: "#7a8794", fontSize: 12 }}>
                  {r.team} · {r.summary}
                </Box>
              </Typography>
              <PointsBar row={r} max={max} />
            </Box>
            <Typography sx={{ fontWeight: 900, color: LIVE_BOARD.green, fontSize: 15, minWidth: 36, textAlign: "right" }}>{Math.round(r.points.total)}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 0.75, flexWrap: "wrap", gap: 1 }}>
        <Box sx={{ display: "flex", gap: 1.25 }}>
          {(Object.keys(PART_COLORS) as Array<keyof typeof PART_COLORS>).map((k) => (
            <Box key={k} sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: 12, fontWeight: 700, color: "#40505e" }}>
              <Box sx={{ width: 10, height: 10, borderRadius: 2, background: PART_COLORS[k] }} />
              {t(k === "batting" ? "Batting" : k === "bowling" ? "Bowling" : "Fielding")}
            </Box>
          ))}
        </Box>
        <Box>
          {rows.length > SHOW && (
            <Button size="small" onClick={() => setAll((v) => !v)} sx={{ fontWeight: 800, textTransform: "none" }}>
              {all ? t("Show fewer") : t("Show all {{n}}", { n: rows.length })}
            </Button>
          )}
          <Button size="small" onClick={() => setHow((v) => !v)} sx={{ fontWeight: 800, textTransform: "none" }}>
            {t("How points work")}
          </Button>
        </Box>
      </Box>
      <Collapse in={how}>
        <Typography component="div" sx={{ mt: 0.5, fontSize: 12.5, color: "#40505e", fontWeight: 600, lineHeight: 1.5 }}>
          {t("Batting: 1 a run, +1 a four, +2 a six, +10 for a fifty, +20 more for a hundred, and up to +15 or −10 for strike rate (10+ balls).")}
          <br />
          {t("Bowling: 25 a wicket, 12 a maiden, 1 a dot ball, +10 for 3 wickets, +15 more for 5, and up to +15 or −10 for economy (2+ overs).")}
          <br />
          {t("Fielding: 8 a catch, 10 a run out or stumping. Winning side: +5.")}
        </Typography>
      </Collapse>
    </Box>
  );
};

export default MvpPanel;
