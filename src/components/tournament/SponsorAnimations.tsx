import React from "react";
import { Box, Button, ButtonBase, Chip, Switch, Typography } from "@mui/material";
import { LocalCafeRounded, PlayArrowRounded, RocketLaunchRounded, SportsCricketRounded, StopRounded, StraightenRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import SponsorLookPicker from "./SponsorLookPicker";
import type { ScreenSettings, SponsorPlays } from "../../utils/screenSettings";
import { canPlaySponsor, sponsorsOf, sponsorTitle, type Sponsor, type SponsorCue } from "../../utils/sponsors";

interface Props {
  sponsors: Sponsor[];
  /** The animation of a four, six, wicket or break, then its sponsor. */
  onPlayCue: (cue: SponsorCue, label: string) => void;
  onPlaySponsor: (sponsor: Sponsor) => void;
  onStop: () => void;
  /** What plays by itself, for the whole tournament; missing: can't be changed here. */
  settings?: Pick<ScreenSettings, "autoOff" | "soundOff" | "plays" | "sponsorLook">;
  /** Theme of the match, for sponsors in its colours. */
  matchTheme?: string;
  onSettings?: (change: Partial<ScreenSettings>) => void;
}

const CUES: { id: SponsorCue; label: string; auto: string; color: string; icon: React.ReactNode }[] = [
  { id: "four", label: "Four", auto: "On every four", color: "#1b8a5a", icon: <StraightenRounded /> },
  { id: "six", label: "Six", auto: "On every six", color: "#7b3fe4", icon: <RocketLaunchRounded /> },
  { id: "wicket", label: "Wicket", auto: "On every wicket", color: "#c62828", icon: <SportsCricketRounded /> },
  { id: "drinks", label: "Drinks break", auto: "On a drinks break", color: "#00809d", icon: <LocalCafeRounded /> },
];
const PLAYS: { id: SponsorPlays; label: string; note: string }[] = [
  { id: "all", label: "Everything", note: "Animation, then the video or photo, with sound." },
  { id: "sound", label: "Only sound", note: "The sound plays and the picture stays as it is." },
  { id: "video", label: "Only video", note: "The video with its own sound, without the animation. Without a video its photo or logo shows." },
  { id: "animation", label: "Only animation", note: "The animation with the logo, without video, photo or sound." },
];
const INK = "#0c3558 !important";
const SOFT = "#526274 !important";
const headSx = { mb: 0.75, fontWeight: 900, fontSize: 14.5, color: INK } as const;
const boxSx = { p: 1.25, borderRadius: 2.5, background: "#fff", border: "1px solid rgba(12,53,88,0.12)" } as const;

/** Sponsors on the big screen and in TV view: play one now, and choose what plays by itself. */
const SponsorAnimations: React.FC<Props> = ({ sponsors, onPlayCue, onPlaySponsor, onStop, settings, matchTheme = "", onSettings }) => {
  const { t } = useTranslation();
  const row = (label: string, note: string, on: boolean, change: (on: boolean) => void) => (
    <Box key={label} component="label" sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 0.5, cursor: "pointer" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 750, fontSize: 14, lineHeight: 1.3, color: INK }}>{t(label)}</Typography>
        <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, color: SOFT, overflowWrap: "anywhere" }}>{note}</Typography>
      </Box>
      <Switch checked={on} onChange={(_, next) => change(next)} inputProps={{ "aria-label": t(label) }} />
    </Box>
  );
  const plays = settings?.plays ?? "all";
  const playable = sponsors.filter((s) => canPlaySponsor(s, plays));
  const hasScene = plays === "all" || plays === "animation";
  /** One button for all of them: each press the next one. */
  const turnRef = React.useRef(0);
  const playNext = () => {
    onPlaySponsor(playable[turnRef.current % playable.length]);
    turnRef.current += 1;
  };
  const nothing = t(plays === "sound" ? "No sound to play" : "No sponsor");
  const namesOf = (cue: SponsorCue) => sponsorsOf(playable, cue).map((s) => s.name).join(", ");

  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Box role="group" aria-label={t("Play now")} sx={boxSx}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
          <Typography sx={{ ...headSx, flex: 1, mb: 0 }}>{t("Play now")}</Typography>
          <Button size="small" data-ga-click="sponsor_animation_stop" startIcon={<StopRounded />} onClick={onStop} sx={{ borderRadius: 99, fontWeight: 800, color: "#a3231a !important", background: "#fdecea", px: 1.5 }}>
            {t("Stop")}
          </Button>
        </Box>
        {sponsors.length > 0 && (
          <Button fullWidth variant="contained" data-ga-click="sponsor_play_next" startIcon={<PlayArrowRounded />} disabled={!playable.length} onClick={playNext} sx={{ mb: 1, minHeight: 48, borderRadius: 2.5, fontWeight: 900, textTransform: "none", background: "#0F2E25", color: "#fff !important", "&:hover": { background: "#1a4638" } }}>
            {t(playable.length ? "Play next sponsor" : "No sponsor has a sound")}
          </Button>
        )}
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
          {CUES.map((c) => (
            <ButtonBase
              key={c.id}
              disabled={!hasScene && !namesOf(c.id)}
              data-ga-click={`sponsor_animation_${c.id}`}
              onClick={() => onPlayCue(c.id, t(c.label))}
              sx={{ minHeight: 56, px: 1, py: 0.75, gap: 1, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderRadius: 2.5, border: "1px solid rgba(12,53,88,0.12)", background: "#fff", "&:hover": { background: "#fbf6e6", borderColor: "#D9B45A" }, "&.Mui-focusVisible": { outline: "2px solid #185a9d", outlineOffset: 2 } }}
            >
              <Box sx={{ width: 34, height: 34, flex: "none", borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: c.color, "& svg": { fontSize: 20 } }}>{c.icon}</Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 850, fontSize: 13.5, lineHeight: 1.2, color: INK }}>{t(c.label)}</Typography>
                <Typography sx={{ fontWeight: 600, fontSize: 12, lineHeight: 1.25, color: SOFT, overflowWrap: "anywhere" }}>{namesOf(c.id) || (hasScene ? t("Animation only") : nothing)}</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
        {sponsors.length > 0 && (
          <Box role="group" aria-label={t("One sponsor")} sx={{ mt: 1.25 }}>
            <Typography sx={{ mb: 0.5, fontWeight: 750, fontSize: 13, color: SOFT }}>{t("One sponsor")}</Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {playable.map((s) => (
                <Chip
                  key={s.id}
                  label={[s.name, sponsorTitle(s) && t(sponsorTitle(s))].filter(Boolean).join(" · ")}
                  data-ga-click="stream_sponsor_play"
                  onClick={() => onPlaySponsor(s)}
                  sx={{ height: "auto", minHeight: 34, fontWeight: 800, background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } }}
                />
              ))}
            </Box>
          </Box>
        )}
      </Box>

      {settings?.sponsorLook !== undefined && onSettings && (
        <Box role="group" aria-label={t("Colours")} sx={boxSx}>
          <Typography sx={headSx}>{t("Sponsor colours")}</Typography>
          <SponsorLookPicker value={settings.sponsorLook} matchTheme={matchTheme} onChange={(next) => onSettings({ sponsorLook: next })} />
          <Typography sx={{ mt: 0.75, fontSize: 12.5, lineHeight: 1.35, color: SOFT }}>{t("For names, frames and the stage, in every match. Changes on the screen at once.")}</Typography>
        </Box>
      )}

      {settings && onSettings && (
        <Box role="group" aria-label={t("What a sponsor plays")} sx={boxSx}>
          <Typography sx={headSx}>{t("What a sponsor plays")}</Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {PLAYS.map((p) => {
              const on = p.id === plays;
              return <Chip key={p.id} label={t(p.label)} aria-pressed={on} variant={on ? "filled" : "outlined"} data-ga-click={`sponsor_plays_${p.id}`} onClick={() => !on && onSettings({ plays: p.id })} sx={{ minHeight: 36, fontWeight: 800, ...(on ? { background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } } : { color: "#0F2E25" }) }} />;
            })}
          </Box>
          <Typography sx={{ mt: 0.75, fontSize: 12.5, lineHeight: 1.35, color: SOFT }}>{t(PLAYS.find((p) => p.id === plays)!.note)}</Typography>
        </Box>
      )}

      {settings && onSettings && (
        <Box role="group" aria-label={t("Plays by itself")} sx={boxSx}>
          <Typography sx={headSx}>{t("Plays by itself")}</Typography>
          {CUES.map((c) =>
            row(c.auto, namesOf(c.id) || (hasScene ? t("Animation only") : nothing), !settings.autoOff.includes(c.id), (on) =>
              onSettings({ autoOff: on ? settings.autoOff.filter((x) => x !== c.id) : [...settings.autoOff, c.id] }),
            ),
          )}
          {(plays === "all" || plays === "video") && <Box sx={{ mt: 0.5, pt: 0.5, borderTop: "1px solid rgba(12,53,88,0.12)" }}>
            {row("Sponsor sound", t("Music and video sound"), !settings.soundOff, (on) => onSettings({ soundOff: !on }))}
          </Box>}
        </Box>
      )}
      <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: SOFT }}>
        {t("On the big screen and in TV view. In TV view and on streams an animation needs a sponsor to play.")}
      </Typography>
    </Box>
  );
};

export default SponsorAnimations;
