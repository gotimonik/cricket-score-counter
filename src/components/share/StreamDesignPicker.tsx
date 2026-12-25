import React from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { OVERLAY_DESIGNS } from "../../utils/overlayDesigns";
import { DEFAULT_OVERLAY_BAR, type OverlayBar } from "../../utils/overlayBars";
import { DEFAULT_OVERLAY_THEME } from "../../utils/overlayThemes";
import { BarPicture } from "./StreamBarPicker";

interface Props {
  bar: OverlayBar | "";
  theme: string;
  onPick: (bar: OverlayBar, theme: string) => void;
}

const FIRST = 6;

/** Shape and colours together, in one tap. */
const StreamDesignPicker: React.FC<Props> = ({ bar, theme, onPick }) => {
  const { t } = useTranslation();
  const [all, setAll] = React.useState(false);
  const isOn = (d: (typeof OVERLAY_DESIGNS)[number]) =>
    d.bar === (bar || DEFAULT_OVERLAY_BAR) && d.theme === (theme || DEFAULT_OVERLAY_THEME);
  // The one in use is always in view.
  const shown = all ? OVERLAY_DESIGNS : OVERLAY_DESIGNS.filter((d, i) => i < FIRST || isOn(d));
  return (
    <>
      <Box role="radiogroup" aria-label={t("Ready-made designs")} sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(98px, 1fr))", gap: 1 }}>
        {shown.map((d) => {
          const selected = isOn(d);
          return (
            <ButtonBase
              key={d.name}
              role="radio"
              aria-checked={selected}
              data-ga-click="stream_design"
              onClick={() => onPick(d.bar, d.theme)}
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
              <BarPicture bar={d.bar} theme={d.theme} />
              <Typography sx={{ mt: 0.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.25, fontWeight: 800, fontSize: 12, lineHeight: 1.2, color: "#0c3558 !important" }}>
                {selected && <CheckRounded sx={{ fontSize: 14, flex: "none" }} />}
                {d.name}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
      <Button
        size="small"
        data-ga-click="stream_designs_all"
        onClick={() => setAll((v) => !v)}
        sx={{ mt: 0.75, borderRadius: 99, fontWeight: 800, textTransform: "none" }}
      >
        {all ? t("Show fewer") : t("Show all {{n}} designs", { n: OVERLAY_DESIGNS.length })}
      </Button>
    </>
  );
};

export default StreamDesignPicker;
