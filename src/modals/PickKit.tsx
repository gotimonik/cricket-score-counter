import React, { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, TextField } from "@mui/material";
import { Add, CheckCircleRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";
import { PLAYER_NAME_MAX } from "../utils/playerNames";

/** The pieces every "pick a player" screen of the scorer is made of. */
export const PICK = {
  ink: "#1d2b26",
  muted: "#55625c",
  line: "rgba(15,46,37,0.2)",
} as const;

const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;

export const PickTitle: React.FC<{ children: React.ReactNode; hint?: React.ReactNode }> = ({ children, hint }) => (
  <Box sx={{ mb: 1 }}>
    <Box sx={{ color: PICK.ink, fontWeight: 900, fontSize: size(16), lineHeight: 1.25 }}>{children}</Box>
    {hint ? <Box sx={{ mt: 0.25, color: PICK.muted, fontWeight: 600, fontSize: size(12.5), lineHeight: 1.35 }}>{hint}</Box> : null}
  </Box>
);

/** Two across, also on a phone, so a full team fits without scrolling. */
export const PickGrid: React.FC<{ children: React.ReactNode; label?: string }> = ({ children, label }) => (
  <Box role="group" aria-label={label} sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
    {children}
  </Box>
);

export const PickButton: React.FC<{
  label: string;
  meta?: string;
  selected?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  gaClick?: string;
  onClick: () => void;
}> = ({ label, meta, selected = false, icon, disabled, gaClick, onClick }) => (
  <ButtonBase
    data-ga-click={gaClick}
    aria-pressed={selected}
    disabled={disabled}
    onClick={onClick}
    sx={{
      fontFamily: "inherit",
      justifyContent: "flex-start",
      gap: 1,
      minHeight: 50,
      px: 1.25,
      py: 0.75,
      borderRadius: 2.5,
      textAlign: "left",
      color: selected ? "#fff" : PICK.ink,
      background: selected ? `linear-gradient(180deg, #1f5443 0%, ${BOARD.green} 100%)` : "#fff",
      border: `1.5px solid ${selected ? BOARD.gold : PICK.line}`,
      "& svg": { fontSize: 20, flexShrink: 0, color: selected ? BOARD.goldLight : BOARD.green },
      "&.Mui-focusVisible": { outline: `3px solid ${BOARD.gold}`, outlineOffset: 1 },
      "&:active": { transform: "scale(0.98)" },
      "&.Mui-disabled": { color: PICK.muted, background: "#eceae2" },
    }}
  >
    {selected ? <CheckCircleRounded /> : icon}
    <Box component="span" sx={{ minWidth: 0 }}>
      <Box component="span" sx={{ display: "block", fontWeight: 800, fontSize: size(14.5), lineHeight: 1.2, overflowWrap: "anywhere" }}>
        {label}
      </Box>
      {meta ? (
        <Box component="span" sx={{ display: "block", mt: 0.25, fontWeight: 600, fontSize: size(11.5), lineHeight: 1.25, color: selected ? "rgba(255,255,255,0.86)" : PICK.muted }}>
          {meta}
        </Box>
      ) : null}
    </Box>
  </ButtonBase>
);

/** "New player": someone who turned up late, without leaving the screen. */
export const AddPlayerRow: React.FC<{ taken: string[]; onAdd: (name: string) => void }> = ({ taken, onAdd }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  const add = () => {
    const clean = name.replace(/\s+/g, " ").trim();
    if (!clean) return setError(t("Player name is required."));
    if (taken.some((p) => p.toLowerCase() === clean.toLowerCase())) return setError(t("This player is already in a team."));
    onAdd(clean);
    setName("");
    setError("");
    setOpen(false);
  };
  if (!open) {
    return (
      <Button
        data-ga-click="pick_new_player"
        onClick={() => setOpen(true)}
        startIcon={<Add />}
        sx={{ mt: 1, minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}
      >
        {t("Someone not on the list")}
      </Button>
    );
  }
  return (
    <Box sx={{ mt: 1.25 }}>
      <Box sx={{ display: "flex", gap: 1 }}>
        <TextField
          fullWidth
          size="small"
          inputRef={input}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={t("Player name")}
          inputProps={{ "aria-label": t("New player's name"), maxLength: PLAYER_NAME_MAX }}
        />
        <Button variant="contained" onClick={add} sx={{ flexShrink: 0, fontWeight: 800, borderRadius: 2.5 }}>
          {t("Add")}
        </Button>
      </Box>
      {error ? (
        <Box role="alert" sx={{ mt: 0.75, color: "#9b2c22", fontWeight: 700, fontSize: size(13) }}>
          {error}
        </Box>
      ) : null}
    </Box>
  );
};

/** Paper size shared by the pick screens. */
export const pickDialogSx = {
  "& .MuiDialog-paper": {
    width: { xs: "calc(100vw - 16px)", sm: 520 },
    maxWidth: "calc(100vw - 16px)",
    maxHeight: "calc(100% - 16px)", // inside the safe-area padding of .MuiDialog-container
    m: "8px",
  },
} as const;
