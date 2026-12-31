import React from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { CheckRounded, ColorizeRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { overlayLook } from "../../utils/overlayThemes";
import { MATCH_LOOK, sponsorLook, SPONSOR_LOOKS } from "../../utils/sponsorLooks";

interface Props {
  value: string;
  onChange: (look: string) => void;
  /** Theme of the match, for "Match colours". */
  matchTheme: string;
}

/** Colours of the sponsors: small stages to pick from, the match's colours, or any own colour. */
const SponsorLookPicker: React.FC<Props> = ({ value, onChange, matchTheme }) => {
  const { t } = useTranslation();
  const match = overlayLook(matchTheme);
  const custom = value.startsWith("#");
  // The colour wheel sends every colour on the way: only the one it stops at is saved.
  const [own, setOwn] = React.useState(custom ? value : "#ff7a1a");
  const timer = React.useRef(0);
  React.useEffect(() => {
    if (custom) setOwn(value);
  }, [custom, value]);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const tileSx = (on: boolean) =>
    ({
      position: "relative",
      display: "block",
      p: 0.75,
      borderRadius: 2,
      textAlign: "center",
      background: "#fff",
      border: "2px solid",
      borderColor: on ? "#0F2E25" : "rgba(12,53,88,0.12)",
      "&.Mui-focusVisible, &:focus-within": { outline: "2px solid #185a9d", outlineOffset: 2 },
    }) as const;
  const sample = (id: string, icon?: React.ReactNode) => {
    const look = sponsorLook(id, match);
    const light = (part: number, alpha: number) => `rgba(${look.hall.map((v) => Math.round(v * 255 * part)).join(",")},${alpha})`;
    return (
      <Box aria-hidden sx={{ display: "grid", placeItems: "center", height: 40, borderRadius: 1, overflow: "hidden", background: `radial-gradient(ellipse 60% 45% at 50% 100%, rgba(${look.glow.map((v) => Math.round(v * 255)).join(",")},0.55), transparent), linear-gradient(180deg, ${light(0.5, 1)}, ${light(0.1, 1)})`, "& svg": { fontSize: 20, color: look.ink } }}>
        {icon ?? <Box component="span" sx={{ fontFamily: "Inter, Arial, sans-serif", fontSize: 18, lineHeight: 1, fontWeight: 900, color: look.ink, textShadow: `0 1px 0 ${look.shades.mid}, 0 2px 0 ${look.shades.low}, 0 3px 0 ${look.shades.dark}` }}>ABC</Box>}
      </Box>
    );
  };
  const label = (text: string, on: boolean) => (
    <Typography sx={{ mt: 0.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 0.25, fontWeight: 800, fontSize: 12, lineHeight: 1.2, color: "#0c3558 !important" }}>
      {on && <CheckRounded sx={{ fontSize: 14, flex: "none" }} />}
      {text}
    </Typography>
  );
  const current = value || SPONSOR_LOOKS[0].id;
  const options = [...SPONSOR_LOOKS.map(({ id, label: name }) => ({ id, name })), { id: MATCH_LOOK, name: "Match colours" }];
  return (
    <Box role="radiogroup" aria-label={t("Sponsor colours")} sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(98px, 1fr))", gap: 1 }}>
      {options.map((o) => (
        <ButtonBase key={o.id} role="radio" aria-checked={current === o.id} data-ga-click={`sponsor_look_${o.id}`} onClick={() => onChange(o.id)} sx={tileSx(current === o.id)}>
          {sample(o.id)}
          {label(t(o.name), current === o.id)}
        </ButtonBase>
      ))}
      <Box component="label" sx={{ ...tileSx(custom), cursor: "pointer" }}>
        {sample(own, <ColorizeRounded />)}
        {label(t("Your colour"), custom)}
        <input
          type="color"
          aria-label={t("Your colour for sponsors")}
          data-ga-click="sponsor_look_custom"
          value={own}
          onChange={(e) => {
            const next = e.target.value;
            setOwn(next);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => onChange(next), 400);
          }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", border: 0, padding: 0 }}
        />
      </Box>
    </Box>
  );
};

export default SponsorLookPicker;
