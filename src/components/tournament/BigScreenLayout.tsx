import React from "react";
import { Box, ButtonBase, Slider, Switch, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { BANNER_SIZE, type BannerPlace, type ScreenSettings } from "../../utils/screenSettings";

const INK = "#0c3558 !important";
const SOFT = "#526274 !important";
/** As they lie on the screen, three in a row; null: nothing there. */
const SPOTS: ({ id: BannerPlace; label: string } | null)[] = [
  { id: "top-left", label: "Top left" },
  { id: "top", label: "Top" },
  { id: "top-right", label: "Top right" },
  null,
  { id: "center", label: "Middle" },
  null,
  { id: "bottom-left", label: "Bottom left" },
  { id: "bottom", label: "Bottom" },
  { id: "bottom-right", label: "Bottom right" },
];

/** The ground's big screen: with or without the score, and where the sponsor banner is and how big. */
const BigScreenLayout: React.FC<{ settings: ScreenSettings; onSettings: (change: Partial<ScreenSettings>) => void; hasSponsors: boolean }> = ({ settings, onSettings, hasSponsors }) => {
  const { t } = useTranslation();
  /** While the slider moves; saved when it is let go. */
  const [size, setSize] = React.useState(settings.bannerSize);
  React.useEffect(() => setSize(settings.bannerSize), [settings.bannerSize]);
  const row = (label: string, note: string, on: boolean, change: (on: boolean) => void) => (
    <Box component="label" sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 0.5, cursor: "pointer" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 750, fontSize: 14, lineHeight: 1.3, color: INK }}>{t(label)}</Typography>
        <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, color: SOFT }}>{t(note)}</Typography>
      </Box>
      <Switch checked={on} onChange={(_, next) => change(next)} inputProps={{ "aria-label": t(label) }} />
    </Box>
  );
  // Without a choice it sits at the bottom left, next to the score.
  const fills = settings.bannerPlace === "center" || (settings.scoreOff && !settings.bannerPlace);
  const place = settings.bannerPlace || (settings.scoreOff ? "center" : "bottom-left");
  return (
    <Box sx={{ p: 1.25, borderRadius: 2.5, background: "#fff", border: "1px solid rgba(12,53,88,0.12)" }}>
      {row("Score", "Off: no score bar and no automatic cards. Cards you press still show.", !settings.scoreOff, (on) => onSettings({ scoreOff: !on }))}
      {hasSponsors && row("Sponsor banner", "The logos that take turns on the screen.", !settings.bannerOff, (on) => onSettings({ bannerOff: !on }))}
      {hasSponsors && !settings.bannerOff && (
        <>
          <Box role="group" aria-label={t("Place of the banner")} sx={{ mt: 1, p: 0.75, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75, borderRadius: 2, background: "#0F2E25" }}>
            {SPOTS.map((spot, i) =>
              spot ? (
                <ButtonBase key={spot.id} aria-pressed={place === spot.id} data-ga-click={`banner_${spot.id}`} onClick={() => onSettings({ bannerPlace: spot.id })} sx={{ minHeight: 40, px: 0.5, borderRadius: 1.5, fontFamily: "inherit", fontWeight: 800, fontSize: 12.5, lineHeight: 1.2, color: place === spot.id ? "#0F2E25" : "#fff", background: place === spot.id ? "#F1D68A" : "rgba(255,255,255,0.12)", "&.Mui-focusVisible": { outline: "2px solid #fff" } }}>
                  {t(spot.label)}
                </ButtonBase>
              ) : (
                <span key={i} />
              ),
            )}
          </Box>
          {fills && (
            <Typography sx={{ mt: 1, fontSize: 12.5, fontWeight: 700, color: INK }}>{t("In the middle, a sponsor fills the screen like a stadium board, above the score when that is on. Pick a corner or an edge for a small banner.")}</Typography>
          )}
          {!fills && <Box sx={{ mt: 1.25, px: 1 }}>
            <Typography sx={{ fontWeight: 750, fontSize: 13.5, color: INK }}>{t("Size: {{size}}%", { size })}</Typography>
            <Slider aria-label={t("Size of the banner")} value={size} min={BANNER_SIZE.min} max={BANNER_SIZE.max} step={BANNER_SIZE.step} onChange={(_, v) => setSize(v as number)} onChangeCommitted={(_, v) => onSettings({ bannerSize: v as number })} sx={{ color: "#0F2E25" }} />
          </Box>}
        </>
      )}
      <Typography sx={{ mt: 0.5, fontSize: 12.5, fontWeight: 600, color: SOFT }}>{t("Only on the big screen at the ground. Streams and TV view keep the score.")}</Typography>
    </Box>
  );
};

export default BigScreenLayout;
