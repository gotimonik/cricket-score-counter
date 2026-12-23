import type React from "react";
import { Box } from "@mui/material";
import { WorkspacePremiumRounded } from "@mui/icons-material";

const PHONE = "@media (max-width: 599.95px)";

/** Small marker on sections that will be part of Premium (free until it launches). */
const PremiumBadge: React.FC<{ title?: string; compact?: boolean; /** Always with its text. */ note?: boolean }> = ({
  title = "Free while we launch. This will be part of Premium later.",
  compact = false,
  note = false,
}) => (
  <Box
    component="span"
    title={title}
    sx={{
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      gap: 0.3,
      px: 0.8,
      py: 0.15,
      borderRadius: 99,
      fontSize: "calc(10.5px * var(--app-font-scale, 1))",
      fontWeight: 900,
      letterSpacing: 0.3,
      color: "#6b4a00",
      background: "linear-gradient(135deg, #ffe7a3 0%, #ffd36b 100%)",
      border: "1px solid #f0c04f",
      verticalAlign: "middle",
    }}
  >
    <WorkspacePremiumRounded sx={{ fontSize: 13 }} />
    {/* Phones: just the medal; the note at the end of the page says what it means. */}
    <Box component="span" sx={note ? undefined : { [PHONE]: { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" } }}>{compact ? "PREMIUM" : "PREMIUM · FREE NOW"}</Box>
  </Box>
);

export default PremiumBadge;
