import React from "react";
import { Box, Typography, type SxProps, type Theme } from "@mui/material";
import { A, LinkButton, poster } from "../auction/kit";
import { darkBoardBackground } from "../ui/Pavilion";
import { softCardSx } from "../tournament/softCard";

/*
 * Shared parts of the pages that show what the app can do: /stream-graphics,
 * /player-auction and /whats-new.
 */

/** The page is also saved as plain HTML when the site is built: nothing that moves or draws belongs in there. */
export const isPrerender = () => typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";

/**
 * Something to play with: starts in the visitor's browser. The saved page only
 * keeps its place, so the page React builds is the same as the saved one.
 */
export const Playground: React.FC<{ height: { xs: number; md: number }; children: React.ReactNode }> = ({ height, children }) => {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => setOn(!isPrerender()), []);
  return on ? <>{children}</> : <Box sx={{ minHeight: height, borderRadius: "12px", background: "#eff5f2" }} />;
};

/** True from the first time the element comes near the screen. */
export const useSeen = <T extends Element>() => {
  const ref = React.useRef<T | null>(null);
  const [seen, setSeen] = React.useState(false);
  const [near, setNear] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || isPrerender()) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      setNear(true);
      return undefined;
    }
    const watch = new IntersectionObserver(([e]) => {
      setNear(e.isIntersecting);
      if (e.isIntersecting) setSeen(true);
    }, { rootMargin: "200px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, seen, near };
};

export const Hero: React.FC<{ title: string; text: string; actions: React.ReactNode; aside?: React.ReactNode }> = ({ title, text, actions, aside }) => (
  <Box sx={{ background: darkBoardBackground, color: "#fff", borderRadius: { xs: "18px", sm: "22px" }, px: { xs: 2, sm: 4 }, py: { xs: 3, sm: 5 }, display: "grid", gap: { xs: 3, md: 5 }, gridTemplateColumns: { xs: "minmax(0,1fr)", md: aside ? "minmax(0,1.2fr) minmax(0,1fr)" : "minmax(0,1fr)" }, alignItems: "center" }}>
    <Box>
      <Typography component="h2" sx={{ ...poster, color: "#fff", fontSize: { xs: 31, sm: 46 } }}>{title}</Typography>
      <Typography sx={{ mt: 1.75, maxWidth: 560, fontSize: { xs: 16.5, sm: 18.5 }, lineHeight: 1.5, color: "rgba(255,255,255,.9)" }}>{text}</Typography>
      <Box sx={{ mt: 2.75, display: "flex", flexWrap: "wrap", gap: 1.25 }}>{actions}</Box>
    </Box>
    {aside}
  </Box>
);

/** Figures on the board: "40 designs". */
export const Figures: React.FC<{ items: ReadonlyArray<readonly [string, string]> }> = ({ items }) => (
  <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 2 }}>
    {items.map(([n, label]) => (
      <Box key={label} sx={{ display: "flex", flexDirection: "column-reverse", borderTop: "1px solid rgba(255,255,255,.2)", pt: 1.25 }}>
        <Box component="dt" sx={{ fontSize: 15, lineHeight: 1.35, color: "rgba(255,255,255,.88)" }}>{label}</Box>
        <Box component="dd" sx={{ ...poster, m: 0, color: A.gold, fontSize: { xs: 32, sm: 42 }, fontVariantNumeric: "tabular-nums" }}>{n}</Box>
      </Box>
    ))}
  </Box>
);

export const Section: React.FC<{ id?: string; title: string; text?: React.ReactNode; plain?: boolean; children?: React.ReactNode; sx?: SxProps<Theme> }> = ({ id, title, text, plain, children, sx }) => (
  <Box component="section" id={id} aria-label={title} sx={[{ scrollMarginTop: "84px", minWidth: 0 }, plain ? { py: { xs: 1, sm: 2 } } : { ...softCardSx, p: { xs: 2, sm: 3 } }, ...(Array.isArray(sx) ? sx : [sx])]}>
    <Typography component="h2" sx={{ ...poster, fontSize: { xs: 24, sm: 30 }, color: A.ink, textWrap: "balance" }}>{title}</Typography>
    {text && <Typography component="div" sx={{ mt: 1, mb: children ? 2.25 : 0, maxWidth: 720, fontSize: { xs: 16, sm: 17 }, lineHeight: 1.55, color: A.text }}>{text}</Typography>}
    {!text && children && <Box sx={{ height: 16 }} />}
    {children}
  </Box>
);

/** What it does, in two columns of short paragraphs. */
export const Points: React.FC<{ items: ReadonlyArray<readonly [string, string]> }> = ({ items }) => (
  <Box component="dl" sx={{ m: 0, display: "grid", columnGap: 5, rowGap: 2.25, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
    {items.map(([title, text]) => (
      <Box key={title}>
        <Box component="dt" sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.3, color: A.ink }}>{title}</Box>
        <Box component="dd" sx={{ m: 0, mt: 0.4, color: A.text, fontSize: 15.5, lineHeight: 1.5 }}>{text}</Box>
      </Box>
    ))}
  </Box>
);

/** Things to do one after the other. */
export const Steps: React.FC<{ items: ReadonlyArray<readonly [string, string]> }> = ({ items }) => (
  <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2 }}>
    {items.map(([title, text], i) => (
      <Box component="li" key={title} sx={{ display: "flex", gap: 1.75 }}>
        <Box aria-hidden sx={{ flex: "none", width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: A.board, color: A.gold, fontWeight: 900, fontSize: 17 }}>{i + 1}</Box>
        <Box sx={{ minWidth: 0, pt: 0.5 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 17, lineHeight: 1.3, color: A.ink }}>{title}</Typography>
          <Typography sx={{ mt: 0.4, color: A.text, fontSize: 15.5, lineHeight: 1.5, overflowWrap: "anywhere" }}>{text}</Typography>
        </Box>
      </Box>
    ))}
  </Box>
);

export const Questions: React.FC<{ items: ReadonlyArray<readonly [string, string]> }> = ({ items }) => (
  <Section title="Questions">
    <Box>
      {items.map(([q, a]) => (
        <Box component="details" key={q} sx={{ borderTop: `1px solid ${A.line}`, "&:last-of-type": { borderBottom: `1px solid ${A.line}` }, "& summary::marker": { color: A.goldDeep } }}>
          <Box component="summary" sx={{ py: 1.6, minHeight: 24, cursor: "pointer", fontWeight: 750, fontSize: 16.5, lineHeight: 1.35, color: A.ink, "&:focus-visible": { outline: `3px solid ${A.goldDeep}`, outlineOffset: 2 } }}>{q}</Box>
          <Typography sx={{ pb: 2, maxWidth: 720, color: A.text, fontSize: 15.5, lineHeight: 1.55 }}>{a}</Typography>
        </Box>
      ))}
    </Box>
  </Section>
);

/** Two other pages like this one. */
export const More: React.FC<{ not: string }> = ({ not }) => (
  <Section title="See more" plain>
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
      {([["/stream-graphics", "Stream graphics"], ["/player-auction", "Player auction tour"], ["/whats-new", "Everything new"]] as const).filter(([to]) => to !== not).map(([to, label]) => <LinkButton key={to} to={to} variant="outlined">{label}</LinkButton>)}
    </Box>
  </Section>
);

/** A picture the app draws itself, made when it comes into view. */
export const Drawn: React.FC<{ draw: () => Promise<Blob>; alt: string; ratio: string; label?: string }> = ({ draw, alt, ratio, label }) => {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const [url, setUrl] = React.useState("");
  const drawRef = React.useRef(draw);
  React.useEffect(() => {
    if (!seen) return undefined;
    let made = "";
    let gone = false;
    drawRef.current().then((blob) => {
      if (gone) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    }, () => undefined);
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [seen]);
  return (
    <Box component="figure" sx={{ m: 0, minWidth: 0 }}>
      <Box ref={ref} sx={{ aspectRatio: ratio, borderRadius: "14px", overflow: "hidden", background: A.board }}>
        {url && <Box component="img" src={url} alt={alt} sx={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", display: "block" }} />}
      </Box>
      {label && <Box component="figcaption" sx={{ mt: 0.75, fontWeight: 700, fontSize: 15, color: A.ink }}>{label}</Box>}
    </Box>
  );
};
