import React from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { CheckRounded, ColorizeRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { OVERLAY_THEMES, overlayLook } from "../../utils/overlayThemes";

interface Props {
  /** Theme id, "#rrggbb" for an own colour, or "" for the inherit option / default. */
  value: string;
  onChange: (theme: string) => void;
  /** Adds a first choice with value "" (the overlay link follows the match). */
  inheritLabel?: string;
}

/** Small score bars in each theme's colours; the last one takes any team colour. */
const StreamThemePicker: React.FC<Props> = ({ value, onChange, inheritLabel }) => {
  const { t } = useTranslation();
  const custom = value.startsWith("#");
  const tileSx = (selected: boolean) =>
    ({
      position: "relative",
      display: "block",
      p: 0.75,
      borderRadius: 2,
      textAlign: "center",
      background: "#fff",
      border: "2px solid",
      borderColor: selected ? "#0F2E25" : "rgba(12,53,88,0.12)",
      "&.Mui-focusVisible, &:focus-within": { outline: "2px solid #185a9d", outlineOffset: 2 },
    }) as const;
  const sample = (theme: string, icon?: React.ReactNode) => {
    const look = overlayLook(theme);
    const ink = look.light ? "#0c2a1f" : "#fff";
    return (
      <Box aria-hidden sx={{ display: "flex", height: 30, borderRadius: 1, overflow: "hidden", background: look.panel, boxShadow: `inset 0 2px 0 ${look.hi}, 0 0 0 1px rgba(0,0,0,0.12)` }}>
        <Box sx={{ width: "42%", display: "grid", placeItems: "center", background: look.hiBar, color: look.onHi, clipPath: `polygon(0 0, 100% 0, calc(100% - ${look.cut * 7}px) 100%, 0 100%)`, "& svg": { fontSize: 16 }, fontSize: 10.5, fontWeight: 900 }}>
          {icon ?? "CSC"}
        </Box>
        <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.4, fontSize: 11, fontWeight: 900, color: ink }}>
          86/2
        </Box>
      </Box>
    );
  };
  const label = (text: string, selected: boolean) => (
    <Typography sx={{ mt: 0.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.25, fontWeight: 800, fontSize: 12, lineHeight: 1.2, color: "#0c3558 !important" }}>
      {selected && <CheckRounded sx={{ fontSize: 14, flex: "none" }} />}
      {text}
    </Typography>
  );

  const options = [
    ...(inheritLabel ? [{ id: "", label: inheritLabel }] : []),
    ...OVERLAY_THEMES.map((x) => ({ id: x.id, label: t(x.label) })),
  ];
  const current = value || (inheritLabel ? "" : OVERLAY_THEMES[0].id);
  return (
    <Box role="radiogroup" aria-label={t("Theme")} sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(98px, 1fr))", gap: 1 }}>
      {options.map((o) => (
        <ButtonBase key={o.id || "match"} role="radio" aria-checked={current === o.id} data-ga-click={`stream_theme_${o.id || "match"}`} onClick={() => onChange(o.id)} sx={tileSx(current === o.id)}>
          {sample(o.id)}
          {label(o.label, current === o.id)}
        </ButtonBase>
      ))}
      <Box component="label" sx={{ ...tileSx(custom), cursor: "pointer" }}>
        {sample(custom ? value : "#2e7d32", <ColorizeRounded />)}
        {label(t("Your colour"), custom)}
        <input
          type="color"
          aria-label={t("Your colour")}
          data-ga-click="stream_theme_custom"
          value={custom ? value : "#2e7d32"}
          onChange={(e) => onChange(e.target.value)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", border: 0, padding: 0 }}
        />
      </Box>
    </Box>
  );
};

export default StreamThemePicker;
