import React from "react";
import { Box, Button, ButtonBase, Tab, Typography } from "@mui/material";
import { OVERLAY_BARS, type OverlayBar } from "../../utils/overlayBars";
import { OVERLAY_DESIGNS } from "../../utils/overlayDesigns";
import { DEMO_CARDS, DEMO_MOMENTS, DEMO_TEAMS } from "../../utils/overlayDemo";
import { OVERLAY_THEMES } from "../../utils/overlayThemes";
import { OVERLAY_PREVIEW_MESSAGE, OVERLAY_PREVIEW_READY } from "../../utils/streamOverlay";
import { A, Note } from "../auction/kit";
import { BarPicture } from "../share/StreamBarPicker";
import { OVERLAY_DEMO_MESSAGE, type OverlayDemoMessage } from "../streamOverlay/demo";
import { MOMENT_MS } from "../streamOverlay/moments";
import SlideTabs from "../ui/SlideTabs";
import { useSeen } from "./parts";

type Show = Omit<OverlayDemoMessage, "type">;
type What = "designs" | "animations" | "cards";

/** A field in the evening, where a stream would show the camera's picture. */
const Field: React.FC = () => (
  <Box component="svg" aria-hidden viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
    <defs>
      <linearGradient id="studio-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#274b6d" /><stop offset="1" stopColor="#e0a36a" /></linearGradient>
      <linearGradient id="studio-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b8a45" /><stop offset="1" stopColor="#2c5a2c" /></linearGradient>
    </defs>
    <rect width="160" height="38" fill="url(#studio-sky)" />
    <path d="M0 36c10-7 18-4 26-7s15 3 24 0 14-5 24-1 18-3 28 1 16-4 26 0 20-3 32 2v10H0z" fill="#24402f" />
    <rect y="36" width="160" height="54" fill="url(#studio-grass)" />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={i * 30 - 8} y="36" width="15" height="54" fill="#fff" opacity=".045" />)}
    <path d="M69 38h22l13 52H56z" fill="#cbb07a" />
    <path d="M66 45h28M60 76h40" stroke="#fff" strokeWidth=".6" />
    <g stroke="#f7ecd0" strokeWidth="1"><path d="M77.4 36v8M80 36v8M82.6 36v8" /></g>
    <g fill="#f4f1e8"><circle cx="88" cy="55" r="2.3" /><path d="M85 58h6l1.4 10h-2.6l-1.2 9h-2l-.2-9h-2.4z" /></g>
    <path d="M91 62l7 9" stroke="#e5c07f" strokeWidth="1.8" strokeLinecap="round" />
    <g fill="#c8202f"><circle cx="66" cy="42" r="1.6" /><path d="M64 44h4l.8 6-1.2 6h-3l-1.2-6z" /></g>
    <circle cx="75" cy="49" r=".9" fill="#fff" />
  </Box>
);

const chip = (on: boolean) => ({ minHeight: 42, px: 1.75, borderRadius: 99, fontWeight: 750, fontSize: 15, color: on ? "#fff" : A.ink, background: on ? A.board : "#fff", border: `1px solid ${on ? A.board : "rgba(15,46,37,.22)"}`, "&:hover": { background: on ? A.boardLight : "#f3f7f5" } }) as const;

/**
 * The real stream overlay with a made-up match, to try every design, animation
 * and card. The overlay runs in a frame, as it does in a streaming program.
 */
const StreamStudio: React.FC = () => {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const frame = React.useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = React.useState(false);
  const [what, setWhat] = React.useState<What>("designs");
  const [design, setDesign] = React.useState(OVERLAY_DESIGNS[0]);
  const [shape, setShape] = React.useState<OverlayBar | "">("");
  const [upright, setUpright] = React.useState(false);
  /** The card or animation on the picture, by its label. */
  const [on, setOn] = React.useState("");
  const timer = React.useRef(0);

  const post = React.useCallback((data: object) => frame.current?.contentWindow?.postMessage(data, window.location.origin), []);
  React.useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && (e.data as { type?: string } | null)?.type === OVERLAY_PREVIEW_READY) setReady(true);
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
      window.clearTimeout(timer.current);
    };
  }, []);
  React.useEffect(() => {
    if (ready) post({ type: OVERLAY_PREVIEW_MESSAGE, settings: { bar: design.bar, theme: design.theme } });
  }, [ready, design, post]);
  const show = (label: string, message: Show, ms = 0) => {
    window.clearTimeout(timer.current);
    setOn(label);
    post({ type: OVERLAY_DEMO_MESSAGE, ...message });
    if (ms) timer.current = window.setTimeout(() => setOn(""), ms);
  };
  const themeName = OVERLAY_THEMES.find((t) => t.id === design.theme)?.label ?? "";
  const shapeName = OVERLAY_BARS.find((b) => b.id === design.bar)?.label ?? "";
  const designs = OVERLAY_DESIGNS.filter((d) => !shape || d.bar === shape);

  return (
    <Box ref={ref} sx={{ display: "grid", gap: { xs: 1.5, md: 3 }, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.45fr) minmax(0,1fr)" }, alignItems: "start" }}>
      {/* Phones: the picture stays in view while you go through the list. */}
      <Box sx={{ position: "sticky", top: { xs: "calc(var(--app-header-height, 65px) + var(--app-root-offset, 0px))", md: 16 }, zIndex: 3, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 }, pt: { xs: 1, md: 0 }, pb: 1, background: "#fff" }}>
        <Box sx={{ position: "relative", overflow: "hidden", borderRadius: "12px", aspectRatio: upright ? { xs: "4 / 5", md: "9 / 16" } : "16 / 9", maxHeight: upright ? { xs: "46vh", md: "70vh" } : "none", mx: "auto", background: "#274b6d", boxShadow: "0 12px 30px rgba(6,24,18,.22)" }}>
          <Field />
          {seen && (
            <Box
              ref={frame}
              component="iframe"
              src="/overlay/demo"
              title={`Score graphics of a made-up match, ${DEMO_TEAMS[0]} against ${DEMO_TEAMS[1]}`}
              tabIndex={-1}
              sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent", pointerEvents: "none", opacity: ready ? 1 : 0, transition: "opacity 300ms", colorScheme: "normal" }}
            />
          )}
        </Box>
        <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }} aria-live="polite">
            <Typography sx={{ fontWeight: 850, fontSize: 17, lineHeight: 1.2, color: A.ink }}>{design.name}</Typography>
            <Note>{on || `${shapeName}, ${themeName}`}</Note>
          </Box>
          <Button size="small" variant="outlined" aria-pressed={upright} onClick={() => setUpright((x) => !x)} sx={{ flex: "none" }}>{upright ? "Wide video" : "Upright video"}</Button>
        </Box>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <SlideTabs value={what} onChange={(_, v) => { setWhat(v); show("", {}); }} aria-label="What to try" fill sx={{ mb: 2 }}>
          <Tab value="designs" label="Designs" />
          <Tab value="animations" label="Animations" />
          <Tab value="cards" label="Cards" />
        </SlideTabs>
        {what === "designs" && (
          <>
            <Box role="group" aria-label="Shape of the score bar" sx={{ mb: 1.75, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {[{ id: "" as const, label: "All" }, ...OVERLAY_BARS].map((b) => <Button key={b.id || "all"} aria-pressed={shape === b.id} onClick={() => setShape(b.id)} sx={chip(shape === b.id)}>{b.label}</Button>)}
            </Box>
            <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", maxHeight: { md: 520 }, overflowY: { md: "auto" }, p: 0.5 }}>
              {designs.map((d) => (
                <ButtonBase key={d.name} aria-pressed={d === design} data-ga-click="showcase_design" onClick={() => { setDesign(d); show("", {}); }} sx={{ display: "block", fontFamily: "inherit", p: 0.75, borderRadius: "10px", background: "#fff", border: `2px solid ${d === design ? A.goldDeep : A.line}`, "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}>
                  <BarPicture bar={d.bar} theme={d.theme} />
                  <Box sx={{ mt: 0.75, fontWeight: 750, fontSize: 13.5, lineHeight: 1.2, color: A.ink }}>{d.name}</Box>
                </ButtonBase>
              ))}
            </Box>
          </>
        )}
        {what === "animations" && (
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(126px, 1fr))" }}>
            {DEMO_MOMENTS.map((m) => (
              <ButtonBase key={m.label} disabled={!ready} data-ga-click="showcase_animation" onClick={() => show(m.label, { moment: m.moment }, MOMENT_MS[m.moment.kind])} sx={{ flexDirection: "column", fontFamily: "inherit", alignItems: "flex-start", justifyContent: "flex-start", textAlign: "left", p: 1.25, minHeight: 72, borderRadius: "12px", background: on === m.label ? "#fdf6e0" : "#fff", border: `2px solid ${on === m.label ? A.goldDeep : A.line}`, "&.Mui-focusVisible": { outline: `3px solid ${A.goldDeep}` } }}>
                <Box sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.25, color: A.ink }}>{m.label}</Box>
                <Note sx={{ fontSize: 13.5, lineHeight: 1.35 }}>{m.when}</Note>
              </ButtonBase>
            ))}
          </Box>
        )}
        {what === "cards" && (
          <Box sx={{ display: "grid", gap: 2 }}>
            {DEMO_CARDS.map((g) => (
              <Box key={g.title}>
                <Typography component="h3" sx={{ mb: 0.75, fontWeight: 800, fontSize: 16, color: A.ink }}>{g.title}</Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {g.cards.map((c) => <Button key={c.label} disabled={!ready} aria-pressed={on === c.label} data-ga-click="showcase_card" onClick={() => (on === c.label ? show("", {}) : show(c.label, { scene: { kind: c.kind, ...c.extra } }))} sx={chip(on === c.label)}>{c.label}</Button>)}
                </Box>
              </Box>
            ))}
            <Note>Tap a card again to go back to the score bar.</Note>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default StreamStudio;
