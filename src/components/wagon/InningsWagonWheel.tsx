import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import WagonWheel from "./WagonWheel";
import { computeInnings, type BattingLine, type OversMap, type WagonShot } from "../../utils/matchStats";
import { statCardBackground } from "../../utils/cardSurface";

/**
 * Wagon wheel for one innings: the whole team or one batter. Renders nothing
 * when no shot directions were recorded (shot tracking is optional).
 */
const InningsWagonWheel: React.FC<
  | { overs: OversMap | undefined; battingTeam: string; bowlingTeam: string; ballsPerOver: number; batting?: never }
  /** Batting lines already computed (e.g. a public scorecard from the API). */
  | { batting: BattingLine[]; overs?: never; battingTeam?: never; bowlingTeam?: never; ballsPerOver?: never }
> = ({ overs, battingTeam = "", bowlingTeam = "", ballsPerOver = 6, batting }) => {
  const { t } = useTranslation();
  const lines = React.useMemo(
    () => batting ?? computeInnings(overs ?? {}, battingTeam, bowlingTeam, ballsPerOver).batting,
    [batting, overs, battingTeam, bowlingTeam, ballsPerOver],
  );
  const batters = lines.filter((b) => b.shots && b.shots.length > 0);
  const [selected, setSelected] = React.useState<string>("");
  if (batters.length === 0) return null;

  const current = batters.find((b) => b.name === selected);
  const shots: WagonShot[] = current ? current.shots ?? [] : batters.flatMap((b) => b.shots ?? []);

  return (
    <Box
      sx={{
        mt: 1.25,
        border: "1.5px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 35%, transparent 65%)",
        borderRadius: 3,
        p: { xs: 1, sm: 1.5 },
        background: statCardBackground,
      }}
    >
      <Typography sx={{ fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))", color: "var(--app-accent-text, #185a9d)", mb: 0.75 }}>
        {t("Wagon wheel")}
      </Typography>
      <Box sx={{ display: "flex", gap: 0.75, overflowX: "auto", pb: 0.75, mb: 0.5 }} data-no-swipe>
        <Chip
          size="small"
          label={t("All batters")}
          onClick={() => setSelected("")}
          variant={current ? "outlined" : "filled"}
          color={current ? "default" : "primary"}
          sx={{ fontWeight: 800, flexShrink: 0 }}
        />
        {batters.map((b) => (
          <Chip
            key={b.name}
            size="small"
            label={`${b.name} ${b.runs}`}
            onClick={() => setSelected(b.name)}
            variant={current?.name === b.name ? "filled" : "outlined"}
            color={current?.name === b.name ? "primary" : "default"}
            sx={{ fontWeight: 800, flexShrink: 0 }}
          />
        ))}
      </Box>
      <WagonWheel shots={shots} mixedBatters={!current} />
    </Box>
  );
};

export default InningsWagonWheel;
