import React from "react";
import { Box, Button, IconButton, TextField } from "@mui/material";
import { Add, Remove } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";
import { MAX_TEAM_SIZE, MIN_TEAM_SIZE, isTeamSize, wicketsForSize } from "../utils/teamSize";

const LINE = "rgba(15,46,37,0.12)";
const MUTED = "#5f6b66";
const INK = "#1d2b26";

interface Props {
  names: [string, string];
  sizes: [number, number];
  onChange: (sizes: [number, number]) => void;
  /** One number for both teams, or one each. */
  separate: boolean;
  onSeparateChange: (separate: boolean) => void;
  /** The last batter keeps batting: every wicket has to fall. */
  lastBatsAlone: boolean;
}

/** A match without player names: how many play in each team, so the innings ends when they are all out. */
const TeamSizePicker: React.FC<Props> = ({ names, sizes, onChange, separate, onSeparateChange, lastBatsAlone }) => {
  const { t } = useTranslation();
  const allOutText = (size: number) => {
    if (!isTeamSize(size)) return "";
    const count = wicketsForSize(size, lastBatsAlone);
    return count === 1 ? t("All out after 1 wicket") : t("All out after {{count}} wickets", { count });
  };

  const row = (label: string, size: number, set: (size: number) => void) => {
    const step = (by: number) => set(Math.min(MAX_TEAM_SIZE, Math.max(MIN_TEAM_SIZE, (Number(size) || 0) + by)));
    const buttonSx = {
      width: 44,
      height: 44,
      flexShrink: 0,
      borderRadius: 2,
      background: "#fff",
      border: `1px solid ${LINE}`,
      color: BOARD.green,
      "&.Mui-disabled": { opacity: 0.4 },
    } as const;
    return (
      <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", py: 1.5, "& + &": { borderTop: `1px solid ${LINE}` } }}>
        <Box sx={{ flex: "1 1 130px", minWidth: 0 }}>
          <Box sx={{ fontWeight: 800, fontSize: "calc(14px * var(--app-font-scale, 1))", color: INK, overflowWrap: "anywhere" }}>{label}</Box>
          <Box sx={{ mt: 0.25, fontWeight: 600, fontSize: "calc(12px * var(--app-font-scale, 1))", lineHeight: 1.35, color: MUTED }}>{allOutText(size)}</Box>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <IconButton data-ga-click="team_size_decrease" aria-label={t("Fewer players: {{label}}", { label })} onClick={() => step(-1)} disabled={size <= MIN_TEAM_SIZE} sx={buttonSx}>
            <Remove />
          </IconButton>
          <TextField
            type="number"
            variant="standard"
            value={size || ""}
            onChange={(e) => set(Number(e.target.value))}
            InputProps={{ disableUnderline: true }}
            inputProps={{
              "aria-label": label,
              min: MIN_TEAM_SIZE,
              max: MAX_TEAM_SIZE,
              inputMode: "numeric",
              style: { textAlign: "center", fontWeight: 900, fontSize: "calc(24px * var(--app-font-scale, 1))", color: BOARD.green, padding: 0, MozAppearance: "textfield" },
            }}
            sx={{
              width: 52,
              "& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button": { WebkitAppearance: "none", margin: 0 },
            }}
          />
          <IconButton data-ga-click="team_size_increase" aria-label={t("More players: {{label}}", { label })} onClick={() => step(1)} disabled={size >= MAX_TEAM_SIZE} sx={buttonSx}>
            <Add />
          </IconButton>
        </Box>
      </Box>
    );
  };

  return (
    <Box sx={{ px: { xs: 1.5, sm: 2 }, borderRadius: 3, background: "#fff", border: `1px solid ${LINE}`, boxShadow: "0 1px 2px rgba(15,46,37,0.06)" }}>
      {separate
        ? names.map((name, i) =>
            row(t("Players in {{team}}", { team: name.trim() }), sizes[i], (size) => onChange(i ? [sizes[0], size] : [size, sizes[1]])),
          )
        : row(t("Players in each team"), sizes[0], (size) => onChange([size, size]))}
      <Button
        data-ga-click={separate ? "team_size_same" : "team_size_separate"}
        onClick={() => {
          if (separate) onChange([sizes[0], sizes[0]]);
          onSeparateChange(!separate);
        }}
        sx={{ minHeight: { xs: 38, sm: 44 }, px: 0, mb: 0.5, textAlign: "left", textTransform: "none", fontWeight: 800, color: BOARD.green, textDecoration: "underline" }}
      >
        {separate ? t("Same number in both teams") : t("Teams have different numbers?")}
      </Button>
    </Box>
  );
};

export default TeamSizePicker;
