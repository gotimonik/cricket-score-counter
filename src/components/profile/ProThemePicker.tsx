import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, ButtonBase, Paper, Typography } from "@mui/material";
import { CheckRounded, LockRounded, PaletteRounded } from "@mui/icons-material";
import PremiumBadge from "../stats/PremiumBadge";
import {
  PRO_THEMES,
  applyAppPreferences,
  getStoredAppPreferences,
  getStoredProTheme,
  setStoredProTheme,
  themeGradients,
  type AppTheme,
} from "../../utils/appPreferences";
import { isPremiumFeatureUnlocked } from "../../utils/premium";

/** Premium: pick the app's colours. Applies straight away on this device. */
const ProThemePicker: React.FC = () => {
  const unlocked = isPremiumFeatureUnlocked("appThemes");
  const [current, setCurrent] = React.useState<AppTheme>(() => getStoredProTheme());

  const choose = (theme: AppTheme) => {
    if (!unlocked) return;
    setStoredProTheme(theme);
    setCurrent(theme);
    applyAppPreferences({ ...getStoredAppPreferences(), theme });
  };

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, border: "1px solid #e3e9ee", background: "#fff" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
        <PaletteRounded sx={{ color: "#c79a2a" }} />
        <Typography sx={{ fontWeight: 900, color: "#0c3558", fontSize: "calc(16px * var(--app-font-scale, 1))" }}>
          App theme
        </Typography>
        <PremiumBadge />
      </Box>
      <Typography sx={{ color: "#5b6976", fontWeight: 600, fontSize: "calc(13px * var(--app-font-scale, 1))", mb: 1.5 }}>
        Colours for the pages and accents on this device. The header keeps the Pavilion look.
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(8, minmax(0, 1fr))" }, gap: 1 }}>
        {PRO_THEMES.map(({ value, label }) => {
          const g = themeGradients[value];
          const selected = current === value;
          return (
            <ButtonBase
              key={value}
              onClick={() => choose(value)}
              disabled={!unlocked}
              data-ga-click={`pro_theme_${value}`}
              aria-pressed={selected}
              aria-label={`${label} theme`}
              sx={{ flexDirection: "column", gap: 0.5, borderRadius: 2, p: 0.5 }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: g.page,
                  display: "grid",
                  placeItems: "center",
                  boxShadow: selected ? `0 0 0 3px #fff, 0 0 0 5px ${g.accentStart}` : "0 0 0 1px rgba(15,46,37,0.2)",
                  position: "relative",
                }}
              >
                <Box sx={{ position: "absolute", right: 2, bottom: 2, width: 14, height: 14, borderRadius: "50%", background: `linear-gradient(135deg, ${g.accentStart}, ${g.accentEnd})`, border: "2px solid #fff" }} />
                {selected && <CheckRounded sx={{ color: "#fff", fontSize: 20 }} />}
                {!unlocked && !selected && <LockRounded sx={{ color: "rgba(255,255,255,0.85)", fontSize: 16 }} />}
              </Box>
              <Typography sx={{ fontSize: 12, fontWeight: selected ? 900 : 700, color: "#26343f" }}>{label}</Typography>
            </ButtonBase>
          );
        })}
      </Box>
      {!unlocked && (
        <Typography sx={{ mt: 1, fontSize: 13, fontWeight: 700, color: "#5b6976" }}>
          Themes are part of Premium.{" "}
          <Box component={RouterLink} to="/premium" sx={{ color: "var(--app-accent-text, #185a9d)", fontWeight: 900 }}>
            See Premium
          </Box>
        </Typography>
      )}
    </Paper>
  );
};

export default ProThemePicker;
