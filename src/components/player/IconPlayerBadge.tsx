import React from "react";
import { Box } from "@mui/material";

/** "Icon": the star player of a team. Sized by the text it stands in, so it fits a list and a big screen. */
const IconPlayerBadge: React.FC = () => (
  <Box
    component="span"
    title="Icon player"
    sx={{ display: "inline-flex", alignItems: "center", gap: "0.25em", ml: "0.5em", px: "0.6em", py: "0.2em", borderRadius: 99, fontFamily: "inherit", fontSize: "max(0.74em, 11px)", lineHeight: 1.2, fontWeight: 800, letterSpacing: 0, textTransform: "none", whiteSpace: "nowrap", verticalAlign: "middle", color: "#4a3500", background: "linear-gradient(180deg, #F8E4A6 0%, #E3BE62 100%)" }}
  >
    <Box component="svg" aria-hidden viewBox="0 0 24 24" sx={{ width: "1em", height: "1em", fill: "currentColor", flex: "none" }}>
      <path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4l7.2-.8z" />
    </Box>
    Icon
  </Box>
);

export default IconPlayerBadge;
