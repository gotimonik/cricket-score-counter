import React, { useEffect, useMemo, useRef } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { UndoRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";
import { AddPlayerRow, PICK, PickButton, PickGrid, PickTitle, pickDialogSx } from "./PickKit";

/** The screen opens under the finger that scored the last ball: a second tap landing this soon isn't a choice. */
const GHOST_TAP_MS = 350;

export interface BowlerFigures {
  balls: number;
  runsConceded: number;
  wickets: number;
}

interface NextBowlerModalProps {
  open: boolean;
  bowlers: string[];
  currentBowler: string;
  figures?: Record<string, BowlerFigures | undefined>;
  ballsPerOver?: number;
  /** Bowled the over before the last one, so most likely to go on. */
  likely?: string;
  onConfirm: (bowler: string) => void;
  onAddPlayer?: (name: string) => void;
  taken?: string[];
  /** The last ball was a mistake: take it back instead of picking a bowler. */
  onUndo?: () => void;
}

/** One tap on a name starts the next over. */
const NextBowlerModal: React.FC<NextBowlerModalProps> = ({
  open,
  bowlers,
  currentBowler,
  figures = {},
  ballsPerOver = 6,
  likely = "",
  onConfirm,
  onAddPlayer,
  taken,
  onUndo,
}) => {
  const { t } = useTranslation();
  const openedAt = useRef(0);
  useEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open]);

  // The likely one first, then who has bowled already, then the rest of the team.
  const ordered = useMemo(() => {
    const rank = (name: string) => (name === likely ? 0 : figures[name]?.balls ? 1 : 2);
    return bowlers.filter((name) => name !== currentBowler).sort((a, b) => rank(a) - rank(b));
  }, [bowlers, currentBowler, figures, likely]);

  const deliberate = (act: () => void) => () => {
    if (Date.now() - openedAt.current >= GHOST_TAP_MS) act();
  };
  const meta = (name: string) => {
    const f = figures[name];
    if (!f?.balls) return undefined;
    const balls = f.balls % ballsPerOver;
    return t("{{overs}} ov · {{runs}} runs · {{wickets}} wkt", {
      overs: `${Math.floor(f.balls / ballsPerOver)}${balls ? `.${balls}` : ""}`,
      runs: f.runsConceded,
      wickets: f.wickets,
    });
  };

  return (
    <Dialog open={open} disableScrollLock sx={pickDialogSx}>
      <DialogTitle>
        {t("Who bowls next?")}
        <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
          {currentBowler
            ? t("Over complete. {{name}} can't bowl two in a row.", { name: currentBowler })
            : t("Over complete.")}
        </Box>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 1.75, sm: 2.5 }, pb: 2 }}>
        <PickTitle>{t("Tap a name to start the over")}</PickTitle>
        {ordered.length ? (
          <PickGrid label={t("Who bowls next?")}>
            {ordered.map((name) => (
              <PickButton key={name} label={name} meta={meta(name)} gaClick="confirm_next_bowler" onClick={deliberate(() => onConfirm(name))} />
            ))}
          </PickGrid>
        ) : (
          <Box sx={{ color: PICK.muted, fontWeight: 700 }}>{t("Nobody else can bowl. Add a player to go on.")}</Box>
        )}
        {onAddPlayer ? (
          <AddPlayerRow
            taken={taken ?? bowlers}
            onAdd={(name) => {
              onAddPlayer(name);
            }}
          />
        ) : null}
      </DialogContent>
      {onUndo ? (
        <DialogActions sx={{ justifyContent: "flex-start" }}>
          <Button
            data-ga-click="next_bowler_undo"
            startIcon={<UndoRounded />}
            onClick={deliberate(onUndo)}
            sx={{ minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}
          >
            {t("Undo last ball")}
          </Button>
        </DialogActions>
      ) : null}
    </Dialog>
  );
};

export default NextBowlerModal;
