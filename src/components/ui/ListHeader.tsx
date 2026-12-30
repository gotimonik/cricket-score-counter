import React from "react";
import { Box, Button } from "@mui/material";
import { AddRounded } from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import { goldButtonSx } from "./Pavilion";

/**
 * What a list page starts with instead of a big banner, on every screen: one
 * line with how many there are, and "add". The list follows right away.
 */
const ListHeader: React.FC<{ summary: React.ReactNode; action: string; onAction: () => void; gaClick?: string }> = ({ summary, action, onAction, gaClick }) => (
  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, mb: 1.75 }}>
    <Box sx={{ minWidth: 0, color: BOARD.green, fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))", lineHeight: 1.3 }}>{summary}</Box>
    <Button data-ga-click={gaClick} variant="contained" startIcon={<AddRounded />} onClick={onAction} sx={{ ...goldButtonSx, flexShrink: 0, minHeight: { xs: 38, sm: 44 }, px: 2 }}>
      {action}
    </Button>
  </Box>
);

/** The list sits on the page itself, not in a card around the cards. */
export const flatSx = {
  p: 0,
  border: 0,
  borderRadius: 0,
  boxShadow: "none",
  background: "transparent",
} as const;

export default ListHeader;
