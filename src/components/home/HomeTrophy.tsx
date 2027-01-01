import React from "react";
import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { TrophyScene } from "./TrophyScene";

/** The confetti greets people once per visit, not each time they come back to Home. */
let greeted = false;
/** This device could not keep up: don't try again on this visit. */
let tooSlow = false;

/** Someone who asked for less movement or less data gets the picture. */
export const wantsStillPicture = (): boolean => {
  if (tooSlow || typeof window === "undefined" || navigator.userAgent === "ReactSnap") return true;
  if (document.documentElement.getAttribute("data-reduced-motion") === "true") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
  const device = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  if (device.connection?.saveData || /2g/.test(device.connection?.effectiveType ?? "")) return true;
  return (device.deviceMemory ?? 8) <= 2;
};

/**
 * No graphics card, or a blocked one: the browser would draw the 3D with the
 * processor, and the page couldn't answer taps. Asked before the 3D is loaded.
 */
export const hasFastGraphics = (): boolean => {
  try {
    const canvas = document.createElement("canvas");
    const options = { failIfMajorPerformanceCaveat: true };
    const gl = canvas.getContext("webgl2", options) as WebGL2RenderingContext | null;
    if (!gl) return false;
    // Some say they have a graphics card when it is a program: ask its name.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || "");
    // Browsers allow only a few of these at a time: give it back now.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
};

/**
 * Home: the gold trophy. A picture first (also what search engines and slow
 * phones get), then the moving 3D one takes its place once the page is up.
 * Drag to turn it, tap for confetti. `TrophyScene.ts` draws it; after changing
 * it there, make `public/images/home-trophy.webp` again (square, see-through,
 * the first frame without the streaks and dust).
 */
const HomeTrophy: React.FC = () => {
  const { t } = useTranslation();
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const sceneRef = React.useRef<TrophyScene | null>(null);
  const press = React.useRef<{ x: number; far: number } | null>(null);
  const dragged = React.useRef(false);
  const [live, setLive] = React.useState(false);

  React.useEffect(() => {
    const box = boxRef.current;
    const mount = mountRef.current;
    if (!box || !mount || typeof IntersectionObserver === "undefined" || wantsStillPicture()) return undefined;

    let gone = false;
    let asked = false;
    let inView = false;
    let idle = 0;
    let timer = 0;
    let scene: TrophyScene | null = null;
    const update = () => scene?.setActive(inView && !document.hidden);
    const stop = () => {
      setLive(false);
      sceneRef.current = null;
      scene?.dispose();
      scene = null;
    };
    const load = () => {
      if (gone || asked) return;
      asked = true;
      if (!hasFastGraphics()) {
        tooSlow = true;
        return;
      }
      import("./TrophyScene")
        .then((module) => {
          if (gone) return;
          scene = new module.TrophyScene(mount, {
            phone: window.innerWidth < 900,
            onReady: () => {
              setLive(true);
              if (!greeted) {
                greeted = true;
                scene?.celebrate();
              }
            },
            // Not from inside its own frame.
            onGiveUp: () => {
              tooSlow = true;
              window.setTimeout(stop, 0);
            },
          });
          sceneRef.current = scene;
          update();
        })
        .catch(() => {
          tooSlow = true;
          // No 3D here, or offline: the picture stays.
          mount.replaceChildren();
        });
    };
    // After everything people came for has loaded.
    const whenQuiet = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(load, { timeout: 2500 });
      else timer = window.setTimeout(load, 700);
    };
    let waiting = false;
    const seen = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      update();
      if (inView && !waiting) {
        waiting = true;
        if (document.readyState === "complete") whenQuiet();
        else window.addEventListener("load", whenQuiet, { once: true });
      }
    });
    seen.observe(box);
    const size = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => scene?.resize());
    size?.observe(mount);
    const lean = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !scene || !inView) return;
      const r = box.getBoundingClientRect();
      const part = (v: number) => Math.max(-1, Math.min(1, v));
      scene.lookAt(part((event.clientX - r.left - r.width / 2) / (window.innerWidth / 2)), part((r.top + r.height / 2 - event.clientY) / (window.innerHeight / 2)));
    };
    window.addEventListener("pointermove", lean, { passive: true });
    document.addEventListener("visibilitychange", update);
    return () => {
      gone = true;
      seen.disconnect();
      size?.disconnect();
      window.removeEventListener("load", whenQuiet);
      window.removeEventListener("pointermove", lean);
      document.removeEventListener("visibilitychange", update);
      if (idle) window.cancelIdleCallback?.(idle);
      window.clearTimeout(timer);
      sceneRef.current = null;
      scene?.dispose();
      scene = null;
    };
  }, []);

  const layer = { position: "absolute", inset: 0 } as const;
  return (
    <Box
      ref={boxRef}
      data-testid="home-trophy"
      sx={{ position: "relative", width: "100%", height: { xs: 208, sm: 280, md: 440 }, mb: { xs: 0.75, md: 0 }, isolation: "isolate" }}
    >
      {/* Floodlight beams turning slowly behind it. */}
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          zIndex: -1,
          left: "50%",
          top: "50%",
          height: { xs: "150%", md: "125%" },
          aspectRatio: "1 / 1",
          ml: { xs: "-156px", sm: "-210px", md: "-275px" },
          mt: { xs: "-156px", sm: "-210px", md: "-275px" },
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,214,110,0.42) 0%, rgba(255,214,110,0.12) 38%, transparent 66%), repeating-conic-gradient(rgba(255,222,140,0.17) 0deg 9deg, transparent 9deg 30deg)",
          maskImage: "radial-gradient(circle, #000 12%, transparent 68%)",
          WebkitMaskImage: "radial-gradient(circle, #000 12%, transparent 68%)",
          "@keyframes trophyBeams": { to: { transform: "rotate(360deg)" } },
          animation: "trophyBeams 60s linear infinite",
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}
      />
      <Box
        component="img"
        src="/images/home-trophy.webp"
        alt={t("Gold cricket trophy with a red ball")}
        width={800}
        height={800}
        // The biggest thing on the first screen: before the other pictures.
        {...{ fetchpriority: "high" }}
        sx={{ ...layer, width: "100%", height: "100%", objectFit: "contain", opacity: live ? 0 : 1, transition: "opacity 200ms ease" }}
      />
      <Box ref={mountRef} aria-hidden sx={{ ...layer, opacity: live ? 1 : 0 }} />
      {live ? (
        <Box
          component="button"
          type="button"
          aria-label={t("Spin the trophy")}
          data-ga-click="home_trophy"
          onPointerDown={(event: React.PointerEvent) => {
            press.current = { x: event.clientX, far: 0 };
            dragged.current = false;
          }}
          onPointerMove={(event: React.PointerEvent<HTMLButtonElement>) => {
            const held = press.current;
            if (!held) return;
            const dx = event.clientX - held.x;
            held.x = event.clientX;
            held.far += Math.abs(dx);
            if (held.far < 6) return;
            if (!dragged.current) event.currentTarget.setPointerCapture?.(event.pointerId);
            dragged.current = true;
            sceneRef.current?.drag(dx);
          }}
          onPointerUp={() => {
            press.current = null;
          }}
          onPointerCancel={() => {
            press.current = null;
          }}
          onClick={() => {
            if (!dragged.current) sceneRef.current?.celebrate();
            dragged.current = false;
          }}
          sx={{
            ...layer,
            // Up and down still scrolls the page.
            touchAction: "pan-y",
            WebkitTapHighlightColor: "transparent",
            display: "block",
            m: "0 auto",
            p: 0,
            width: "100%",
            maxWidth: 460,
            border: 0,
            borderRadius: 6,
            background: "transparent",
            cursor: "grab",
            "&:active": { cursor: "grabbing" },
            "&:focus-visible": { outline: "3px solid #F1D68A", outlineOffset: -3 },
          }}
        />
      ) : null}
    </Box>
  );
};

export default HomeTrophy;
