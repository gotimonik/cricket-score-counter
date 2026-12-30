import React from "react";
import { Button } from "@mui/material";
import { SwapVertRounded } from "@mui/icons-material";
import { ghostButtonSx } from "../ui/Pavilion";

/** Between two team pickers: A vs B becomes B vs A. */
const SwitchTeamsButton: React.FC<{ onClick: () => void; disabled?: boolean }> = ({ onClick, disabled }) => (
  <Button startIcon={<SwapVertRounded />} disabled={disabled} onClick={onClick} sx={{ ...ghostButtonSx, alignSelf: "center", minHeight: 42, px: 2 }}>
    Switch teams
  </Button>
);

export default SwitchTeamsButton;
