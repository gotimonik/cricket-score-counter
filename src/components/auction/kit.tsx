import React from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { Alert, Box, Button, GlobalStyles, IconButton, Snackbar, ThemeProvider, Typography, createTheme, type SxProps, type Theme } from "@mui/material";
import { ArrowBackRounded } from "@mui/icons-material";
import type { AuctionPlayer, AuctionTeam } from "../../services/AuctionService";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";

/*
 * The look of Auction: a velvet auction room, marigold for what counts now,
 * and each team's paddle, which goes up when it bids. It is its own brand
 * inside the app, so nothing here uses the green and gold of the other pages.
 */
export const A = {
  velvet: "#4a1238",
  velvetDeep: "#2f0a24",
  velvetLight: "#6b2453",
  marigold: "#ffb51c",
  marigoldDeep: "#c97f00",
  page: "#f5f1f6",
  ink: "#2a1025",
  text: "#65505f",
  line: "#e4dae3",
  sold: "#0b7a55",
  stop: "#b3261e",
} as const;

export const FONT = `"Archivo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", sans-serif`;
/** Names and figures on the stage: the same letters, narrow and heavy. */
export const poster = { fontFamily: FONT, fontWeight: 850, fontStretch: "80%", letterSpacing: "-0.01em", lineHeight: 1.02 } as const;
export const figures = { fontFamily: FONT, fontWeight: 800, fontVariantNumeric: "tabular-nums" } as const;

export const auctionFontStyles = (
  <GlobalStyles
    styles={[
      { "@font-face": { fontFamily: "Archivo", src: 'url("/fonts/archivo.woff2") format("woff2")', fontWeight: "100 900", fontStretch: "62% 125%", fontDisplay: "swap", unicodeRange: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212,U+2215" } },
      { "@font-face": { fontFamily: "Archivo", src: 'url("/fonts/archivo-ext.woff2") format("woff2")', fontWeight: "100 900", fontStretch: "62% 125%", fontDisplay: "swap", unicodeRange: "U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0" } },
      // global.css paints every pop-up green and gold; the ones of an auction keep its own colours.
      {
        ".auction-pop.auction-pop .MuiDialog-paper": { background: "#fff !important", color: A.ink, boxShadow: "0 24px 60px rgba(47,10,36,.4) !important" },
        ".auction-pop.auction-pop .MuiDialog-paper > .MuiDialogTitle-root": { background: `${A.velvet} !important`, borderBottom: "none", fontWeight: "800 !important", fontSize: "20px !important", overflowWrap: "anywhere" },
        ".auction-pop.auction-pop .MuiDialog-paper > .MuiDialogActions-root": { borderTopColor: A.line },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiInputBase-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: `${A.velvet} !important` },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-contained": { background: `${A.velvet} !important`, boxShadow: "none !important" },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-contained:hover": { background: `${A.velvetLight} !important` },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-containedSecondary": { background: `${A.marigold} !important`, color: `${A.ink} !important` },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-containedSecondary:hover": { background: "#ffc64d !important" },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-containedSuccess": { background: `${A.sold} !important` },
        ".auction-pop.auction-pop .MuiDialog-paper .MuiButton-contained.Mui-disabled": { background: "#8d7a87 !important", color: "#fff !important" },
        ".auction-pop.auction-pop .MuiMenu-paper, .auction-pop.auction-pop .MuiPopover-paper": { background: "#fff !important", boxShadow: "0 18px 48px rgba(47,10,36,.3) !important" },
      },
    ]}
  />
);

const focus = { outline: `3px solid ${A.marigoldDeep}`, outlineOffset: 2 } as const;

const auctionTheme = createTheme({
  palette: { primary: { main: A.velvet }, secondary: { main: A.marigold }, success: { main: A.sold }, error: { main: A.stop }, text: { primary: A.ink, secondary: A.text } },
  typography: { fontFamily: FONT, button: { textTransform: "none", fontWeight: 750 } },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 46, paddingInline: 18, borderRadius: 10, lineHeight: 1.2, "&.Mui-focusVisible": focus },
        containedPrimary: { color: "#fff", "&:hover": { background: A.velvetLight } },
        containedSecondary: { color: A.ink, "&:hover": { background: "#ffc64d" } },
        outlinedPrimary: { background: "#fff", borderColor: "#cdb9c8" },
      },
    },
    MuiIconButton: { styleOverrides: { root: { "&.Mui-focusVisible": focus } } },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { background: "#fff" }, input: { fontSize: 16 } } },
    MuiInputLabel: { styleOverrides: { root: { color: A.text } } },
    MuiModal: { defaultProps: { className: "auction-pop" } },
    MuiMenu: { defaultProps: { className: "auction-pop" } },
    MuiDialog: { defaultProps: { className: "auction-pop", fullWidth: true, maxWidth: "xs" }, styleOverrides: { paper: { borderRadius: 16, color: A.ink } } },
    MuiDialogTitle: { styleOverrides: { root: { color: `${A.ink} !important`, fontWeight: 800, fontSize: 21, lineHeight: 1.2 } } },
    MuiDialogContent: { styleOverrides: { root: { color: `${A.ink} !important` } } },
    MuiDialogActions: { styleOverrides: { root: { padding: "12px 20px 20px", gap: 6 } } },
    MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 700, minHeight: 50, fontSize: 15 } } },
  },
});

/** The auction's theme, for pages and for full-screen views. See `inAuction` for whole pages. */
export const AuctionTheme: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={auctionTheme}>
    {auctionFontStyles}
    {children}
  </ThemeProvider>
);

/** Gives a page the auction's look, its pop-ups and messages included. */
export const inAuction = <P extends object>(Page: React.ComponentType<P>): React.FC<P> => {
  const Dressed: React.FC<P> = (props) => <AuctionTheme><Page {...props} /></AuctionTheme>;
  return Dressed;
};

/** A page of Auction: its own bar on top, then the content. */
export const AuctionFrame: React.FC<{ title?: string; back?: string; actions?: React.ReactNode; wide?: boolean; bare?: boolean; children: React.ReactNode }> = ({ title, back = "/auction", actions, wide, bare, children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  return (
      <Box sx={{ flex: "1 0 auto", display: "flex", flexDirection: "column", background: A.page, color: A.ink, fontFamily: FONT }}>
        <Box component="header" sx={{ background: A.velvet, color: "#fff", pt: "var(--app-safe-top, 0px)", ".ios &": { pt: 0 } }}>
          <Box sx={{ maxWidth: wide ? 1240 : 1000, mx: "auto", px: { xs: 1, sm: 2.5 }, minHeight: 60, display: "flex", alignItems: "center", gap: 1 }}>
            <IconButton aria-label="Back" onClick={() => (location.key !== "default" ? navigate(-1) : navigate(back, { replace: true }))} sx={{ color: "#fff", width: 44, height: 44 }}>
              <ArrowBackRounded />
            </IconButton>
            <Typography component="h1" sx={{ flex: 1, minWidth: 0, py: 1, overflowWrap: "anywhere", color: "#fff", ...poster, lineHeight: 1.12, fontSize: { xs: 21, sm: 25 } }}>{title ?? "Auction"}</Typography>
            {actions}
          </Box>
        </Box>
        {bare ? children : <Box sx={{ width: "100%", maxWidth: wide ? 1240 : 1000, mx: "auto", px: { xs: 1.75, sm: 2.5 }, pt: { xs: 2, sm: 3 }, pb: 6, boxSizing: "border-box" }}>{children}</Box>}
      </Box>
  );
};

const letters = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.slice(0, 3).map((w) => w[0]) : [name.slice(0, 2)]).join("").toUpperCase();
};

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
    <rect x="3" y="2" width="54" height="54" rx="17" fill={team.color} />
    <rect x="6" y="5" width="48" height="48" rx="14.5" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
    {team.logoUrl ? (
      <>
        <rect x="11" y="10" width="38" height="38" rx="9" fill="#fff" />
        <image href={resolveApiMediaUrl(team.logoUrl)} x="13" y="12" width="34" height="34" preserveAspectRatio="xMidYMid meet" />
      </>
    ) : (
      <text x="30" y="30" textAnchor="middle" dominantBaseline="central" fill="#fff" style={{ fontFamily: FONT, fontWeight: 850, fontStretch: "78%", fontSize: letters(team.name).length > 2 ? 20 : 25 }}>{letters(team.name)}</text>
    )}
  </Box>
);

/** A player's photo, or a drawn batter's helmet on the velvet when there is none. */
export const PlayerPhoto: React.FC<{ player: Pick<AuctionPlayer, "name" | "photoUrl">; sx?: SxProps<Theme>; plain?: boolean }> = ({ player, sx, plain }) => {
  const [broken, setBroken] = React.useState(false);
  React.useEffect(() => setBroken(false), [player.photoUrl]);
  const src = !broken && player.photoUrl ? resolveApiMediaUrl(player.photoUrl) : "";
  return (
    <Box sx={[{ position: "relative", overflow: "hidden", flex: "none", background: plain ? "#eadfe8" : A.velvetLight, display: "grid", placeItems: "center" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {src ? (
        <Box component="img" src={src} alt={player.name} onError={() => setBroken(true)} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 20%" }} />
      ) : (
        <Box component="svg" aria-hidden viewBox="0 0 100 100" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <g fill={plain ? "#b89fb3" : "#9a4d80"}>
            <path d="M12 104c2-20 18-29 38-29s36 9 38 29z" />
            <path d="M31 47c0-15 8-25 20-25 13 0 21 10 21 24v5c0 13-9 23-20 23-12 0-21-10-21-23z" />
          </g>
          <path d="M24 45c0-18 11-30 27-30 15 0 26 10 27 25l12 4c2 1 2 4 0 4H38l-3 13c-7-2-11-8-11-16z" fill={plain ? "#8f6f88" : A.velvetDeep} />
          <path d="M42 53h36M41 60h34M43 67h27M56 49l-1 20M68 49l-3 20" stroke={plain ? "#8f6f88" : A.velvetDeep} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </Box>
      )}
    </Box>
  );
};

export const Panel: React.FC<{ title?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; sx?: SxProps<Theme> }> = ({ title, aside, children, sx }) => (
  <Box component="section" sx={[{ background: "#fff", border: `1px solid ${A.line}`, borderRadius: "14px", p: { xs: 1.75, sm: 2.25 }, minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>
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
  <Box sx={{ py: 3, px: 2, textAlign: "center", border: `1.5px dashed #cdb9c8`, borderRadius: "14px" }}>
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
      <Alert severity={message?.bad ? "error" : "success"} variant="filled" onClose={() => setMessage(null)} sx={{ fontWeight: 650, color: "#fff", alignItems: "center" }}>{message?.text}</Alert>
    </Snackbar>
  );
  return { busy, run, say, toast };
};

export const whenText = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
