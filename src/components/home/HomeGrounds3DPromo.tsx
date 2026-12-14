import React from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { GavelRounded, StadiumRounded, ThreeDRotationRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";

// Fielder dots for the little field illustration (x, y in a 200x160 box).
const DOTS: [number, number, string][] = [
  [100, 104, "#f1d68a"],
  [112, 110, "#ff7a59"],
  [62, 84, "#4fc3f7"],
  [140, 84, "#4fc3f7"],
  [82, 48, "#4fc3f7"],
  [118, 48, "#4fc3f7"],
  [150, 112, "#4fc3f7"],
  [34, 130, "#b388ff"],
  [168, 34, "#b388ff"],
  [52, 116, "#4fc3f7"],
];

/**
 * Home-page entry point to the 3D grounds explorer and Rules in 3D.
 * Deliberately a plain SVG (no three.js) so the Home page stays fast.
 */
const HomeGrounds3DPromo: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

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
        gridTemplateColumns: { xs: "1fr", sm: "200px 1fr" },
        gap: { xs: 1.5, sm: 2.5 },
        alignItems: "center",
        textAlign: "left",
        color: BOARD.chalk,
        background: `radial-gradient(120% 140% at 0% 0%, #23604c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`,
        border: `1px solid ${BOARD.gold}`,
        boxShadow: "0 18px 40px rgba(0,0,0,0.25)",
        animation: "homeRise 0.75s ease-out both",
        "@keyframes groundSpin": {
          "0%": { transform: "perspective(500px) rotateX(48deg) rotateZ(0deg)" },
          "100%": { transform: "perspective(500px) rotateX(48deg) rotateZ(360deg)" },
        },
        "@keyframes dotPulse": {
          "0%, 100%": { r: 4.5 },
          "50%": { r: 6 },
        },
      }}
    >
      <Box
        aria-hidden
        sx={{
          justifySelf: "center",
          width: { xs: 170, sm: 200 },
          height: { xs: 120, sm: 150 },
          display: "grid",
          placeItems: "center",
        }}
      >
        <Box
          component="svg"
          viewBox="0 0 200 160"
          sx={{
            width: "100%",
            height: "100%",
            animation: "groundSpin 26s linear infinite",
            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          }}
        >
          <defs>
            <radialGradient id="home3dGrass" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#5fb552" />
              <stop offset="100%" stopColor="#2f7a3a" />
            </radialGradient>
          </defs>
          <ellipse cx="100" cy="80" rx="96" ry="76" fill="#1c3b30" />
          <ellipse cx="100" cy="80" rx="88" ry="69" fill="url(#home3dGrass)" stroke="#ffffff" strokeWidth="1.5" />
          <ellipse cx="100" cy="80" rx="42" ry="40" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="2 4" />
          <rect x="96" y="66" width="8" height="28" rx="1" fill="#d6be8e" />
          {DOTS.map(([x, y, c], i) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="4.5"
              fill={c}
              stroke="#0A1F1A"
              strokeWidth="1"
              style={{ animation: `dotPulse 2.4s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </Box>
      </Box>

      <Box>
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
            "Fly around the MCG, Lord's, Eden Park, Galle and 18 more grounds. See every fielding position, then watch LBW, no-balls, wides and run outs acted out in 3D.",
          )}
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button
            data-ga-click="home_grounds_3d"
            onClick={() => navigate("/cricket-grounds")}
            startIcon={<StadiumRounded />}
            sx={{
              height: 46,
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
              height: 46,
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
