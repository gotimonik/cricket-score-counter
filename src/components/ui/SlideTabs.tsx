import React from "react";
import { Box, Tabs, useMediaQuery, type SxProps, type TabsProps, type Theme } from "@mui/material";
import { ChevronLeftRounded, ChevronRightRounded } from "@mui/icons-material";
import { showTabStart } from "../../utils/tabScroll";
import { BOARD, goldGlow, LIVE_BOARD } from "../../utils/brand";

/*
 * SlideTabs: the app's one tab slider. A soft track with the selected tab in
 * a pill that slides between tabs, stitched along the bottom like a cricket
 * ball's seam.
 *
 * Fixes what plain scrollable MUI <Tabs> did: arrow buttons no longer
 * reserve empty space (or vanish and leave a gap); labels at the edge fade
 * out instead of being cut off; round arrows float over the fade only when
 * there is more to see that way; the selected tab is kept centred.
 *
 *   <SlideTabs value={tab} onChange={(_, v) => setTab(v)}>
 *     <Tab value="a" label="A" />
 *   </SlideTabs>
 *
 * tone: "pavilion" (green and gold, default), "accent" (the scorer's accent
 * colours), "board" (on a dark board-green background).
 * size: "md" (default) or "sm". fill: tabs stretch to fill the row when they
 * fit (they still scroll when they don't).
 */

export type SlideTabsTone = "pavilion" | "accent" | "board";

export interface SlideTabsProps extends Omit<TabsProps, "variant" | "scrollButtons" | "allowScrollButtonsMobile"> {
  tone?: SlideTabsTone;
  size?: "sm" | "md";
  fill?: boolean;
  /** Phones: every tab in view, its icon above its name, like an app's own tabs. Give each Tab an icon; wider screens hide it. */
  app?: boolean;
  /** Phones: a quiet row of choices without its own box, for a second row under the main tabs. */
  plain?: boolean;
  /** Phones: stays under the top bar while the page scrolls. */
  sticky?: boolean;
  /** Layout styles for the outer box (margins, width). */
  sx?: SxProps<Theme>;
  /** Extra styles for the inner MUI Tabs, if a screen really needs them. */
  tabsSx?: SxProps<Theme>;
}

const TONES: Record<
  SlideTabsTone,
  { track: string; border: string; text: string; icon: string; selected: string; pill: string; pillShadow: string; seam: string; arrowBg: string; arrowColor: string; hover: string }
> = {
  pavilion: {
    track: "rgba(15,46,37,0.05)",
    border: "rgba(15,46,37,0.09)",
    text: "#5f6b66",
    icon: "#8d9b95",
    selected: "#FFFFFF",
    pill: `linear-gradient(160deg, #1d4a3c 0%, ${BOARD.green} 62%, ${BOARD.greenDeep} 100%)`,
    pillShadow: "0 1px 0 rgba(241,214,138,0.35) inset, 0 4px 12px rgba(10,31,26,0.22)",
    seam: "rgba(241,214,138,0.9)",
    arrowBg: "#FFFFFF",
    arrowColor: BOARD.green,
    hover: BOARD.green,
  },
  accent: {
    track: "color-mix(in srgb, var(--app-accent-start, #43cea2) 8%, transparent 92%)",
    border: "color-mix(in srgb, var(--app-accent-end, #185a9d) 14%, transparent 86%)",
    text: "var(--app-accent-text, #185a9d)",
    icon: "var(--app-accent-text, #185a9d)",
    selected: "#FFFFFF",
    pill: "linear-gradient(110deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
    pillShadow: "0 4px 12px color-mix(in srgb, var(--app-accent-end, #185a9d) 32%, transparent 68%)",
    seam: "rgba(255,255,255,0.85)",
    arrowBg: "#FFFFFF",
    arrowColor: "var(--app-accent-text, #185a9d)",
    hover: "var(--app-accent-end, #185a9d)",
  },
  board: {
    track: "rgba(255,255,255,0.08)",
    border: goldGlow(28),
    text: "rgba(255,255,255,0.74)",
    icon: goldGlow(80),
    selected: LIVE_BOARD.onGold,
    pill: `linear-gradient(160deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`,
    pillShadow: "0 1px 0 rgba(255,255,255,0.5) inset, 0 4px 12px rgba(0,0,0,0.3)",
    seam: "rgba(15,46,37,0.55)",
    arrowBg: LIVE_BOARD.green,
    arrowColor: LIVE_BOARD.goldLight,
    hover: "#FFFFFF",
  },
};

/** Fade width inside an arrow, at an edge with more tabs. */
const FADE = 40;
const PAD = 4;
const PHONE = "@media (max-width: 599.95px)";

/**
 * Sizes per screen. Phones (under 600px) always get the compact row, even
 * for size "md", so tabs and arrows never look oversized on a small screen.
 */
const METRICS = {
  md: { height: 40, px: 16, font: 14, arrow: 30, icon: 18, seamBottom: 5 },
  sm: { height: 34, px: 12, font: 13, arrow: 26, icon: 16, seamBottom: 4 },
  phone: { height: 32, px: 11, font: 12.5, arrow: 24, icon: 15, seamBottom: 4 },
} as const;

const mergeRefs =
  <T,>(...refs: Array<React.Ref<T> | undefined>) =>
  (node: T | null) => {
    refs.forEach((r) => {
      if (typeof r === "function") r(node);
      else if (r) (r as React.MutableRefObject<T | null>).current = node;
    });
  };

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const SlideTabs = React.forwardRef<HTMLDivElement, SlideTabsProps>(function SlideTabs(
  { tone = "pavilion", size = "md", fill = false, app = false, plain = false, sticky = false, sx, tabsSx, children, value, ...rest },
  ref,
) {
  const c = TONES[tone];
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const m = phone ? METRICS.phone : METRICS[size];
  const appTabs = app && phone;
  // Light, so five or six of them side by side stay calm to look at.
  const light = appTabs && tone === "pavilion";
  const quiet = plain && phone;
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = React.useState({ left: false, right: false });

  const scroller = () => rootRef.current?.querySelector<HTMLElement>(".MuiTabs-scroller") ?? null;

  const shownValue = React.useRef(value);
  React.useEffect(() => {
    if (sticky && shownValue.current !== value) showTabStart(rootRef.current);
    shownValue.current = value;
  }, [value, sticky]);

  // Which sides have more tabs to scroll to.
  React.useEffect(() => {
    const el = scroller();
    if (!el) return undefined;
    const update = () => {
      const left = el.scrollLeft > 2;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update);
      observer.observe(el);
      const list = el.querySelector(".MuiTabs-flexContainer");
      if (list) observer.observe(list);
    } else {
      window.addEventListener("resize", update);
    }
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [children]);

  // Keep the selected tab centred (MUI only scrolls it to the edge, under the
  // fade). Runs after MUI's own ~300ms scroll so it isn't undone.
  React.useEffect(() => {
    const id = window.setTimeout(() => {
      const el = scroller();
      const tab = rootRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!el || !tab || el.scrollWidth <= el.clientWidth + 1) return;
      const tabRect = tab.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const left = el.scrollLeft + (tabRect.left - elRect.left) - (el.clientWidth - tabRect.width) / 2;
      el.scrollTo?.({ left: Math.max(0, left), behavior: reducedMotion() ? "auto" : "smooth" });
    }, 320);
    return () => window.clearTimeout(id);
  }, [value]);

  const nudge = (dir: -1 | 1) => {
    const el = scroller();
    if (el) el.scrollBy?.({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: reducedMotion() ? "auto" : "smooth" });
  };

  // Clear under the arrow, then a soft fade just inside it.
  const clear = m.arrow + PAD + 4;
  const fade = `linear-gradient(to right, ${
    edges.left ? `transparent ${clear}px, #000 ${clear + FADE}px` : "#000 0"
  }, ${edges.right ? `#000 calc(100% - ${clear + FADE}px), transparent calc(100% - ${clear}px)` : "#000 100%"})`;

  const arrow = (dir: -1 | 1) => (
    <Box
      component="button"
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={() => nudge(dir)}
      sx={{
        position: "absolute",
        top: "50%",
        [dir < 0 ? "left" : "right"]: PAD,
        transform: "translateY(-50%)",
        zIndex: 2,
        width: m.arrow,
        height: m.arrow,
        p: 0,
        border: `1px solid ${c.border}`,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        cursor: "pointer",
        color: c.arrowColor,
        background: c.arrowBg,
        boxShadow: "0 2px 8px rgba(6,24,18,0.16)",
        transition: "transform 150ms ease, box-shadow 150ms ease",
        "&:hover": { transform: "translateY(-50%) scale(1.08)", boxShadow: "0 4px 12px rgba(6,24,18,0.22)" },
        "& svg": { fontSize: m.arrow - 8 },
      }}
    >
      {dir < 0 ? <ChevronLeftRounded /> : <ChevronRightRounded />}
    </Box>
  );

  return (
    <Box ref={mergeRefs(rootRef, ref)} sx={[{ position: "relative", minWidth: 0, maxWidth: "100%" }, sticky && { [PHONE]: { position: "sticky", top: "calc(var(--app-header-height, 65px) + var(--app-root-offset, 0px) + 6px)", zIndex: 6, borderRadius: "18px", background: tone === "board" ? LIVE_BOARD.greenDeep : "#fff", boxShadow: "0 4px 14px rgba(10,31,26,0.14)" } }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Tabs
        value={value}
        variant="scrollable"
        scrollButtons={false}
        {...rest}
        sx={[
          {
            minHeight: 0,
            borderRadius: 999,
            background: c.track,
            border: `1px solid ${c.border}`,
            "& .MuiTabs-scroller": {
              maskImage: fade,
              WebkitMaskImage: fade,
              borderRadius: 999,
              // MUI leaves room for a scrollbar our own styles hide, which pushed the pill off centre.
              marginBottom: "0 !important",
            },
            "& .MuiTabs-flexContainer": {
              p: `${PAD}px`,
              gap: 0.5,
              // A real spacer: scroll containers ignore end padding.
              "&::after": { content: '""', flex: `0 0 ${PAD}px` },
            },
            "& .MuiTab-root": {
              position: "relative",
              zIndex: 1,
              // Never too low to tap on a phone (utils/phoneText.ts makes sizes smaller there).
              minHeight: `max(${Math.min(m.height, 32)}px, calc(${m.height}px * var(--app-size-fit, 1)))`,
              minWidth: 0,
              flex: fill ? "1 0 auto" : "0 0 auto",
              py: 0,
              px: `${m.px}px`,
              borderRadius: 999,
              whiteSpace: "nowrap",
              textTransform: "none",
              fontWeight: 850,
              fontSize: `calc(${m.font}px * var(--app-font-scale, 1))`,
              letterSpacing: 0.1,
              color: c.text,
              opacity: 1,
              transition: "color 220ms ease",
              "& .MuiTab-iconWrapper, & > .MuiSvgIcon-root": { fontSize: m.icon, color: c.icon, mr: 0.5, mb: 0, transition: "color 220ms ease" },
              "&:hover": { color: c.hover },
              "&.Mui-focusVisible": { outline: `2px solid ${tone === "board" ? BOARD.goldLight : BOARD.gold}`, outlineOffset: -2 },
              "&.Mui-selected": {
                color: `${c.selected} !important`,
                "& .MuiTab-iconWrapper, & > .MuiSvgIcon-root": { color: tone === "pavilion" ? BOARD.goldLight : c.selected },
              },
            },
            ...(app && !phone ? { "& .MuiTab-iconWrapper, & .MuiTab-root > .MuiSvgIcon-root": { display: "none" } } : {}),
            ...(appTabs
              ? {
                  ...(light ? { background: "#fff" } : {}),
                  borderRadius: "18px",
                  "& .MuiTabs-scroller": { borderRadius: "18px", marginBottom: "0 !important", overflow: "hidden !important" },
                  "& .MuiTabs-flexContainer": { p: `${PAD}px`, gap: 0 },
                  "& .MuiTab-root": {
                    position: "relative",
                    zIndex: 1,
                    flex: "1 1 0",
                    minWidth: 0,
                    minHeight: 56,
                    px: "1px",
                    py: "5px",
                    borderRadius: "14px",
                    flexDirection: "column",
                    gap: "3px",
                    textTransform: "none",
                    whiteSpace: "normal",
                    overflowWrap: "anywhere",
                    lineHeight: 1.1,
                    fontWeight: 700,
                    fontSize: "calc(clamp(11px, 3.1vw, 13px) * var(--app-font-scale, 1))",
                    color: c.text,
                    opacity: 1,
                    "& > .MuiTab-iconWrapper, & > .MuiSvgIcon-root": { m: 0, fontSize: 22, color: c.icon },
                    "&.Mui-focusVisible": { outline: `2px solid ${BOARD.gold}`, outlineOffset: -2 },
                    "&.Mui-selected": { fontWeight: 850, color: `${light ? BOARD.green : c.selected} !important`, "& > .MuiTab-iconWrapper, & > .MuiSvgIcon-root": { color: light ? "#1f7a5c" : c.selected } },
                  },
                }
              : {}),
            ...(quiet ? { background: "transparent", border: 0, "& .MuiTabs-flexContainer": { p: `${PAD}px 0`, gap: 0.5 } } : {}),
            // The sliding pill, with a stitched seam along its bottom.
            "& .MuiTabs-indicator": {
              top: PAD,
              bottom: "auto",
              height: `calc(100% - ${PAD * 2}px)`,
              borderRadius: appTabs ? "14px" : 999,
              background: light ? "#e3f1ea" : c.pill,
              boxShadow: light ? `inset 0 -3px 0 ${BOARD.gold}` : c.pillShadow,
              transition: "left 300ms cubic-bezier(.3,.7,.2,1), width 300ms cubic-bezier(.3,.7,.2,1)",
              "&::after": {
                display: appTabs ? "none" : "block",
                content: '""',
                position: "absolute",
                left: "50%",
                width: "min(56%, 88px)",
                transform: "translateX(-50%)",
                bottom: m.seamBottom,
                borderBottom: `1.5px dashed ${c.seam}`,
                opacity: 0.9,
              },
            },
          },
          ...(Array.isArray(tabsSx) ? tabsSx : [tabsSx]),
        ]}
      >
        {children}
      </Tabs>
      {edges.left && arrow(-1)}
      {edges.right && arrow(1)}
    </Box>
  );
});

export default SlideTabs;
