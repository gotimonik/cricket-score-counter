import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Stack, Typography } from "@mui/material";
import { LiveTvRounded, SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { LIVE_STREAMING_ID } from "./HomeWhatsNew";
import { ghostButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";

/**
 * Home: "Stream your match" — tells people they can put the live score on
 * their YouTube / Facebook stream, with the four setup steps. Shown on the
 * website and in the apps: the overlay tools work on every device.
 */

const STEPS: { title: string; body: string }[] = [
  {
    title: "Score the match with players",
    body: "Start a match in Cricket Score Counter with player names, on your phone or computer, signed in to your free account. The overlay uses them for batters, bowlers and player cards.",
  },
  {
    title: "Copy the overlay link",
    body: "On your phone or computer, signed in with the same account, open the match and choose Share → \"Show score on your live stream\". The link is private to you. Drag the score bar where you want it.",
  },
  {
    title: "Add it to your streaming app",
    body: "In OBS or Streamlabs on a computer, add a Browser source with the link (1920 × 1080). Streaming from a phone? Add it as a web overlay in an app like Prism Live Studio.",
  },
  {
    title: "Go live",
    body: "Stream to YouTube or Facebook. The score updates on every ball, with innings-break and result cards shown automatically.",
  },
];

const FEATURES = ["Free", "Updates every ball", "Batting & bowling cards", "Drag to place", "Landscape & vertical"];

// The preview bar is drawn at its real design size and scaled to fit.
const BAR_W = 1394;

const BALLS: { label: string; bg: string; fg: string }[] = [
  { label: "1", bg: "rgba(255,255,255,0.1)", fg: "#fff" },
  { label: "4", bg: "#1e88e5", fg: "#fff" },
  { label: "wd", bg: "#f0b429", fg: "#1a1a1a" },
  { label: "6", bg: "#7b3fe4", fg: "#fff" },
  { label: "W", bg: "#d32f2f", fg: "#fff" },
  { label: "2", bg: "rgba(255,255,255,0.1)", fg: "#fff" },
];

/** A stand-in stream frame with the score bar on it (static, no live data). */
const StreamPreview: React.FC = () => {
  const { t } = useTranslation();
  const frameRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(0.3);
  React.useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const fit = () => setScale((el.clientWidth * 0.9) / BAR_W);
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const divider = <Box sx={{ width: "1px", alignSelf: "stretch", my: "12px", background: "rgba(255,255,255,0.12)", flex: "none" }} />;

  return (
    <Box
      ref={frameRef}
      aria-hidden
      sx={{
        position: "relative",
        width: "100%",
        maxWidth: 520,
        mx: "auto",
        aspectRatio: "16 / 9",
        borderRadius: 3,
        overflow: "hidden",
        boxShadow: "0 24px 48px rgba(6,24,18,0.3), 0 4px 10px rgba(6,24,18,0.2)",
        background: "linear-gradient(180deg, #8fbbd9 0%, #b5d3e6 40%, #4f8a3c 40.5%, #3a6b2c 100%)",
      }}
    >
      {/* pitch and stumps, so it reads as a cricket video */}
      <Box sx={{ position: "absolute", left: "46%", top: "26%", width: "8%", height: "50%", borderRadius: 1, background: "#c9a96b" }} />
      <Box sx={{ position: "absolute", left: "48.6%", top: "21%", width: "2.8%", height: "7%", display: "flex", justifyContent: "space-between" }}>
        {[0, 1, 2].map((i) => (
          <Box key={i} sx={{ width: "18%", height: "100%", background: "#f3ead2", borderRadius: "2px" }} />
        ))}
      </Box>
      <Box
        sx={{
          position: "absolute",
          top: 10,
          left: 10,
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          px: 0.9,
          py: 0.25,
          borderRadius: 1,
          background: "#e53935",
          color: "#fff",
          fontWeight: 900,
          fontSize: 11,
          letterSpacing: 1,
        }}
      >
        <Box sx={{ width: 6, height: 6, borderRadius: "50%", background: "#fff", animation: "homeStreamPulse 1.4s ease-in-out infinite" }} />
        {t("LIVE")}
      </Box>

      {/* the score bar, at real size, scaled down */}
      <Box
        sx={{
          position: "absolute",
          left: "50%",
          bottom: "4%",
          width: BAR_W,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: "bottom center",
          borderRadius: "16px",
          overflow: "hidden",
          background: "rgba(8,24,19,0.94)",
          color: "#fff",
          fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          fontVariantNumeric: "tabular-nums",
          boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
          "@keyframes homeStreamPulse": { "0%, 100%": { opacity: 1 }, "50%": { opacity: 0.3 } },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "stretch", height: 78 }}>
          <Box sx={{ width: 240, flex: "none", px: "22px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", background: "linear-gradient(135deg, #43cea2 0%, #185a9d 100%)" }}>
            <Box sx={{ fontSize: 26, fontWeight: 900, lineHeight: 1.15 }}>{t("TIGERS XI")}</Box>
            <Box sx={{ fontSize: 15, fontWeight: 700, opacity: 0.85 }}>{t("v LIONS XI")}</Box>
          </Box>
          <Box sx={{ width: 350, flex: "none", px: "22px", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "14px" }}>
            <Box sx={{ fontSize: 46, fontWeight: 900 }}>128/3</Box>
            <Box sx={{ fontSize: 20, fontWeight: 700, color: "rgba(255,255,255,0.72)" }}>15.4 / 20 ov</Box>
          </Box>
          {divider}
          <Box sx={{ width: 300, flex: "none", px: "20px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px", fontSize: 19 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", fontWeight: 800 }}>
              <span>{t("Rohit P.")} *</span>
              <span>58 <Box component="span" sx={{ fontSize: 15, color: "rgba(255,255,255,0.72)" }}>(36)</Box></span>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", fontWeight: 600, color: "rgba(255,255,255,0.72)" }}>
              <span>{t("Arjun S.")}</span>
              <span>21 <Box component="span" sx={{ fontSize: 15 }}>(17)</Box></span>
            </Box>
          </Box>
          {divider}
          <Box sx={{ width: 220, flex: "none", px: "20px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
            <Box sx={{ fontSize: 19, fontWeight: 800 }}>{t("Vikram K.")}</Box>
            <Box sx={{ fontSize: 17, fontWeight: 700, color: "rgba(255,255,255,0.72)" }}>2-27 (3.4)</Box>
          </Box>
          {divider}
          <Box sx={{ width: 280, flex: "none", px: "14px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
            <Box sx={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "rgba(255,255,255,0.72)" }}>{t("OVER 16")}</Box>
            <Box sx={{ display: "flex", gap: "6px" }}>
              {BALLS.map((b, i) => (
                <Box key={i} sx={{ width: 36, height: 36, borderRadius: "18px", display: "grid", placeItems: "center", fontSize: b.label.length > 1 ? 13 : 16, fontWeight: 800, background: b.bg, color: b.fg }}>
                  {b.label}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <Box sx={{ height: 34, display: "flex", alignItems: "center", justifyContent: "space-between", px: "22px", background: "rgba(255,255,255,0.08)", fontSize: 16, fontWeight: 700, color: "rgba(255,255,255,0.72)" }}>
          <span>CRR 8.17</span>
          <span>cricket-score-counter.com</span>
        </Box>
      </Box>
    </Box>
  );
};

const HomeStreamShowcase: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Box
      component="section"
      id={LIVE_STREAMING_ID}
      aria-label={t("Live-stream score overlay")}
      sx={{ ...pavilionSectionSx, width: "100%", maxWidth: 1080, mx: "auto", mb: 2, scrollMarginTop: "84px", textAlign: "left", boxSizing: "border-box" }}
    >
      <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 2.5, md: 4 }} useFlexGap alignItems={{ md: "center" }}>
        <Box sx={{ flex: 1.15, minWidth: 0 }}>
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
            <LiveTvRounded sx={{ fontSize: 18, color: "#e53935" }} />
            <Typography sx={{ fontWeight: 900, letterSpacing: 1.6, textTransform: "uppercase", fontSize: "calc(11px * var(--app-font-scale, 1))", color: "#b23a2e" }}>
              {t("New · Live streaming")}
            </Typography>
          </Stack>
          <Typography
            component="h2"
            sx={{ fontWeight: 900, color: BOARD.green, fontSize: { xs: "calc(22px * var(--app-font-scale, 1))", sm: "calc(28px * var(--app-font-scale, 1))" }, lineHeight: 1.15, letterSpacing: -0.3 }}
          >
            {t("Put your live score on YouTube and Facebook streams")}
          </Typography>
          <Typography sx={{ mt: 0.75, color: "#55665f", fontWeight: 600, fontSize: { xs: 14, sm: 15.5 }, lineHeight: 1.45 }}>
            {t("Stream your match like it's on TV: a score bar that updates on every ball, plus batting, bowling and partnership cards, all from the score you're already keeping.")}
          </Typography>

          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
            {FEATURES.map((f) => (
              <Box
                key={f}
                sx={{ display: "inline-flex", alignItems: "center", px: 1.1, height: 24, borderRadius: 99, fontSize: 12, fontWeight: 800, color: BOARD.green, background: "rgba(15,46,37,0.07)", border: "1px solid rgba(15,46,37,0.1)" }}
              >
                {t(f)}
              </Box>
            ))}
          </Stack>

          <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 2, display: "grid", gap: 1.25 }}>
            {STEPS.map((step, i) => (
              <Box component="li" key={step.title} sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                <Box
                  sx={{ flex: "none", width: 28, height: 28, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 14, color: "#2a1f05", background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)` }}
                >
                  {i + 1}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, color: BOARD.green, fontSize: 15, lineHeight: 1.3 }}>{t(step.title)}</Typography>
                  <Typography sx={{ fontWeight: 600, color: "#55665f", fontSize: 13.5, lineHeight: 1.45 }}>{t(step.body)}</Typography>
                </Box>
              </Box>
            ))}
          </Box>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }} sx={{ mt: 2.25 }}>
            <Button
              startIcon={<SportsCricketRounded />}
              onClick={() => navigate("/create-game")}
              sx={{ ...goldButtonSx, flex: "none", whiteSpace: "nowrap", width: { xs: "100%", sm: "auto" } }}
              data-ga-click="home_stream_start"
            >
              {t("Start a match")}
            </Button>
            <Button
              onClick={() => navigate("/stream-graphics")}
              sx={{ ...ghostButtonSx, flex: "none", whiteSpace: "nowrap", width: { xs: "100%", sm: "auto" } }}
              data-ga-click="home_stream_catalogue"
            >
              {t("Try the graphics")}
            </Button>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#55665f" }}>
              {t("Works on phones and computers. It's free with a Cricket Score Counter account.")}
            </Typography>
          </Stack>
        </Box>
        {/* On phones the preview goes first: it shows what this is at a glance. */}
        <Box sx={{ flex: 1, minWidth: 0, py: { md: 2 }, order: { xs: -1, md: 0 } }}>
          <StreamPreview />
        </Box>
      </Stack>
    </Box>
  );
};

export default HomeStreamShowcase;
