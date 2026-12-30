import React from "react";
import { Box, Button, MenuItem, Select } from "@mui/material";
import { CampaignRounded, GroupsRounded, StopRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { LIVE_BOARD, goldGlow } from "../../utils/brand";
import useCommentaryLang from "../../hooks/useCommentaryLang";
import { bestVoice, chooseVoice, isCrowdOn, setCrowdOn, switchCommentary, voiceChoices } from "../../utils/commentator";
import { speechOf } from "../../utils/liveCommentary";
import CommentaryLangToggle from "./CommentaryLangToggle";

const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;

/** While the commentary is on: stop it, pick the voice, crowd on or off. */
const ListenBar: React.FC<{ onStop: () => void }> = ({ onStop }) => {
  const { t } = useTranslation();
  const [lang] = useCommentaryLang();
  const [voices, setVoices] = React.useState(voiceChoices);
  const [voice, setVoice] = React.useState(() => bestVoice()?.voiceURI ?? "");
  const [crowd, setCrowd] = React.useState(isCrowdOn);
  const [checked, setChecked] = React.useState(false);
  React.useEffect(() => {
    // Browsers load their voices late.
    const load = () => {
      setVoices(voiceChoices());
      setVoice(bestVoice()?.voiceURI ?? "");
    };
    // After useCommentator has switched the language.
    const soon = window.setTimeout(load, 0);
    setChecked(false);
    const timer = window.setTimeout(() => {
      load();
      setChecked(true);
    }, 2000);
    window.speechSynthesis?.addEventListener?.("voiceschanged", load);
    return () => {
      window.clearTimeout(soon);
      window.clearTimeout(timer);
      window.speechSynthesis?.removeEventListener?.("voiceschanged", load);
    };
  }, [lang]);
  const buttonSx = {
    minHeight: { xs: 38, sm: 44 },
    borderRadius: 99,
    px: 2,
    textTransform: "none",
    fontWeight: 800,
    fontSize: size(14),
    color: "#fff !important",
    border: `1px solid ${goldGlow(35)}`,
  } as const;
  return (
    <Box
      data-testid="listen-bar"
      sx={{ width: "100%", maxWidth: 940, boxSizing: "border-box", p: 1.5, borderRadius: 3, color: "#fff", background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 100%)`, border: `1px solid ${LIVE_BOARD.gold}` }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900, fontSize: size(16), color: LIVE_BOARD.goldLight }}>
        <CampaignRounded /> {t("Commentary is on")}
      </Box>
      {checked && voices.length === 0 && (
        <Box sx={{ mt: 0.5, fontWeight: 600, fontSize: size(14) }}>
          {lang === "hi"
            ? t("This device has no Hindi voice. You can add one in its settings, under text to speech. The written commentary is in Hindi.")
            : t("This device has no English voice. You can add one in its settings, under text to speech.")}
        </Box>
      )}
      <Box sx={{ mt: 1.25, display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
        <Button data-ga-click="commentary_stop" onClick={onStop} startIcon={<StopRounded />} sx={buttonSx}>
          {t("Stop")}
        </Button>
        <Button
          data-ga-click="commentary_crowd"
          aria-pressed={crowd}
          onClick={() => {
            setCrowdOn(!crowd);
            setCrowd(!crowd);
          }}
          startIcon={<GroupsRounded />}
          sx={buttonSx}
        >
          {crowd ? t("Crowd sounds: on") : t("Crowd sounds: off")}
        </Button>
        <CommentaryLangToggle />
        {voices.length > 1 && (
          <Select
            size="small"
            value={voices.some((v) => v.voiceURI === voice) ? voice : ""}
            onChange={(e) => {
              setVoice(e.target.value);
              chooseVoice(e.target.value);
              switchCommentary({ lines: [{ text: speechOf(lang).sample, mood: "up" }] });
            }}
            inputProps={{ "aria-label": t("Voice") }}
            sx={{ minHeight: 44, minWidth: 0, maxWidth: "100%", borderRadius: 99, fontWeight: 700, fontSize: size(14), color: "#1d2b26", background: "#fff", "& .MuiSelect-icon": { color: "#14543f" }, "& fieldset": { borderColor: goldGlow(35) }, "& .MuiSelect-select": { whiteSpace: "normal", color: "#1d2b26 !important" } }}
          >
            {voices.map((v) => (
              <MenuItem key={v.voiceURI} value={v.voiceURI}>{`${v.name} (${v.lang.replace("_", "-")})`}</MenuItem>
            ))}
          </Select>
        )}
      </Box>
    </Box>
  );
};

export default ListenBar;
