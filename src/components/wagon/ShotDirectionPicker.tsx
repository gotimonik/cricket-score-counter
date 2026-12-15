import React from "react";
import { Box, Button, Dialog, DialogContent, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import Ground, { isBoundaryRuns, placeShot, pointFromEvent, toSvg } from "./Ground";
import { shotColor } from "./shotColors";
import { SHOT_ZONE_LABELS, shotZoneOf } from "../../utils/matchStats";
import { BOARD } from "../../utils/brand";

export interface ShotDirectionPickerProps {
  open: boolean;
  batter?: string;
  runs: number;
  leftHanded: boolean;
  /** The hand was filled in from the batter's player profile. */
  handFromProfile?: boolean;
  onLeftHandedChange: (leftHanded: boolean) => void;
  onPick: (shot: { x: number; y: number; lh?: boolean }) => void;
  onSkip: () => void;
  /** Turns shot tracking off for the rest of the match. */
  onStopTracking?: () => void;
  /** Editing a ball from the history: its current direction, if any. */
  initialShot?: { x: number; y: number } | null;
  /** Editing: remove the saved direction. */
  onClear?: () => void;
  /** Editing: e.g. "Over 3, ball 2". */
  context?: string;
}

/**
 * Asked after a scoring shot when the match tracks shot directions: one tap
 * on the ground records where the ball went and closes the dialog.
 */
const ShotDirectionPicker: React.FC<ShotDirectionPickerProps> = ({
  open,
  batter,
  runs,
  leftHanded,
  handFromProfile = false,
  onLeftHandedChange,
  onPick,
  onSkip,
  onStopTracking,
  initialShot,
  onClear,
  context,
}) => {
  const { t } = useTranslation();
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [preview, setPreview] = React.useState<{ x: number; y: number } | null>(null);
  const doneRef = React.useRef(false);

  React.useEffect(() => {
    if (open) {
      setPreview(null);
      doneRef.current = false;
    }
  }, [open]);

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || doneRef.current) return;
    const tapped = pointFromEvent(event, svgRef.current);
    if (!tapped) return;
    // Fours and sixes go to the rope, wherever along the line the tap was.
    const point = placeShot(tapped, runs);
    doneRef.current = true;
    setPreview(point);
    // Show the line for a moment so the scorer sees where it landed.
    window.setTimeout(() => onPick(leftHanded ? { ...point, lh: true } : point), 180);
  };

  const shown = preview ?? (initialShot ? placeShot(initialShot, runs) : null);
  const zone = shown ? SHOT_ZONE_LABELS[shotZoneOf({ ...shown, lh: leftHanded })] : null;
  const end = shown ? toSvg(shown.x, shown.y) : null;

  return (
    <Dialog
      open={open}
      onClose={onSkip}
      maxWidth="xs"
      fullWidth
      // Above the next-bowler / winner dialogs that can open on the same ball.
      sx={{ zIndex: (theme) => theme.zIndex.modal + 2 }}
      PaperProps={{ sx: { borderRadius: 4, overflow: "hidden", m: 1.5, width: "calc(100% - 24px)" } }}
    >
      <Box sx={{ background: BOARD.green, color: BOARD.chalk, px: 2, py: 1.25 }}>
        <Typography sx={{ color: BOARD.chalk, fontWeight: 900, fontSize: "calc(16px * var(--app-font-scale, 1))", lineHeight: 1.2 }}>
          {t("Where did it go?")}
        </Typography>
        <Typography sx={{ color: BOARD.goldLight, fontWeight: 700, fontSize: "calc(13px * var(--app-font-scale, 1))" }}>
          {[context, batter ? t("{{runs}} runs · {{batter}}", { runs, batter }) : t("{{runs}} runs", { runs })]
            .filter(Boolean)
            .join(" · ")}
        </Typography>
      </Box>
      <DialogContent sx={{ p: 1.5 }}>
        <Box sx={{ display: "flex", justifyContent: "center", mb: 1 }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={leftHanded ? "lh" : "rh"}
            onChange={(_e, value) => value && onLeftHandedChange(value === "lh")}
            aria-label={t("Batting hand")}
          >
            <ToggleButton value="rh" data-ga-click="shot_picker_rhb" sx={{ fontWeight: 800, px: 2 }}>
              {t("Right-hand bat")}
            </ToggleButton>
            <ToggleButton value="lh" data-ga-click="shot_picker_lhb" sx={{ fontWeight: 800, px: 2 }}>
              {t("Left-hand bat")}
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
        {handFromProfile && (
          <Typography sx={{ textAlign: "center", mt: -0.5, mb: 0.75, fontSize: "calc(12px * var(--app-font-scale, 1))", fontWeight: 700, color: "#5b6976" }}>
            {t("From {{name}}'s profile", { name: batter ?? "" })}
          </Typography>
        )}
        <Box sx={{ maxWidth: 360, mx: "auto", cursor: "crosshair" }}>
          <Ground
            svgRef={svgRef}
            leftHanded={leftHanded}
            onPointerDown={handlePointerDown}
            ariaLabel={t("Tap where the ball went")}
          >
            {end && (
              <>
                <line x1={0} y1={0} x2={end.cx} y2={end.cy} stroke={shotColor(runs)} strokeWidth={2.2} strokeLinecap="round" />
                <circle cx={end.cx} cy={end.cy} r={3.2} fill={shotColor(runs)} stroke="#0b2a1c" strokeWidth={0.8} />
              </>
            )}
          </Ground>
        </Box>
        <Typography
          sx={{ textAlign: "center", mt: 0.75, minHeight: 20, fontWeight: 700, color: "#40505e", fontSize: "calc(13px * var(--app-font-scale, 1))" }}
        >
          {zone
            ? preview || !initialShot
              ? t(zone)
              : t("Saved: {{zone}}. Tap to change it.", { zone: t(zone) })
            : isBoundaryRuns(runs)
              ? t("Tap the direction: a boundary always goes to the rope")
              : t("Tap where the ball went")}
        </Typography>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1, gap: 1 }}>
          {onClear ? (
            <Button size="small" data-ga-click="shot_picker_clear" onClick={onClear} sx={{ fontWeight: 700, color: "#9b2c22", textTransform: "none" }}>
              {t("Remove direction")}
            </Button>
          ) : onStopTracking ? (
            <Button size="small" data-ga-click="shot_picker_stop" onClick={onStopTracking} sx={{ fontWeight: 700, color: "#5b6976", textTransform: "none" }}>
              {t("Stop tracking shots")}
            </Button>
          ) : (
            <span />
          )}
          <Button
            variant="contained"
            data-ga-click="shot_picker_skip"
            onClick={onSkip}
            sx={{ fontWeight: 800, background: BOARD.green, color: "#fff", "&:hover": { background: BOARD.greenDeep } }}
          >
            {context ? t("Cancel") : t("Skip")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
};

export default ShotDirectionPicker;
