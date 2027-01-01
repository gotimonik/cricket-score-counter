import React from "react";
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, useMediaQuery } from "@mui/material";
import { useTranslation } from "react-i18next";
import { BOARD } from "../../utils/brand";
import { showTabStart } from "../../utils/tabScroll";

/*
 * The filters of a list page (Leaderboards, Looking for) in one slim bar that
 * stays in view while the list scrolls. Phones: under the header, edge to
 * edge. Wider screens: a rounded bar, and every choice in view.
 */

export const usePhone = () => useMediaQuery("(max-width:599.95px)", { noSsr: true });

const focusSx = { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: 1 } as const;

/** `watch`: anything chosen in the bar. When it changes, the list shows from its start. */
export const FilterBar: React.FC<{ watch: string; children: React.ReactNode }> = ({ watch, children }) => {
  const bar = React.useRef<HTMLDivElement | null>(null);
  const seen = React.useRef(watch);
  React.useEffect(() => {
    if (seen.current === watch) return;
    seen.current = watch;
    showTabStart(bar.current);
  }, [watch]);
  return (
    <Box
      ref={bar}
      sx={{
        position: "sticky",
        // Only on phones the header stays on screen.
        top: { xs: "calc(var(--app-header-height, 0px) + var(--app-root-offset, 0px))", sm: 0 },
        zIndex: 5,
        mx: { xs: -1.5, sm: 0 },
        mt: { xs: -2, sm: 0 },
        mb: { xs: 1.5, sm: 2 },
        p: { xs: "10px 12px", sm: 1.5 },
        borderRadius: { xs: 0, sm: "18px" },
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: { xs: 1, sm: 1.25 },
        background: "#14382f",
        borderBottom: "1px solid rgba(217,180,90,0.35)",
        boxShadow: "0 6px 14px rgba(0,0,0,0.25)",
      }}
    >
      {children}
    </Box>
  );
};

/** Small two-way switch ("Players | Teams"). */
export function BarSwitch<T extends string>({ label, options, value, onPick, ga }: { label: string; options: ReadonlyArray<{ value: T; text: string }>; value: T; onPick: (value: T) => void; ga: string }) {
  return (
    <Box role="tablist" aria-label={label} sx={{ flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, borderRadius: 99, p: "3px", background: "rgba(0,0,0,0.35)" }}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <ButtonBase
            key={option.value}
            role="tab"
            aria-selected={on}
            data-ga-click={`${ga}_${option.value}`}
            onClick={() => onPick(option.value)}
            sx={{ minHeight: 40, px: 0.75, borderRadius: 99, fontFamily: "inherit", fontWeight: 800, lineHeight: 1.1, fontSize: "calc(14px * var(--app-font-scale, 1))", color: on ? BOARD.green : "#fff", background: on ? "#fff" : "transparent", "&.Mui-focusVisible": focusSx }}
          >
            {option.text}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** Choices as chips. Phones: one row that slides sideways, the chosen one always in view. */
export function BarChips<T extends string>({ label, options, value, onPick, ga }: { label: string; options: ReadonlyArray<{ value: T; text: string; icon: React.ReactNode }>; value: T; onPick: (value: T) => void; ga: string }) {
  const { t } = useTranslation();
  const row = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const box = row.current;
    const chip = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !chip) return;
    box.scrollTo?.({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [value]);
  return (
    <Box
      ref={row}
      role="group"
      aria-label={label}
      data-no-swipe
      sx={{ position: "relative", flex: 1, minWidth: 0, display: "flex", flexWrap: { sm: "wrap" }, gap: 0.75, overflowX: { xs: "auto", sm: "visible" }, mr: { xs: -1.5, sm: 0 }, pr: { xs: 1.5, sm: 0 }, py: "3px", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
    >
      {options.map(({ value: v, text, icon }) => {
        const on = v === value;
        return (
          <ButtonBase
            key={v || "all"}
            aria-pressed={on}
            data-ga-click={`${ga}_${v || "all"}`}
            onClick={() => onPick(v)}
            sx={{
              flex: "none",
              gap: 0.6,
              minHeight: 42,
              pl: 1.25,
              pr: 1.6,
              borderRadius: 99,
              fontFamily: "inherit",
              fontWeight: 800,
              whiteSpace: "nowrap",
              fontSize: "calc(14px * var(--app-font-scale, 1))",
              color: on ? "#2a1f05" : "#fff",
              background: on ? `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)` : "rgba(255,255,255,0.1)",
              "& svg": { fontSize: 19, color: on ? "#2a1f05" : BOARD.goldLight },
              "&:hover": { background: on ? undefined : "rgba(255,255,255,0.18)" },
              "&.Mui-focusVisible": focusSx,
            }}
          >
            {icon}
            {t(text)}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** Round or labelled button in the bar (filter, search, post). */
export const barButtonSx = {
  flexShrink: 0,
  minWidth: 44,
  minHeight: { xs: 40, sm: 46 },
  px: 1.5,
  borderRadius: 99,
  textTransform: "none",
  fontWeight: 800,
  lineHeight: 1.15,
  fontSize: "calc(14px * var(--app-font-scale, 1))",
  color: "#fff",
  background: "rgba(255,255,255,0.1)",
  "&:hover": { background: "rgba(255,255,255,0.18)" },
  "&.Mui-focusVisible": focusSx,
} as const;

/** Less used filters, from the bottom of the screen. They work at once; the button only closes. */
export const FilterSheet: React.FC<{ open: boolean; onClose: () => void; onReset?: () => void; children: React.ReactNode }> = ({ open, onClose, onReset, children }) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t("Filter")}</DialogTitle>
      <DialogContent sx={{ px: 2, pb: 2.5 }}>{children}</DialogContent>
      <DialogActions>
        {onReset && (
          <Button onClick={onReset} sx={{ minHeight: { xs: 42, sm: 48 }, fontWeight: 800, textTransform: "none", color: BOARD.green }}>{t("Clear")}</Button>
        )}
        <Button variant="contained" onClick={onClose} sx={{ flex: 1, minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}>{t("Show the list")}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** One of a few choices on the light filter sheet. */
export const SheetPill: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
  <ButtonBase
    aria-pressed={on}
    onClick={onClick}
    sx={{ px: 2, minHeight: 44, borderRadius: 99, fontFamily: "inherit", fontWeight: 800, fontSize: "calc(14.5px * var(--app-font-scale, 1))", color: on ? "#fff" : BOARD.green, background: on ? BOARD.green : "#fff", border: `1.5px solid ${on ? BOARD.green : "rgba(15,46,37,0.2)"}`, "&.Mui-focusVisible": focusSx }}
  >
    {children}
  </ButtonBase>
);
