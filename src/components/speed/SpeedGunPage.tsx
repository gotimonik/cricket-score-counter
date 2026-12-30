import React from "react";
import { Box, Button, LinearProgress, Typography } from "@mui/material";
import { SpeedRounded, VideocamRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import AppBar from "../AppBar";
import MetaHelmet from "../MetaHelmet";
import { SportyHeader, SportyPage } from "../ui/SportyKit";
import { goldButtonSx } from "../ui/Pavilion";
import { scoreboardBackground } from "../home/sporty";
import { BOARD } from "../../utils/brand";
import type { BallKind } from "../../utils/ballSpeed";
import { MAX_SECONDS, canReadVideo, measureVideo, type FilmedAt, type VideoSpeed } from "../../utils/videoSpeed";

const panelSx = { p: { xs: 2, sm: 2.5 }, mb: 2, borderRadius: 4, color: "#fff", border: "1px solid rgba(217,180,90,0.45)", background: scoreboardBackground } as const;
const textSx = { fontSize: 15, lineHeight: 1.5, color: "rgba(255,255,255,0.88) !important" } as const;

function Choice<V extends string | number>({ label, value, options, onChange }: { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <Box role="group" aria-label={label} sx={{ mb: 2 }}>
      <Typography sx={{ mb: 0.75, fontWeight: 800, fontSize: 15, color: "#fff !important" }}>{label}</Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {options.map(([v, text]) => {
          const on = v === value;
          return (
            <Button
              key={v}
              aria-pressed={on}
              onClick={() => onChange(v)}
              sx={{ minHeight: 44, px: 2, borderRadius: 99, textTransform: "none", fontWeight: 800, fontSize: 15, color: on ? BOARD.green : "#fff", background: on ? BOARD.gold : "rgba(255,255,255,0.08)", border: "1px solid rgba(241,214,138,0.5)", "&:hover": { color: on ? BOARD.green : "#fff", background: on ? BOARD.goldLight : "rgba(255,255,255,0.16)" } }}
            >
              {text}
            </Button>
          );
        })}
      </Box>
    </Box>
  );
}

/** Speed gun, first version: measures one ball from a video. Being tried out, not linked yet. */
const SpeedGunPage: React.FC = () => {
  const { t } = useTranslation();
  const [filmedAt, setFilmedAt] = React.useState<FilmedAt>(240);
  const [ball, setBall] = React.useState<BallKind>("leather");
  const [part, setPart] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<VideoSpeed | null>(null);
  const [problem, setProblem] = React.useState("");
  const [speeds, setSpeeds] = React.useState<number[]>([]);
  const file = React.useRef<HTMLInputElement>(null);
  const busy = part !== null;

  const measure = async (chosen: File) => {
    setResult(null);
    setProblem("");
    setPart(0);
    try {
      const found = await measureVideo(chosen, filmedAt, ball, setPart);
      const { reading } = found;
      setResult(found);
      if (reading) setSpeeds((all) => [...all, Math.round(reading.kmh)]);
      else setProblem(t("No clear ball was found. Keep the phone still, side-on, and make sure the ball crosses the whole picture."));
    } catch (error) {
      setProblem(
        (error as Error).message === "long"
          ? t("This video is too long. Cut it to one ball, {{n}} seconds at most.", { n: MAX_SECONDS })
          : t("This video can't be read here. Try another one, or another browser."),
      );
    } finally {
      setPart(null);
    }
  };

  return (
    <>
      <MetaHelmet pageTitle="Speed gun" canonical="/speed-gun" description="Measure bowling speed from a slow-motion video." robots="noindex,nofollow" />
      <AppBar />
      <SportyPage>
        <SportyHeader title={t("Speed gun")} text={t("Measure how fast a ball was, from a slow-motion video. For nets and practice.")} icon={<SpeedRounded />} shirt="red" />

        {result?.reading && (
          <Box sx={{ ...panelSx, textAlign: "center" }} aria-live="polite">
            <Typography sx={{ fontWeight: 900, fontSize: 72, lineHeight: 1, color: `${BOARD.goldLight} !important` }}>{Math.round(result.reading.kmh)}</Typography>
            <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#fff !important" }}>km/h</Typography>
            <Typography sx={{ ...textSx, mt: 0.5 }}>
              {t("About {{n}} km/h more or less. Ball seen in {{f}} pictures.", { n: Math.ceil(result.reading.error), f: result.reading.frames })}
            </Typography>
            <Box component="img" src={result.shot} alt={t("Where the ball was found")} sx={{ mt: 1.5, width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 2 }} />
            <Typography sx={{ ...textSx, mt: 0.5 }}>{t("The rings must be on the ball. If they aren't, the speed is wrong.")}</Typography>
          </Box>
        )}
        {problem && <Box role="alert" sx={panelSx}><Typography sx={textSx}>{problem}</Typography></Box>}
        {speeds.length > 1 && (
          <Box sx={panelSx}>
            <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#fff !important" }}>
              {t("Fastest {{a}} km/h, average {{b}} km/h", { a: Math.max(...speeds), b: Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length) })}
            </Typography>
            <Typography sx={{ ...textSx, mt: 0.5 }}>{speeds.join("  •  ")}</Typography>
          </Box>
        )}

        <Box sx={panelSx}>
          <Choice<FilmedAt> label={t("Filmed at (pictures a second)")} value={filmedAt} onChange={setFilmedAt} options={[[240, "240"], [120, "120"], [60, "60"]]} />
          <Choice<BallKind> label={t("Ball")} value={ball} onChange={setBall} options={[["leather", t("Leather ball")], ["tennis", t("Tennis ball")]]} />
          <input
            ref={file}
            type="file"
            accept="video/*"
            hidden
            aria-label={t("Video of the ball")}
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (chosen) void measure(chosen);
            }}
          />
          {canReadVideo() ? (
            <Button disabled={busy} startIcon={<VideocamRounded />} onClick={() => file.current?.click()} sx={{ ...goldButtonSx, width: { xs: "100%", sm: "auto" } }} data-ga-click="speed_gun_video">
              {busy ? t("Measuring…") : t("Choose a video")}
            </Button>
          ) : (
            <Typography sx={textSx}>{t("This browser can't read videos picture by picture. Please update it.")}</Typography>
          )}
          {part !== null && <LinearProgress variant="determinate" value={part * 100} aria-label={t("Measuring…")} sx={{ mt: 2, height: 8, borderRadius: 4 }} />}
          <Typography sx={{ ...textSx, mt: 1.5 }}>{t("The video stays on your device.")}</Typography>
        </Box>

        <Box sx={panelSx}>
          <Typography component="h2" sx={{ mb: 1, fontWeight: 800, fontSize: 17, color: "#fff !important" }}>{t("How to film")}</Typography>
          <Box component="ol" sx={{ m: 0, pl: 2.5, "& li": { ...textSx, mb: 0.75 } }}>
            <li>{t("Put the phone on a tripod or lean it on something. It must not move.")}</li>
            <li>{t("Stand it 3 to 5 metres to the side of the ball's path, just in front of the bowling crease, looking straight across the pitch.")}</li>
            <li>{t("Turn it sideways and film in slow motion, in good daylight. The bowler should not be in the picture.")}</li>
            <li>{t("Cut the video to one ball, a few seconds.")}</li>
          </Box>
        </Box>
      </SportyPage>
    </>
  );
};

export default SpeedGunPage;
