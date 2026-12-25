import React from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { DEFAULT_OVERLAY_BAR, OVERLAY_BARS, type OverlayBar } from "../../utils/overlayBars";
import { overlayLook } from "../../utils/overlayThemes";

interface Props {
  /** A shape, or "" for the inherit option / default. */
  value: OverlayBar | "";
  onChange: (bar: OverlayBar | "") => void;
  /** Theme the little drawings are coloured in. */
  theme?: string;
  /** Adds a first choice with value "" (the overlay link follows the match). */
  inheritLabel?: string;
}

/** A bit of video with a score bar shape at the bottom, in a theme's colours. */
export const BarPicture: React.FC<{ bar: OverlayBar | ""; theme: string }> = ({ bar, theme }) => {
  const look = overlayLook(theme);
  const text = look.light ? "rgba(12,42,31,0.45)" : "rgba(255,255,255,0.55)";
  const words = (width: number | string) => <Box sx={{ width, height: 3, borderRadius: 2, background: text }} />;
  const part = (flex: number, radius: number | string = 0) => (
    <Box sx={{ flex, minWidth: 0, borderRadius: radius, background: look.panel, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: "3px" }}>
      {words("60%")}
      {words("40%")}
    </Box>
  );
  const score = (flex: number, extra: React.CSSProperties = {}) => <Box sx={{ flex, background: look.hiBar }} style={extra} />;

  const sample = () => {
    const row = { display: "flex", width: "100%", height: 15 } as const;
    if (bar === "blocks")
      return (
        <Box sx={{ ...row, gap: "3px", px: 0.5 }}>
          {score(3, { borderRadius: 3 })}
          {part(3, "3px")}
          {part(2, "3px")}
          {part(4, "3px")}
        </Box>
      );
    if (bar === "rounded")
      return (
        <Box sx={{ px: 0.5, width: "100%", boxSizing: "border-box" }}>
          <Box sx={{ ...row, borderRadius: 99, overflow: "hidden", background: look.panel }}>
            {score(3, { borderRadius: 99 })}
            {part(3)}
            {part(5)}
          </Box>
        </Box>
      );
    if (bar === "centre")
      return (
        <Box sx={{ ...row, alignItems: "flex-end", height: 20, px: 0.5 }}>
          <Box sx={{ flex: 4, height: 15, display: "flex" }}>{part(1)}</Box>
          <Box sx={{ flex: 3, height: 20, background: look.hiBar, borderRadius: "4px 4px 0 0" }} />
          <Box sx={{ flex: 4, height: 15, display: "flex" }}>{part(1)}</Box>
        </Box>
      );
    if (bar === "rows")
      return (
        <Box sx={{ width: "100%", px: 0.5, boxSizing: "border-box" }}>
          <Box sx={{ ...row, height: 12 }}>
            {score(4)}
            <Box sx={{ flex: 8, background: look.panel, display: "flex", alignItems: "center", justifyContent: "space-evenly" }}>
              {words("30%")}
              {words("30%")}
            </Box>
          </Box>
          <Box sx={{ height: 9, background: look.accent, display: "flex", alignItems: "center", justifyContent: "space-evenly" }}>
            {words("20%")}
            {words("30%")}
            {words("15%")}
          </Box>
        </Box>
      );
    if (bar === "angled")
      return (
        <Box sx={{ ...row, gap: "1px", px: 0.5 }}>
          {[look.hiBar, look.panel, look.panel, look.panel, look.panel].map((background, i) => (
            <Box key={i} sx={{ flex: [3, 2, 3, 2, 3][i], background, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)", mr: "-4px" }} />
          ))}
        </Box>
      );
    if (bar === "wings")
      return (
        <Box sx={{ ...row, px: 0.5 }}>
          {score(3, { borderRadius: "4px 0 0 4px" })}
          {part(6)}
          <Box sx={{ flex: 3, background: look.accent, borderRadius: "0 4px 4px 0" }} />
        </Box>
      );
    if (bar === "slim")
      return (
        <Box sx={{ ...row, height: 8, px: 0.5 }}>
          {score(3)}
          <Box sx={{ flex: 9, background: look.panel, display: "flex", alignItems: "center", justifyContent: "space-evenly" }}>
            {words("22%")}
            {words("22%")}
            {words("22%")}
          </Box>
        </Box>
      );
    return (
      <Box sx={row}>
        {score(3)}
        {part(3)}
        {part(6)}
      </Box>
    );
  };

  return (
    <Box
      aria-hidden
      sx={{
        height: 44,
        borderRadius: 1,
        overflow: "hidden",
        display: "flex",
        alignItems: "flex-end",
        pb: bar && bar !== "strip" ? 0.5 : 0,
        boxSizing: "border-box",
        background: "linear-gradient(180deg, #a9cbe0 0%, #a9cbe0 40%, #5d9549 41%, #467a36 100%)",
      }}
    >
      {bar ? sample() : null}
    </Box>
  );
};

/** Small drawings of each score bar shape, in the chosen colours. */
const StreamBarPicker: React.FC<Props> = ({ value, onChange, theme = "", inheritLabel }) => {
  const { t } = useTranslation();
  const options: { id: OverlayBar | ""; label: string }[] = [
    ...(inheritLabel ? [{ id: "" as const, label: inheritLabel }] : []),
    ...OVERLAY_BARS.map((b) => ({ id: b.id, label: t(b.label) })),
  ];
  const current = value || (inheritLabel ? "" : DEFAULT_OVERLAY_BAR);
  return (
    <Box role="radiogroup" aria-label={t("Score bar design")} sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(98px, 1fr))", gap: 1 }}>
      {options.map((o) => {
        const selected = current === o.id;
        return (
          <ButtonBase
            key={o.id || "match"}
            role="radio"
            aria-checked={selected}
            data-ga-click={`stream_bar_${o.id || "match"}`}
            onClick={() => onChange(o.id)}
            sx={{
              display: "block",
              p: 0.75,
              borderRadius: 2,
              textAlign: "center",
              background: "#fff",
              border: "2px solid",
              borderColor: selected ? "#0F2E25" : "rgba(12,53,88,0.12)",
              "&.Mui-focusVisible": { outline: "2px solid #185a9d", outlineOffset: 2 },
            }}
          >
            <BarPicture bar={o.id} theme={theme} />
            <Typography sx={{ mt: 0.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.25, fontWeight: 800, fontSize: 12, lineHeight: 1.2, color: "#0c3558 !important" }}>
              {selected && <CheckRounded sx={{ fontSize: 14, flex: "none" }} />}
              {o.label}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
};

export default StreamBarPicker;
