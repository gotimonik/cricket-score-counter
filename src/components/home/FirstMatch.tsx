import React from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import { SportsCricketRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { isNewHere } from "../../utils/newHere";
import { goldButtonSx } from "../ui/Pavilion";

/** Phone apps: the first thing new people see, until they have started a match (utils/newHere). */
const FirstMatch: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [show] = React.useState(isNewHere);
  if (!show) return null;
  return (
    <Box
      component="section"
      aria-labelledby="first-match-title"
      sx={{ width: "100%", maxWidth: 1080, mx: "auto", mb: 2, px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 }, boxSizing: "border-box", borderRadius: 4, textAlign: "center", color: BOARD.chalk, background: `radial-gradient(120% 140% at 50% 0%, #1d4a3c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`, border: `2px solid ${BOARD.gold}` }}
    >
      <Typography id="first-match-title" component="h2" sx={{ color: "#fff !important", fontWeight: 900, fontSize: 24, lineHeight: 1.2 }}>
        {t("Score your first match")}
      </Typography>
      <Typography sx={{ mt: 0.75, mb: 2, color: "rgba(255,255,255,0.9)", fontWeight: 600, fontSize: 16, lineHeight: 1.45 }}>
        {t("Type two team names and start. No sign-in needed.")}
      </Typography>
      <Button fullWidth data-ga-click="first_match_start" onClick={() => navigate("/create-game")} startIcon={<SportsCricketRounded />} sx={{ ...goldButtonSx, maxWidth: 420, minHeight: 52, fontSize: 18 }}>
        {t("Start a match")}
      </Button>
      <Button fullWidth data-ga-click="first_match_code" onClick={() => navigate("/join-game")} sx={{ mt: 1, maxWidth: 420, minHeight: 44, borderRadius: 99, textTransform: "none", fontWeight: 800, fontSize: 15, color: "#fff", "&:hover": { color: "#fff", background: "rgba(255,255,255,0.1)" } }}>
        {t("I have a game code")}
      </Button>
    </Box>
  );
};

export default FirstMatch;
