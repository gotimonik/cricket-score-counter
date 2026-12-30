import React from "react";
import { Box, Dialog } from "@mui/material";
import { SPONSOR_CUES, type Sponsor } from "../../utils/sponsors";
import { LOOK_KEYFRAMES } from "../streamOverlay/look";
import SponsorBreak from "../streamOverlay/SponsorBreak";

/** How a sponsor plays on the big screen, with its sound. Closes by itself. */
const SponsorTryDialog: React.FC<{ sponsor: Sponsor; onClose: () => void }> = ({ sponsor, onClose }) => {
  const width = Math.min(window.innerWidth - 32, 860);
  return (
    <Dialog open onClose={onClose} maxWidth={false} aria-label={`${sponsor.name} on the big screen`} PaperProps={{ sx: { m: 2, borderRadius: 3, overflow: "hidden", background: "#07170f" } }}>
      <style>{LOOK_KEYFRAMES}</style>
      <Box onClick={onClose} sx={{ cursor: "pointer" }}>
        <SponsorBreak sponsor={sponsor} cue={SPONSOR_CUES.find((c) => sponsor.roles?.includes(c))} width={width} height={Math.round(width * 0.54)} moving sound onDone={onClose} />
      </Box>
    </Dialog>
  );
};

export default SponsorTryDialog;
