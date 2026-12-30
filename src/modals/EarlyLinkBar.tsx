import React from "react";
import { Box, Button } from "@mui/material";
import { SensorsRounded, ShareRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";

/** In "New match": share the link before the match, and see that it is on. */
const EarlyLinkBar: React.FC<{ shared: boolean; onShare: () => void; onStop: () => void }> = ({ shared, onShare, onStop }) => {
  const { t } = useTranslation();
  const buttonSx = {
    minHeight: { xs: 38, sm: 44 },
    px: 1.75,
    borderRadius: 2.5,
    textTransform: "none",
    fontWeight: 800,
    fontSize: "calc(14px * var(--app-font-scale, 1))",
  } as const;
  return (
    <Box
      sx={{
        mt: 2.25,
        p: 1.5,
        borderRadius: 3,
        background: shared ? "#e9f3ec" : "#fff",
        border: `1px solid ${shared ? "rgba(31,122,77,0.35)" : "rgba(15,46,37,0.12)"}`,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))", color: "#1d2b26" }}>
        {shared && <SensorsRounded sx={{ fontSize: 20, color: "#1f7a4d" }} />}
        {shared ? t("Your link is on") : t("Let people watch from the toss")}
      </Box>
      <Box sx={{ mt: 0.25, fontWeight: 600, fontSize: "calc(13px * var(--app-font-scale, 1))", lineHeight: 1.4, color: "#5f6b66" }}>
        {shared
          ? t("People with the link see these teams now, and the toss as it happens. Keep this page open.")
          : t("Share the link now. Everyone sees the teams, the toss as it happens, then the live score.")}
      </Box>
      <Box sx={{ mt: 1.25, display: "flex", flexWrap: "wrap", gap: 1 }}>
        <Button
          data-ga-click="early_link_share"
          onClick={onShare}
          startIcon={<ShareRounded />}
          variant="contained"
          disableElevation
          sx={{ ...buttonSx, color: "#fff", background: BOARD.green, "&:hover": { background: BOARD.greenDeep } }}
        >
          {shared ? t("Share again") : t("Share link")}
        </Button>
        {shared && (
          <Button data-ga-click="early_link_stop" onClick={onStop} sx={{ ...buttonSx, color: "#9b2c22" }}>
            {t("Turn link off")}
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default EarlyLinkBar;
