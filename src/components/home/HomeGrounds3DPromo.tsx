import React from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { GavelRounded, StadiumRounded, ThreeDRotationRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { GROUNDS } from "../../content/grounds";

// Fielder dots for the little field illustration (x, y in a 200x200 box,
// ground centred at 100,100 with radius 88; 30-yard circle radius 44).
const DOTS: [number, number, string][] = [
  [100, 74, "#f1d68a"], // bowler, just behind the stumps at the far end
  [100, 128, "#ff7a59"], // keeper
  [72, 100, "#4fc3f7"],
  [128, 100, "#4fc3f7"],
  [80, 66, "#4fc3f7"],
  [122, 136, "#4fc3f7"],
  [136, 70, "#4fc3f7"],
  [64, 134, "#4fc3f7"],
  [38, 72, "#b388ff"],
  [160, 142, "#b388ff"],
  [150, 40, "#b388ff"],
];

/**
 * Home-page entry point to the 3D grounds explorer and Rules in 3D.
 * Deliberately a plain SVG (no three.js) so the Home page stays fast.
 */
const HomeGrounds3DPromo: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The dots grow and shrink, which the phone has to draw again each time. So
  // only while the picture is on the screen.
  const pictureRef = React.useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = React.useState(false);
  React.useEffect(() => {
    const picture = pictureRef.current;
    if (!picture || typeof IntersectionObserver === "undefined") return undefined;
    const seen = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting));
    seen.observe(picture);
    return () => seen.disconnect();
  }, []);
  const plays = inView ? "running" : "paused";

  return (
    <Box
      component="section"
      aria-labelledby="home-3d-title"
      sx={{
        width: "100%",
        maxWidth: 1080,
        mx: "auto",
        mb: 1.75,
        p: { xs: 2, sm: 2.5 },
        borderRadius: { xs: 4, sm: 5 },
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "176px minmax(0, 1fr)", md: "200px minmax(0, 1fr)" },
        gap: { xs: 1.5, sm: 2.5 },
        alignItems: "center",
        textAlign: "left",
        color: BOARD.chalk,
        background: `radial-gradient(120% 140% at 0% 0%, #23604c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`,
        border: `1px solid ${BOARD.gold}`,
        boxShadow: "0 18px 40px rgba(0,0,0,0.25)",
        animation: "homeRise 0.75s ease-out both",
        // A flat 2D spin: the old rotateX tilt + a non-round viewBox made the
        // ground read as a wobbling oval instead of a round field.
        "@keyframes groundSpin": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "@keyframes dotPulse": {
          "0%, 100%": { r: 4.5 },
          "50%": { r: 6 },
        },
      }}
    >
      <Box
        ref={pictureRef}
        aria-hidden
        sx={{
          justifySelf: "center",
          width: { xs: 150, sm: 176 },
          aspectRatio: "1 / 1",
          display: "grid",
          placeItems: "center",
        }}
      >
        <Box
          component="svg"
          viewBox="0 0 200 200"
          sx={{
            width: "100%",
            height: "100%",
            display: "block",
            overflow: "visible",
            filter: "drop-shadow(0 10px 14px rgba(0,0,0,0.35))",
            animation: "groundSpin 26s linear infinite",
            animationPlayState: plays,
            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          }}
        >
          <defs>
            <radialGradient id="home3dGrass" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#5fb552" />
              <stop offset="100%" stopColor="#2f7a3a" />
            </radialGradient>
          </defs>
          <circle cx="100" cy="100" r="96" fill="#1c3b30" />
          <circle cx="100" cy="100" r="88" fill="url(#home3dGrass)" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="44" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="2 4" />
          <rect x="96" y="86" width="8" height="28" rx="1" fill="#d6be8e" />
          {DOTS.map(([x, y, c], i) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="4.5"
              fill={c}
              stroke="#0A1F1A"
              strokeWidth="1"
              style={{ animation: `dotPulse 2.4s ease-in-out ${i * 0.2}s infinite ${plays}` }}
            />
          ))}
        </Box>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
          <ThreeDRotationRounded sx={{ color: BOARD.gold, fontSize: 20 }} />
          <Typography
            sx={{ fontSize: 12, fontWeight: 900, letterSpacing: 1, color: BOARD.goldLight, textTransform: "uppercase" }}
          >
            {t("New · Interactive 3D")}
          </Typography>
        </Stack>
        <Typography
          id="home-3d-title"
          component="h2"
          sx={{
            fontWeight: 900,
            color: BOARD.chalk,
            fontSize: { xs: "calc(21px * var(--app-font-scale, 1))", sm: "calc(25px * var(--app-font-scale, 1))" },
            lineHeight: 1.2,
            mb: 0.75,
          }}
        >
          {t("Cricket grounds & rules in 3D")}
        </Typography>
        <Typography
          sx={{
            color: "rgba(237,233,220,0.8)",
            fontWeight: 600,
            fontSize: "calc(14.5px * var(--app-font-scale, 1))",
            lineHeight: 1.5,
            mb: 1.5,
          }}
        >
          {t(
            "Fly around Narendra Modi Stadium, Eden Gardens, the MCG, Lord's and {{n}} more grounds. See every fielding position, then watch LBW, no-balls, wides and run outs acted out in 3D.",
            { n: GROUNDS.length - 4 },
          )}
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap flexWrap={{ sm: "wrap" }}>
          <Button
            data-ga-click="home_grounds_3d"
            onClick={() => navigate("/cricket-grounds")}
            startIcon={<StadiumRounded />}
            sx={{
              height: { xs: 40, sm: 46 },
              px: 2.5,
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 900,
              fontSize: "calc(15px * var(--app-font-scale, 1))",
              color: BOARD.green,
              background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
              "&:hover": { color: BOARD.green, background: "linear-gradient(180deg, #f6e2a6 0%, #e0bf6a 100%)" },
            }}
          >
            {t("Explore grounds in 3D")}
          </Button>
          <Button
            data-ga-click="home_rules_3d"
            onClick={() => navigate("/cricket-rules-3d")}
            startIcon={<GavelRounded />}
            sx={{
              height: { xs: 40, sm: 46 },
              px: 2.5,
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 800,
              fontSize: "calc(15px * var(--app-font-scale, 1))",
              color: "#ffffff",
              border: "1px solid rgba(237,233,220,0.4)",
              background: "rgba(237,233,220,0.06)",
              "&:hover": { color: "#ffffff", background: "rgba(237,233,220,0.14)" },
            }}
          >
            {t("Learn the rules in 3D")}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
};

export default HomeGrounds3DPromo;
