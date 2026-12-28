import React from "react";
import { Box } from "@mui/material";
import { getStoredAppPreferences } from "../../utils/appPreferences";
import { FlipObject, KindPicture, OBJECT_SIZE, TOSS_KINDS } from "../../modals/toss/tossKinds";
import type { PreMatchToss } from "../../types/cricket";

/** What is tossed, for people watching: still, spinning, or on the side it landed on. */
const TossObject: React.FC<{ toss: PreMatchToss; size: number; labels?: [string, string] }> = ({ toss, size, labels }) => {
  const kind = TOSS_KINDS.find((item) => item.id === toss.kind) ?? TOSS_KINDS[0];
  const flying = toss.phase === "flying";
  const axis = kind.id === "bat" ? "Y" : "X";
  const still = getStoredAppPreferences().reducedMotion;
  return (
    <Box aria-hidden sx={{ height: size + 20, display: "grid", placeItems: "center", perspective: "900px" }}>
      {kind.sides ? (
        <Box sx={{ width: size, height: size, transformStyle: "preserve-3d" }}>
          <Box sx={{ width: OBJECT_SIZE, height: OBJECT_SIZE, transform: `scale(${size / OBJECT_SIZE})`, transformOrigin: "0 0", transformStyle: "preserve-3d" }}>
            <Box
              sx={{
                position: "relative",
                width: OBJECT_SIZE,
                height: OBJECT_SIZE,
                transformStyle: "preserve-3d",
                transform: toss.phase === "landed" && toss.result === 1 ? `rotate${axis}(180deg)` : "none",
                animation: flying && !still ? `liveTossSpin${axis} 0.5s linear infinite` : "none",
                "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                "@keyframes liveTossSpinX": { from: { transform: "rotateX(0deg)" }, to: { transform: "rotateX(360deg)" } },
                "@keyframes liveTossSpinY": { from: { transform: "rotateY(0deg)" }, to: { transform: "rotateY(360deg)" } },
              }}
            >
              <FlipObject kind={kind} labels={labels ?? kind.sides} />
            </Box>
          </Box>
        </Box>
      ) : (
        <KindPicture id="steps" />
      )}
    </Box>
  );
};

export default TossObject;
