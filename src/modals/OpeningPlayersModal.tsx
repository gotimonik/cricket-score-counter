import React, { useEffect, useState } from "react";
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { SwapHorizRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../utils/brand";
import { AddPlayerRow, PICK, PickButton, PickGrid, PickTitle, pickDialogSx } from "./PickKit";

type Slot = "striker" | "nonStriker" | "bowler";
type Selection = Record<Slot, string>;
const SLOTS: Slot[] = ["striker", "nonStriker", "bowler"];

interface OpeningPlayersModalProps {
  open: boolean;
  battingTeam: string;
  bowlingTeam: string;
  battingPlayers: string[];
  bowlingPlayers: string[];
  striker: string;
  nonStriker: string;
  bowler: string;
  onChange: (value: Selection) => void;
  onConfirm: () => void;
  onAddPlayer?: (team: string, name: string) => void;
  /** Back to the match setup, while nothing has been bowled. */
  onBack?: () => void;
}

/**
 * Three taps: who faces, who is at the other end, who bowls. Nobody is filled
 * in beforehand, so the wrong opener can't slip through.
 */
const OpeningPlayersModal: React.FC<OpeningPlayersModalProps> = ({
  open,
  battingTeam,
  bowlingTeam,
  battingPlayers,
  bowlingPlayers,
  striker,
  nonStriker,
  bowler,
  onChange,
  onConfirm,
  onAddPlayer,
  onBack,
}) => {
  const { t } = useTranslation();
  const value: Selection = { striker, nonStriker, bowler };
  // A place the scorer tapped to change; otherwise the first empty one.
  const [editing, setEditing] = useState<Slot | null>(null);
  useEffect(() => {
    if (open) setEditing(null);
  }, [open]);

  const active = editing ?? SLOTS.find((slot) => !value[slot]) ?? null;
  const ready =
    battingPlayers.includes(striker) &&
    battingPlayers.includes(nonStriker) &&
    striker !== nonStriker &&
    bowlingPlayers.includes(bowler);
  const slotLabel: Record<Slot, string> = { striker: t("Facing"), nonStriker: t("Other end"), bowler: t("Bowling") };
  const question: Record<Slot, string> = {
    striker: t("Who faces the first ball?"),
    nonStriker: t("Who is at the other end?"),
    bowler: t("Who bowls the first over?"),
  };

  const pick = (slot: Slot, name: string) => {
    const next = { ...value, [slot]: name };
    // Picked for one end while standing at the other: they change places.
    if (slot === "striker" && name === nonStriker) next.nonStriker = striker;
    if (slot === "nonStriker" && name === striker) next.striker = nonStriker;
    onChange(next);
    setEditing(null);
  };

  const team = active === "bowler" ? bowlingTeam : battingTeam;
  const names = active === "bowler" ? bowlingPlayers : battingPlayers;

  return (
    <Dialog open={open} disableScrollLock disableEscapeKeyDown sx={pickDialogSx}>
      <DialogTitle>
        {t("Who starts?")}
        <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
          {t("{{batting}} batting, {{bowling}} bowling", { batting: battingTeam, bowling: bowlingTeam })}
        </Box>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 1.75, sm: 2.5 }, pb: 2 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1 }}>
          {SLOTS.map((slot) => {
            const on = active === slot;
            return (
              <ButtonBase
                key={slot}
                onClick={() => setEditing(slot)}
                aria-label={`${slotLabel[slot]}: ${value[slot] || t("not picked yet")}`}
                aria-current={on ? "step" : undefined}
                sx={{
                  fontFamily: "inherit",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  justifyContent: "flex-start",
                  textAlign: "left",
                  minHeight: 62,
                  px: 1.1,
                  py: 0.9,
                  borderRadius: 2.5,
                  background: value[slot] ? "#fff" : "transparent",
                  border: `2px ${value[slot] || on ? "solid" : "dashed"} ${on ? BOARD.gold : PICK.line}`,
                }}
              >
                <Box component="span" sx={{ color: PICK.muted, fontWeight: 700, fontSize: "calc(11.5px * var(--app-font-scale, 1))" }}>
                  {slotLabel[slot]}
                </Box>
                <Box component="span" sx={{ mt: 0.25, color: PICK.ink, fontWeight: 900, fontSize: "calc(14px * var(--app-font-scale, 1))", lineHeight: 1.2, overflowWrap: "anywhere" }}>
                  {value[slot] || (on ? t("Pick below") : "–")}
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
        {striker && nonStriker ? (
          <Button
            data-ga-click="opening_swap_ends"
            startIcon={<SwapHorizRounded />}
            onClick={() => onChange({ striker: nonStriker, nonStriker: striker, bowler })}
            sx={{ mt: 0.5, minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}
          >
            {t("Swap the two batters")}
          </Button>
        ) : null}
        {active ? (
          <Box sx={{ mt: 2 }}>
            <PickTitle hint={team}>{question[active]}</PickTitle>
            <PickGrid label={question[active]}>
              {names.map((name) => (
                <PickButton
                  key={name}
                  label={name}
                  meta={
                    active === "striker" && name === nonStriker
                      ? slotLabel.nonStriker
                      : active === "nonStriker" && name === striker
                        ? slotLabel.striker
                        : undefined
                  }
                  selected={value[active] === name}
                  onClick={() => pick(active, name)}
                />
              ))}
            </PickGrid>
            {onAddPlayer ? (
              <AddPlayerRow
                key={active}
                taken={[...battingPlayers, ...bowlingPlayers]}
                onAdd={(name) => {
                  onAddPlayer(team, name);
                  pick(active, name);
                }}
              />
            ) : null}
          </Box>
        ) : (
          <Box sx={{ mt: 1.5, color: PICK.ink, fontWeight: 700 }}>{t("All set. Tap a name above to change it.")}</Box>
        )}
      </DialogContent>
      <DialogActions>
        {onBack ? (
          <Button data-ga-click="opening_back_to_setup" onClick={onBack} sx={{ mr: "auto", minHeight: { xs: 40, sm: 46 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}>
            {t("Back")}
          </Button>
        ) : null}
        <Button
          data-ga-click="confirm_opening_players"
          variant="contained"
          disabled={!ready}
          onClick={onConfirm}
          sx={{ minHeight: { xs: 40, sm: 46 }, px: 3, borderRadius: 2.5, fontWeight: 900, flex: onBack ? "0 1 auto" : 1 }}
        >
          {t("Start Scoring")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default OpeningPlayersModal;
