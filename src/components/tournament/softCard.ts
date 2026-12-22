/** The calm look of the organizer's tournament page: plain background, white cards, soft shadow, no nested borders. */
export const INK = "#0F2E25";
export const SOFT = "#56665f";
export const SOFT_SECTION_BACKGROUND = "#f5f9f7";

export const softCardSx = {
  minWidth: 0,
  borderRadius: 4,
  background: "#fff",
  boxShadow: "0 1px 2px rgba(15,46,37,0.05), 0 6px 20px rgba(15,46,37,0.06)",
} as const;

/** A player's name as a quiet chip; long names wrap instead of being cut. */
export const softChipSx = {
  height: "auto",
  minHeight: 30,
  borderRadius: 99,
  border: "none",
  background: "#eff5f2",
  color: INK,
  fontSize: 14,
  fontWeight: 600,
  "& .MuiChip-label": { py: 0.5, whiteSpace: "normal", overflowWrap: "anywhere" },
  "& .MuiChip-icon.MuiSvgIcon-root": { color: "#6d8a7f !important" },
} as const;
