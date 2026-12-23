import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import Ground, { placeShot, toSvg } from "./Ground";
import { SHOT_LEGEND, shotColor } from "./shotColors";
import {
  SHOT_ZONES,
  SHOT_ZONE_LABELS,
  summarizeShots,
  type ShotZone,
  type WagonShot,
} from "../../utils/matchStats";
import { LIVE_BOARD } from "../../utils/brand";

/** A point on the ground (svg units) at `deg` from straight, as the shots are drawn. */
const groundPoint = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: -Math.sin(a) * r || 0, y: Math.cos(a) * r || 0 };
};

/** The 45° sector (0 = straight, clockwise towards a right-hander's off side) a drawn shot falls in. */
const sectorOf = (s: { x: number; y: number }) => {
  let deg = (Math.atan2(s.x, s.y) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return Math.floor(deg / 45) % 8;
};

const sectorPath = (i: number) => {
  const a = groundPoint(i * 45, 100);
  const b = groundPoint((i + 1) * 45, 100);
  return `M0 0 L${a.x.toFixed(2)} ${a.y.toFixed(2)} A100 100 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`;
};

const zoneTextStyle: React.CSSProperties = { pointerEvents: "none", fontWeight: 800 };

type Filter = "all" | "singles" | "fours" | "sixes";

const FILTERS: ReadonlyArray<{ key: Filter; label: string; test: (runs: number) => boolean }> = [
  { key: "all", label: "All", test: () => true },
  { key: "singles", label: "1s–3s", test: (r) => r < 4 },
  { key: "fours", label: "4s", test: (r) => r === 4 || r === 5 },
  { key: "sixes", label: "6s", test: (r) => r >= 6 },
];

const pill = { height: { xs: 38, sm: 30 }, borderRadius: 99, fontWeight: 800, fontSize: { xs: 14, sm: 13 } } as const;

interface WagonWheelProps {
  shots: WagonShot[];
  /** Show the zone-by-zone breakdown under the ground. */
  showZones?: boolean;
  /** Mixed batters (a team view): hide Off / Leg, which depend on the hand. */
  mixedBatters?: boolean;
}

/** Lines from the batter to where each scoring shot went, plus zone totals. */
const WagonWheel: React.FC<WagonWheelProps> = ({ shots, showZones = true, mixedBatters = false }) => {
  const { t } = useTranslation();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [zonesOn, setZonesOn] = React.useState(true);
  const test = FILTERS.find((f) => f.key === filter)?.test ?? (() => true);
  const visible = shots.filter((s) => test(s.runs));
  const summary = React.useMemo(() => summarizeShots(shots, 0), [shots]);
  const lefties = shots.filter((s) => s.lh).length;
  const leftHanded = lefties > shots.length / 2;
  const showSides = !mixedBatters && (lefties === 0 || lefties === shots.length);
  const maxZoneRuns = Math.max(1, ...SHOT_ZONES.map((z) => summary.zones[z].runs));
  const sideTotal = summary.offSideRuns + summary.legSideRuns;
  // Zones drawn on the ground follow the lines as drawn (the filter included).
  // Names only when every batter has the same hand: for a mix of hands the
  // same patch of grass is a different zone for each, so show just runs.
  const oneHand = lefties === 0 || lefties === shots.length;
  const sectors = React.useMemo(() => {
    const list = Array.from({ length: 8 }, () => ({ runs: 0, shots: 0 }));
    visible.forEach((s) => {
      const i = sectorOf(s);
      list[i].runs += s.runs;
      list[i].shots += 1;
    });
    return list;
  }, [visible]);
  const maxSectorRuns = Math.max(1, ...sectors.map((z) => z.runs));
  const sectorZone = (i: number): ShotZone => SHOT_ZONES[leftHanded ? 7 - i : i];

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", justifyContent: "center", mb: 1 }} data-no-swipe>
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={t(f.label)}
            onClick={() => setFilter(f.key)}
            data-ga-click={`wagon_filter_${f.key}`}
            sx={{
              ...pill,
              background: filter === f.key ? LIVE_BOARD.green : "#eef2f0",
              color: filter === f.key ? "#fff" : "#26343f",
              "&:hover": { background: filter === f.key ? LIVE_BOARD.green : "#e2e9e5" },
            }}
          />
        ))}
        <Chip
          label={t("Zones")}
          onClick={() => setZonesOn((v) => !v)}
          variant={zonesOn ? "filled" : "outlined"}
          data-ga-click="wagon_zones_toggle"
          sx={{
            ...pill,
            background: zonesOn ? "var(--app-accent-end, #185a9d)" : "transparent",
            color: zonesOn ? "#fff" : "#26343f",
            "&:hover": { background: zonesOn ? "var(--app-accent-end, #185a9d)" : "#e2e9e5" },
          }}
        />
      </Box>
      <Box sx={{ maxWidth: { xs: 440, sm: 340 }, mx: "auto" }}>
        <Ground
          leftHanded={leftHanded}
          showSideLabels={showSides}
          ariaLabel={t("Wagon wheel: {{n}} scoring shots", { n: shots.length })}
        >
          {zonesOn && (
            <g data-testid="wagon-zones">
              {sectors.map((z, i) => (
                <path
                  key={`f${i}`}
                  d={sectorPath(i)}
                  fill="#fff"
                  opacity={z.runs > 0 ? 0.04 + (z.runs / maxSectorRuns) * 0.2 : 0}
                />
              ))}
              {sectors.map((_, i) => {
                const end = groundPoint(i * 45, 100);
                return (
                  <line
                    key={`l${i}`}
                    x1={0}
                    y1={0}
                    x2={end.x}
                    y2={end.y}
                    stroke="#fff"
                    strokeWidth={0.6}
                    strokeDasharray="2 2.5"
                    opacity={0.45}
                  />
                );
              })}
            </g>
          )}
          {visible
            .slice()
            .sort((a, b) => a.runs - b.runs) // boundaries drawn on top
            .map((s, i) => {
              const placed = placeShot(s, s.runs);
              const end = toSvg(placed.x, placed.y);
              return (
                <line
                  key={i}
                  data-testid="wagon-shot"
                  x1={0}
                  y1={0}
                  x2={end.cx}
                  y2={end.cy}
                  stroke={shotColor(s.runs)}
                  strokeWidth={s.runs >= 4 ? 1.6 : 1.1}
                  strokeLinecap="round"
                  opacity={0.92}
                />
              );
            })}
          <circle r={2.2} fill="#0F2E25" stroke="#fff" strokeWidth={0.8} />
          {zonesOn &&
            sectors.map((z, i) => {
              const mid = i * 45 + 22.5;
              const runsAt = groundPoint(mid, oneHand ? 66 : 72);
              // Right under its number, so the two never overlap.
              const nameAt = { x: runsAt.x, y: runsAt.y + 8.5 };
              return (
                <g key={`t${i}`} data-testid="wagon-zone-label">
                  {oneHand && (
                    <text
                      x={nameAt.x}
                      y={nameAt.y + 2.5}
                      textAnchor="middle"
                      style={{ ...zoneTextStyle, fontSize: 6.5, fill: "#fff", paintOrder: "stroke", stroke: "rgba(15,46,37,0.6)", strokeWidth: 1.6 }}
                    >
                      {t(SHOT_ZONE_LABELS[sectorZone(i)])}
                    </text>
                  )}
                  <text
                    x={runsAt.x}
                    y={runsAt.y + 1}
                    textAnchor="middle"
                    style={{ ...zoneTextStyle, fontSize: 10, fill: "#fff", paintOrder: "stroke", stroke: "rgba(15,46,37,0.75)", strokeWidth: 2.2 }}
                  >
                    {z.runs}
                  </text>
                </g>
              );
            })}
        </Ground>
      </Box>
      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", justifyContent: "center", mt: 0.75 }}>
        {SHOT_LEGEND.map((item) => (
          <Box key={item.label} sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: "calc(12px * var(--app-font-scale, 1))", color: "#40505e", fontWeight: 700 }}>
            <Box sx={{ width: 14, height: 4, borderRadius: 2, background: item.color, boxShadow: "0 0 0 1px rgba(15,46,37,0.35)" }} />
            {t(item.label)}
          </Box>
        ))}
      </Box>
      {showZones && summary.runs > 0 && (
        <Box sx={{ mt: 1.25 }}>
          {showSides && sideTotal > 0 && (
            <Box sx={{ mb: 1 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "calc(13.5px * var(--app-font-scale, 1))", fontWeight: 800, color: "#26343f" }}>
                <span>{t("Off side")} {Math.round((summary.offSideRuns / sideTotal) * 100)}%</span>
                <span>{t("Leg side")} {Math.round((summary.legSideRuns / sideTotal) * 100)}%</span>
              </Box>
              <Box sx={{ display: "flex", height: 8, borderRadius: 99, overflow: "hidden", mt: 0.4, gap: "2px" }}>
                <Box sx={{ flex: summary.offSideRuns || 0.001, background: "var(--app-accent-start, #43cea2)" }} />
                <Box sx={{ flex: summary.legSideRuns || 0.001, background: "var(--app-accent-end, #185a9d)" }} />
              </Box>
            </Box>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: 2, rowGap: { xs: 1.25, sm: 0.6 } }}>
            {SHOT_ZONES.map((zone) => {
              const z = summary.zones[zone];
              return (
                <Box key={zone}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "calc(13.5px * var(--app-font-scale, 1))", color: "#26343f" }}>
                    <Box component="span" sx={{ fontWeight: 700 }}>{t(SHOT_ZONE_LABELS[zone])}</Box>
                    <Box component="span" sx={{ fontWeight: 800 }}>
                      {z.runs}
                      <Box component="span" sx={{ fontWeight: 600, opacity: 0.65 }}> ({z.shots})</Box>
                    </Box>
                  </Box>
                  <Box sx={{ height: 7, borderRadius: 99, background: "#e6ecf2", mt: 0.25 }}>
                    <Box sx={{ width: `${(z.runs / maxZoneRuns) * 100}%`, height: "100%", borderRadius: 99, background: "var(--app-accent-end, #185a9d)" }} />
                  </Box>
                </Box>
              );
            })}
          </Box>
          <Typography sx={{ mt: 0.75, fontSize: "calc(13px * var(--app-font-scale, 1))", color: "#5b6976", fontWeight: 600 }}>
            {t("Runs (scoring shots) by zone. Zones are from the batter's side, so left-handers are mirrored.")}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default WagonWheel;
