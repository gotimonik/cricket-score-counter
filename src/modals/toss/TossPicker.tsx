import React from "react";
import { Box, ButtonBase, IconButton } from "@mui/material";
import { CloseSharp } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { KindPicture, TOSS_KINDS, type TossKindId } from "./tossKinds";

interface TossPickerProps {
  value: TossKindId;
  onPick: (id: TossKindId) => void;
  onClose: () => void;
}

/** Settings of the toss page: what to do the toss with. */
const TossPicker: React.FC<TossPickerProps> = ({ value, onPick, onClose }) => {
  const { t } = useTranslation();
  return (
    <Box
      onClick={onClose}
      sx={{
        position: "absolute",
        inset: 0,
        zIndex: 6,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(3,12,9,0.6)",
      }}
    >
      <Box
        role="group"
        aria-labelledby="toss-with"
        onClick={(event) => event.stopPropagation()}
        sx={{
          width: "100%",
          maxWidth: 480,
          maxHeight: "100%",
          overflowY: "auto",
          boxSizing: "border-box",
          p: 2,
          pb: 2.5,
          borderRadius: "20px 20px 0 0",
          background: "#17392f",
          boxShadow: "0 -12px 40px rgba(0,0,0,0.45)",
          animation: "tossSheet 0.28s cubic-bezier(0.2, 0.9, 0.3, 1)",
          "@keyframes tossSheet": { from: { transform: "translateY(100%)" }, to: { transform: "none" } },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
          <Box id="toss-with" sx={{ flex: 1, fontWeight: 900, fontSize: "calc(18px * var(--app-font-scale, 1))" }}>
            {t("Do the toss with")}
          </Box>
          <IconButton aria-label={t("Close settings")} onClick={onClose} sx={{ width: 44, height: 44, color: "#fff" }}>
            <CloseSharp />
          </IconButton>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1 }}>
          {TOSS_KINDS.map((kind) => {
            const selected = kind.id === value;
            return (
              <ButtonBase
                key={kind.id}
                autoFocus={selected}
                aria-pressed={selected}
                data-ga-click={`toss_with_${kind.id}`}
                onClick={() => onPick(kind.id)}
                sx={{
                  minHeight: 112,
                  px: 0.75,
                  py: 1.25,
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 0.75,
                  borderRadius: 3,
                  fontFamily: "inherit",
                  fontWeight: 800,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  lineHeight: 1.2,
                  color: "#fff",
                  background: selected ? "rgba(241,214,138,0.18)" : "rgba(255,255,255,0.07)",
                  border: `2px solid ${selected ? BOARD.goldLight : "transparent"}`,
                  "&:hover": { background: "rgba(255,255,255,0.14)" },
                  "&:focus-visible": { outline: "2px solid #fff", outlineOffset: 2 },
                }}
              >
                <Box sx={{ height: 60, display: "grid", placeItems: "center" }}>
                  <KindPicture id={kind.id} />
                </Box>
                {t(kind.label)}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
};

export default TossPicker;
