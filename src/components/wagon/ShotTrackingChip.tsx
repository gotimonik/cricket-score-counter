import React from "react";
import { ButtonBase } from "@mui/material";
import { TrackChangesRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";

/**
 * Wagon wheel on/off, as a small tab sitting on the keypad's top edge: always
 * visible while scoring and takes no space in the page.
 */
const ShotTrackingChip: React.FC<{ on: boolean; onToggle: () => void }> = ({ on, onToggle }) => {
  const { t } = useTranslation();
  return (
    <ButtonBase
      onClick={onToggle}
      data-ga-click={on ? "shot_tracking_off_chip" : "shot_tracking_on_chip"}
      aria-pressed={on}
      aria-label={on ? t("Wagon wheel on. Tap to turn off.") : t("Wagon wheel off. Tap to turn on.")}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        px: 1.1,
        height: 28,
        borderRadius: 99,
        fontWeight: 900,
        fontSize: "calc(12px * var(--app-font-scale, 1))",
        letterSpacing: 0.2,
        whiteSpace: "nowrap",
        color: on ? "#0F2E25" : "#fff",
        background: on ? "linear-gradient(180deg, #F1D68A 0%, #D9B45A 100%)" : "#0F2E25",
        border: on ? "1px solid #c79a2a" : "1px solid rgba(241,214,138,0.6)",
        boxShadow: "0 4px 10px rgba(0,0,0,0.25)",
      }}
    >
      <TrackChangesRounded sx={{ fontSize: 16 }} />
      {t("Wagon wheel")}
      <span
        style={{
          marginLeft: 2,
          padding: "1px 6px",
          borderRadius: 99,
          fontSize: "0.85em",
          background: on ? "#0F2E25" : "rgba(255,255,255,0.16)",
          color: on ? "#F1D68A" : "#fff",
        }}
      >
        {on ? t("ON") : t("OFF")}
      </span>
    </ButtonBase>
  );
};

export default ShotTrackingChip;
