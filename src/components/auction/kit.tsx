import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, IconButton, Snackbar, ThemeProvider, Typography, createTheme, type SxProps, type Theme } from "@mui/material";
import type { AuctionPlayer, AuctionTeam } from "../../services/AuctionService";
import { PHONE, phoneButton, theme as appTheme } from "../../theme";
import { inkOn, letters } from "../../utils/auctionLook";
import { BOARD } from "../../utils/brand";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import AppBar from "../AppBar";
import PageTitleWithBack from "../PageTitleWithBack";
import { INK, SOFT, softCardSx } from "../tournament/softCard";
import { ghostIconButtonSx, pavilionPageSx } from "../ui/Pavilion";

/*
 * Auction in the app's own look: the same header, green and gold, buttons,
 * cards and pop-ups as every other page. Only the paddles have colours of
 * their own: each team's shirt.
 */
export const A = {
  board: BOARD.green,
  boardDeep: BOARD.greenDeep,
  boardLight: "#1d4b3b",
  gold: BOARD.goldLight,
  goldDeep: "#a87a16",
  page: "#f3f7f5",
  ink: INK,
  text: SOFT,
  line: "#dfe8e4",
  sold: "#1f7a55",
  stop: "#b42318",
} as const;

export const FONT = appTheme.typography.fontFamily as string;
/** Names and figures on the stage: large and heavy. */
export const poster = { fontWeight: 900, letterSpacing: "-0.015em", lineHeight: 1.06 } as const;
export const figures = { fontWeight: 800, fontVariantNumeric: "tabular-nums" } as const;
/** The big gold panel with the price. */
export const goldSurface = `linear-gradient(180deg, #F8E4A6 0%, ${BOARD.goldLight} 35%, ${BOARD.gold} 100%)`;

const focus = { outline: `3px solid ${BOARD.gold}`, outlineOffset: 2 } as const;

/** The app's theme; its buttons are the Pavilion ones (ui/Pavilion.tsx) without every button having to say so. */
const auctionTheme = createTheme({
  palette: { primary: { main: A.board }, secondary: { main: A.gold }, success: { main: A.sold }, error: { main: A.stop }, text: { primary: A.ink, secondary: A.text } },
  typography: { fontFamily: FONT, button: { textTransform: "none", fontWeight: 800 } },
  components: {
    ...appTheme.components,
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: ({ ownerState }) => ({
          minHeight: 44, paddingInline: 18, borderRadius: 99, lineHeight: 1.2, "&.Mui-focusVisible": focus,
          [PHONE]: { ...phoneButton(ownerState), minHeight: ownerState.size === "small" ? 34 : 38, paddingInline: ownerState.size === "small" ? 12 : 14 },
        }),
        containedPrimary: {
          color: "#fff", border: "1px solid rgba(217,180,90,0.35)", background: `linear-gradient(150deg, ${A.boardLight} 0%, ${BOARD.green} 60%, ${BOARD.greenDeep} 100%)`,
          "&:hover": { background: `linear-gradient(150deg, #245a47 0%, #13392d 60%, ${BOARD.greenDeep} 100%)` },
          "&.Mui-disabled": { color: "rgba(255,255,255,0.75)", opacity: 0.6 },
          "& .MuiButton-startIcon": { color: BOARD.goldLight },
        },
        containedSecondary: {
          color: "#2a1f05", fontWeight: 900, border: "1px solid rgba(255,240,200,0.7)", background: goldSurface,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -2px 0 rgba(120,85,10,0.25), 0 6px 16px rgba(217,180,90,0.35)",
          "&:hover": { background: `linear-gradient(180deg, #FCEBB8 0%, #F5DD98 35%, ${BOARD.gold} 100%)` },
          "&.Mui-disabled": { color: "rgba(42,31,5,0.55)", opacity: 0.7, filter: "grayscale(0.5)" },
        },
        containedSuccess: { color: "#fff", "&:hover": { background: "#19664a" } },
        outlinedPrimary: { color: A.ink, background: "#fff", borderColor: "rgba(15,46,37,0.22)", "&:hover": { background: "#fff", borderColor: BOARD.gold } },
      },
    },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { background: "#fff", borderRadius: 12 },
        // iPhones give date boxes a width of their own, wider than a narrow screen allows.
        input: { '&[type="date"], &[type="datetime-local"]': { WebkitAppearance: "none", appearance: "none", minWidth: 0, minHeight: "1.4375em", textAlign: "left", "&::-webkit-date-and-time-value": { textAlign: "left", margin: 0 } } },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { color: A.text } } },
    MuiDialog: { defaultProps: { fullWidth: true, maxWidth: "xs" } },
  },
});

/** The auction's theme, for pages and for full-screen views. See `inAuction` for whole pages. */
export const AuctionTheme: React.FC<{ children: React.ReactNode }> = ({ children }) => <ThemeProvider theme={auctionTheme}>{children}</ThemeProvider>;

/** Gives a page the auction's buttons and fields, its pop-ups included. */
export const inAuction = <P extends object>(Page: React.ComponentType<P>): React.FC<P> => {
  const Dressed: React.FC<P> = (props) => <AuctionTheme><Page {...props} /></AuctionTheme>;
  return Dressed;
};

/** A round button beside the title (sound, share). */
export const RoundButton: React.FC<React.ComponentProps<typeof IconButton>> = (props) => <IconButton {...props} sx={{ ...ghostIconButtonSx, width: { xs: 40, sm: 44 }, height: { xs: 40, sm: 44 } }} />;

/**
 * A page of Auction in the app's frame: the app's header, the title with its
 * back button (phones: in the header), then `line` and `actions` in one row.
 */
export const AuctionFrame: React.FC<{ title?: string; back?: string; line?: React.ReactNode; actions?: React.ReactNode; wide?: boolean; children: React.ReactNode }> = ({ title, back = "/auction", line, actions, wide, children }) => (
  <>
    {/* The header is the same on every page: not with the auction's buttons. */}
    <ThemeProvider theme={appTheme}><AppBar showHomeMenuItem /></ThemeProvider>
    <Box sx={{ ...pavilionPageSx, color: A.ink, minWidth: 0 }}>
      <Box sx={{ width: "100%", maxWidth: wide ? 1240 : 1000, mx: "auto", px: { xs: 1.5, sm: 2.5 }, pt: 2, pb: 6, boxSizing: "border-box" }}>
        <PageTitleWithBack fallbackTo={back} titleSx={{ fontWeight: 900, fontSize: "calc(30px * var(--app-font-scale, 1))" }}>{title ?? "Player auction"}</PageTitleWithBack>
        {(line || actions) && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>{line}</Box>
            {actions}
          </Box>
        )}
        {children}
      </Box>
    </Box>
  </>
);

/** A team's paddle. Goes up when the team has the highest bid. */
export const Paddle: React.FC<{ team: Pick<AuctionTeam, "name" | "color" | "logoUrl">; size?: number | string; up?: boolean; dim?: boolean }> = ({ team, size = 54, up, dim }) => (
  <Box
    aria-hidden
    component="svg"
    viewBox="0 0 60 84"
    sx={{ display: "block", flex: "none", width: size, height: "auto", overflow: "visible", opacity: dim ? 0.45 : 1, transformOrigin: "50% 100%", transform: up ? "translateY(-12%) rotate(-5deg) scale(1.08)" : "none", transition: "transform 260ms cubic-bezier(.3,1.7,.5,1), opacity 200ms", filter: up ? "drop-shadow(0 6px 10px rgba(0,0,0,.35))" : "none", "@media (prefers-reduced-motion: reduce)": { transition: "none" } }}
  >
    <path d="M25 50h10l1.6 30a4 4 0 0 1-4 4h-5.2a4 4 0 0 1-4-4z" fill="#c99a62" />
    <path d="M25 50h10l.5 9h-11z" fill="#8a6236" />
    <rect x="3" y="2" width="54" height="54" rx="17" fill={team.color} stroke={inkOn(team.color) === "#ffffff" ? "none" : "#0f2e25"} strokeOpacity=".28" />
    <rect x="6" y="5" width="48" height="48" rx="14.5" fill="none" stroke={inkOn(team.color)} strokeOpacity={inkOn(team.color) === "#ffffff" ? 0.55 : 0.3} strokeWidth="1.5" />
    {team.logoUrl ? (
      <>
        <rect x="11" y="10" width="38" height="38" rx="9" fill="#fff" />
        <image href={resolveApiMediaUrl(team.logoUrl)} x="13" y="12" width="34" height="34" preserveAspectRatio="xMidYMid meet" />
      </>
    ) : (
      <text x="30" y="30" textAnchor="middle" dominantBaseline="central" fill={inkOn(team.color)} style={{ fontFamily: FONT, fontWeight: 900, fontSize: letters(team.name).length > 2 ? 17 : 23 }}>{letters(team.name)}</text>
    )}
  </Box>
);

/** Quiet colours of the board, one for each name, so a list of players without a photo doesn't look like one person. */
const TONES = [["#dcebe4", "#1d5140"], ["#f6ebcb", "#735311"], ["#dfe8f3", "#274b73"], ["#f3e1da", "#85402a"], ["#e8e3f2", "#4f3f7c"], ["#e4ebd6", "#47601f"]] as const;
const toneOf = (name: string) => TONES[Array.from(name).reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) % 9973, 7) % TONES.length];

/** A player's photo, or the first letters of the name when there is none. */
export const PlayerPhoto: React.FC<{ player: Pick<AuctionPlayer, "name" | "photoUrl">; sx?: SxProps<Theme>; plain?: boolean }> = ({ player, sx, plain }) => {
  const [broken, setBroken] = React.useState(false);
  React.useEffect(() => setBroken(false), [player.photoUrl]);
  const src = !broken && player.photoUrl ? resolveApiMediaUrl(player.photoUrl) : "";
  const [tint, ink] = plain ? toneOf(player.name) : [`radial-gradient(120% 90% at 50% 0%, #2c6a55 0%, ${A.boardLight} 45%, #123a2e 100%)`, A.gold];
  const text = letters(player.name).slice(0, 2);
  return (
    <Box sx={[{ position: "relative", overflow: "hidden", flex: "none", background: src ? A.boardLight : tint, display: "grid", placeItems: "center" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {src ? (
        <Box component="img" src={src} alt={player.name} onError={() => setBroken(true)} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 20%" }} />
      ) : (
        <Box component="svg" aria-hidden viewBox="0 0 100 100" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          {/* A seam, as on a ball. */}
          {!plain && <g fill="none" stroke={A.gold} strokeOpacity=".22" strokeWidth="1.2"><circle cx="50" cy="50" r="40" /><path d="M24 20c15 18 15 42 0 60M76 20c-15 18-15 42 0 60" strokeDasharray="3 2.6" /></g>}
          <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fill={ink} style={{ fontFamily: FONT, fontWeight: 900, fontSize: plain ? 42 : 36 }}>{text}</text>
        </Box>
      )}
    </Box>
  );
};

export const Panel: React.FC<{ title?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; sx?: SxProps<Theme> }> = ({ title, aside, children, sx }) => (
  <Box component="section" sx={[{ ...softCardSx, p: { xs: 1.75, sm: 2.25 } }, ...(Array.isArray(sx) ? sx : [sx])]}>
    {(title || aside) && (
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
        <Typography component="h2" sx={{ flex: 1, minWidth: 140, fontWeight: 800, fontSize: 18.5, lineHeight: 1.2, color: A.ink }}>{title}</Typography>
        {aside}
      </Box>
    )}
    {children}
  </Box>
);

export const Note: React.FC<{ children: React.ReactNode; sx?: SxProps<Theme> }> = ({ children, sx }) => (
  <Typography sx={[{ color: A.text, fontSize: 14.5, lineHeight: 1.45 }, ...(Array.isArray(sx) ? sx : [sx])]}>{children}</Typography>
);

/** Nothing here yet, and what to do about it. */
export const Empty: React.FC<{ title: string; text: string; children?: React.ReactNode }> = ({ title, text, children }) => (
  <Box sx={{ py: 3, px: 2, textAlign: "center", border: `1.5px dashed #c3d2cb`, borderRadius: "14px" }}>
    <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{title}</Typography>
    <Note sx={{ mt: 0.5, mb: children ? 1.75 : 0 }}>{text}</Note>
    {children}
  </Box>
);

export const LinkButton: React.FC<React.ComponentProps<typeof Button> & { to: string }> = ({ to, ...rest }) => <Button {...rest} {...({ component: RouterLink, to } as object)} />;

/** Runs something, and shows what went wrong or that it worked. */
export const useDo = () => {
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; bad: boolean } | null>(null);
  const run = React.useCallback(async <T,>(work: () => Promise<T>, done = ""): Promise<T | null> => {
    setBusy(true);
    try {
      const result = await work();
      if (done) setMessage({ text: done, bad: false });
      return result;
    } catch (error) {
      setMessage({ text: error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.", bad: true });
      return null;
    } finally {
      setBusy(false);
    }
  }, []);
  const say = React.useCallback((text: string, bad = false) => setMessage({ text, bad }), []);
  const toast = (
    <Snackbar open={Boolean(message)} autoHideDuration={message?.bad ? 6000 : 3500} onClose={(_, why) => why !== "clickaway" && setMessage(null)} anchorOrigin={{ vertical: "top", horizontal: "center" }}>
      <Alert severity={message?.bad ? "error" : "success"} variant="filled" onClose={() => setMessage(null)} >{message?.text}</Alert>
    </Snackbar>
  );
  return { busy, run, say, toast };
};

/** An information line with its buttons under the text, so the text keeps the whole width on phones. */
export const Notice: React.FC<{ children: React.ReactNode; actions?: React.ReactNode }> = ({ children, actions }) => (
  <Alert severity="info" sx={{ mb: 2, "& .MuiAlert-message": { flex: 1, minWidth: 0 } }}>
    {children}
    {actions && <Box sx={{ mt: 1.25, display: "flex", flexWrap: "wrap", gap: 1 }}>{actions}</Box>}
  </Alert>
);

export const whenText = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
