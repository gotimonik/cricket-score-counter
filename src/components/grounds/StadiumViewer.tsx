import React from "react";
import { Box, ButtonBase, CircularProgress, Stack, Switch, Typography } from "@mui/material";
import { FullscreenExitRounded, FullscreenRounded, LightbulbRounded } from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import type { CricketGround } from "../../content/grounds";
import type { StadiumParts } from "./stadiumParts";
import type { StadiumMode, StadiumPart, StadiumScene, StadiumSpot, WalkSpot } from "./StadiumScene";

const MODES: { id: StadiumMode; label: string }[] = [
  { id: "model", label: "3D view" },
  { id: "walk", label: "Walk" },
  { id: "plan", label: "Plan" },
];
const SPOTS: { id: StadiumSpot; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "entrance", label: "Entrance" },
  { id: "pitch", label: "Ground" },
  { id: "pavilion", label: "Pavilion" },
  { id: "seat", label: "Top seat" },
];
/** Ahmedabad has a model of its own; the other grounds are built from their details. */
const OWN_MODEL = "narendra-modi-stadium";
const PARTS: { id: Exclude<StadiumPart, "lights">; label: string }[] = [
  { id: "roof", label: "Roof" },
  { id: "screens", label: "Screens" },
  { id: "crowd", label: "Crowd" },
];

const MAP_SIZE = 96;

const glass = {
  background: "rgba(10,31,26,0.82)",
  border: "1px solid rgba(241,214,138,0.35)",
  backdropFilter: "blur(6px)",
  color: "#ffffff",
} as const;

const wantsLessMovement = () =>
  document.documentElement.getAttribute("data-reduced-motion") === "true" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

interface ChoiceProps<T extends string> {
  label: string;
  items: { id: T; label: string }[];
  value: T | null;
  onChange: (id: T) => void;
}

const Choice = <T extends string>({ label, items, value, onChange }: ChoiceProps<T>) => (
  <Box role="group" aria-label={label} sx={{ ...glass, display: "flex", p: 0.4, borderRadius: 999, pointerEvents: "auto" }}>
    {items.map((item) => {
      const on = item.id === value;
      return (
        <ButtonBase
          key={item.id}
          onClick={() => onChange(item.id)}
          aria-pressed={on}
          sx={{
            px: { xs: 1.1, sm: 1.75 },
            minHeight: { xs: 34, sm: 36 },
            borderRadius: 999,
            fontSize: { xs: 12, sm: 13 },
            fontWeight: 800,
            whiteSpace: "nowrap",
            color: on ? BOARD.greenDeep : "#ffffff",
            background: on ? BOARD.gold : "transparent",
          }}
        >
          {item.label}
        </ButtonBase>
      );
    })}
  </Box>
);

/** The round stick for walking with a thumb. */
const Stick: React.FC<{ onMove: (x: number, y: number) => void }> = ({ onMove }) => {
  const [knob, setKnob] = React.useState({ x: 0, y: 0 });
  const held = React.useRef<number | null>(null);
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (held.current !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    const reach = box.width / 2;
    let x = (event.clientX - box.left - reach) / reach;
    let y = (event.clientY - box.top - reach) / reach;
    const far = Math.hypot(x, y);
    if (far > 1) {
      x /= far;
      y /= far;
    }
    setKnob({ x, y });
    onMove(x, -y);
  };
  const release = () => {
    held.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <Box
      role="presentation"
      onPointerDown={(event: React.PointerEvent<HTMLDivElement>) => {
        held.current = event.pointerId;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      sx={{
        ...glass,
        position: "absolute",
        left: 14,
        bottom: 62,
        width: 104,
        height: 104,
        borderRadius: "50%",
        touchAction: "none",
        display: "none",
        "@media (pointer: coarse)": { display: "block" },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: 30,
          top: 30,
          width: 42,
          height: 42,
          borderRadius: "50%",
          background: BOARD.gold,
          transform: `translate(${knob.x * 30}px, ${knob.y * 30}px)`,
        }}
      />
    </Box>
  );
};

/**
 * A ground as a model to turn round, light up and walk through. The 3D code is
 * loaded only when this is on the page. Give it a `key` for each ground: one
 * viewer shows one ground.
 */
const StadiumViewer: React.FC<{ ground: CricketGround }> = ({ ground }) => {
  const groundRef = React.useRef(ground);
  const grassy = ground.scene.style === "bank";
  const spots = SPOTS.map((item) => (grassy && item.id === "seat" ? { ...item, label: "Bank" } : item));
  const walkSpots: { id: WalkSpot; label: string }[] = [
    { id: "tunnel", label: "Tunnel" },
    { id: "middle", label: "Pitch" },
    { id: "stands", label: grassy ? "Grass bank" : "Seats" },
  ];
  const lit = ground.scene.floodlights !== "none";
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<HTMLCanvasElement | null>(null);
  const arrowRef = React.useRef<HTMLDivElement | null>(null);
  const sceneRef = React.useRef<StadiumScene | null>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "unsupported">("loading");
  const [mode, setMode] = React.useState<StadiumMode>("model");
  const [spot, setSpot] = React.useState<StadiumSpot>("overview");
  const [walkSpot, setWalkSpot] = React.useState<WalkSpot>("tunnel");
  const [parts, setParts] = React.useState({ lights: false, roof: true, screens: true, crowd: false });
  const [full, setFull] = React.useState(false);

  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || navigator.userAgent === "ReactSnap") return undefined;
    let gone = false;
    let inView = true;
    let scene: StadiumScene | null = null;
    const update = () => scene?.setActive(inView && !document.hidden);
    const watcher =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            inView = entries[entries.length - 1].isIntersecting;
            update();
          });
    watcher?.observe(wrap);
    document.addEventListener("visibilitychange", update);

    const own = groundRef.current.slug === OWN_MODEL;
    const model: Promise<(phone: boolean) => StadiumParts> = own
      ? import("./stadiumModel").then((m) => m.buildStadium)
      : import("./groundModel").then((m) => (phone: boolean) => m.buildGround(groundRef.current, phone));
    Promise.all([import("./StadiumScene"), model])
      .then(([module, build]) => {
        if (gone || !mountRef.current) return;
        if (!module.hasWebGL()) {
          setStatus("unsupported");
          return;
        }
        let share = 0;
        scene = new module.StadiumScene(mountRef.current, {
          build,
          phone:
            !!window.matchMedia?.("(max-width: 700px), (pointer: coarse)").matches ||
            (navigator.hardwareConcurrency || 8) <= 4,
          still: wantsLessMovement(),
          // Straight to the arrow: this runs on every frame.
          onWalk: (x, z, heading) => {
            if (!arrowRef.current) return;
            arrowRef.current.style.transform = `translate(${x * share}px, ${z * share}px) rotate(${-heading}rad)`;
          },
        });
        sceneRef.current = scene;
        if (mapRef.current) share = scene.drawMap(mapRef.current, MAP_SIZE);
        setStatus("ready");
        update();
      })
      .catch(() => {
        if (!gone) setStatus("unsupported");
      });

    return () => {
      gone = true;
      watcher?.disconnect();
      document.removeEventListener("visibilitychange", update);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFull = () => {
    if (full) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      setFull(false);
      return;
    }
    setFull(true);
    // An iPhone has no full screen for this: it fills the window instead.
    void wrapRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  const chooseMode = (next: StadiumMode) => {
    setMode(next);
    setSpot("overview");
    setWalkSpot("tunnel");
    sceneRef.current?.setMode(next);
  };
  const togglePart = (part: StadiumPart) => {
    const on = !parts[part];
    setParts({ ...parts, [part]: on });
    sceneRef.current?.setPart(part, on);
  };

  const ready = status === "ready";
  // Plan view looks in from above, so the roof and screens are always off.
  const switches = PARTS.filter((part) =>
    mode === "plan" ? part.id === "crowd" : part.id !== "roof" || !!ground.scene.roof,
  );

  return (
    <Box
      ref={wrapRef}
      role="region"
      aria-label={`${ground.name} in 3D`}
      sx={{
        position: full ? "fixed" : "relative",
        inset: full ? 0 : "auto",
        zIndex: full ? 1400 : "auto",
        width: "100%",
        height: full ? "100%" : { xs: "min(560px, 74vh)", sm: 560, md: 620 },
        minHeight: full ? 0 : 420,
        borderRadius: full ? 0 : 3,
        overflow: "hidden",
        background: "#ece3d5",
        boxShadow: full ? "none" : "0 14px 34px rgba(8,26,20,0.3)",
        border: full ? "none" : "1.5px solid rgba(217,180,90,0.45)",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <Box ref={mountRef} sx={{ position: "absolute", inset: 0 }} />

      {!ready ? (
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ position: "absolute", inset: 0, px: 3, textAlign: "center", color: BOARD.green }}
        >
          {status === "loading" ? (
            <>
              <CircularProgress size={34} sx={{ color: BOARD.green }} />
              <Typography sx={{ fontWeight: 800 }}>Building {ground.shortName}…</Typography>
            </>
          ) : (
            <>
              <Typography sx={{ fontWeight: 800, fontSize: 18 }}>3D view not available</Typography>
              <Typography sx={{ maxWidth: 420 }}>
                This device or browser can't show 3D. The ground details below still work.
              </Typography>
            </>
          )}
        </Stack>
      ) : null}

      {ready ? (
        <>
          <Box
            sx={{
              position: "absolute",
              top: full ? "calc(10px + env(safe-area-inset-top, 0px))" : 10,
              left: 10,
              right: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 1,
              pointerEvents: "none",
            }}
          >
            <Choice label="How to look at the stadium" items={MODES} value={mode} onChange={chooseMode} />
            <ButtonBase
              onClick={toggleFull}
              aria-label={full ? "Exit full screen" : "Full screen"}
              sx={{ ...glass, width: 44, height: 44, borderRadius: "50%", pointerEvents: "auto" }}
            >
              {full ? <FullscreenExitRounded /> : <FullscreenRounded />}
            </ButtonBase>
          </Box>

          {/* The switches */}
          <Stack
            spacing={0.75}
            alignItems="flex-start"
            sx={{ position: "absolute", top: full ? "calc(64px + env(safe-area-inset-top, 0px))" : 64, left: 10 }}
          >
            <ButtonBase
              onClick={() => togglePart("lights")}
              aria-pressed={parts.lights}
              sx={{
                ...glass,
                px: 1.4,
                minHeight: 40,
                gap: 0.75,
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 800,
                ...(parts.lights
                  ? { background: BOARD.gold, color: BOARD.greenDeep, boxShadow: "0 0 22px rgba(241,214,138,0.6)" }
                  : null),
              }}
            >
              <LightbulbRounded sx={{ fontSize: 19 }} />
              {lit ? (parts.lights ? "Lights on" : "Turn on the lights") : parts.lights ? "Night" : "Show at night"}
            </ButtonBase>
            <Box sx={{ ...glass, borderRadius: 2.5, pl: 1.25, pr: 0.5, py: 0.25 }}>
              {switches.map((part) => (
                <Stack
                  key={part.id}
                  component="label"
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={0.5}
                  sx={{ cursor: "pointer", py: 0.4 }}
                >
                  <Typography component="span" sx={{ fontSize: 12.5, fontWeight: 700, color: "#ffffff" }}>
                    {part.label}
                  </Typography>
                  <Switch
                    checked={parts[part.id]}
                    onChange={() => togglePart(part.id)}
                    sx={{
                      // The app's own switch (theme.ts), in gold on this dark panel.
                      "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { background: BOARD.gold },
                    }}
                  />
                </Stack>
              ))}
            </Box>
          </Stack>

          {mode === "walk" ? <Stick onMove={(x, y) => sceneRef.current?.setStick(x, y)} /> : null}

          {/* Where to look from, and what to do */}
          <Stack
            spacing={0.75}
            alignItems="center"
            sx={{
              position: "absolute",
              left: 8,
              right: 8,
              bottom: full ? "calc(10px + env(safe-area-inset-bottom, 0px))" : 10,
              pointerEvents: "none",
            }}
          >
            <Typography
              sx={{
                ...glass,
                border: "none",
                fontSize: 12,
                fontWeight: 600,
                px: 1.25,
                py: 0.5,
                borderRadius: 2,
                textAlign: "center",
                ...(mode === "walk" ? { "@media (pointer: coarse)": { maxWidth: "calc(100% - 236px)" } } : null),
              }}
            >
              {mode === "model" ? "Drag to turn, pinch or scroll to zoom" : null}
              {mode === "plan" ? "The stadium from above" : null}
              {mode === "walk" ? (
                <>
                  <Box component="span" sx={{ "@media (pointer: coarse)": { display: "none" } }}>
                    W A S D or arrow keys to walk, Shift to run, drag to look. {grassy ? "Gaps in the boards lead up the grass bank." : "White steps lead up to the seats."}
                  </Box>
                  <Box component="span" sx={{ display: "none", "@media (pointer: coarse)": { display: "inline" } }}>
                    Stick to walk, drag to look
                  </Box>
                </>
              ) : null}
            </Typography>
            {mode === "model" ? (
              <Choice
                label="Where to look from"
                items={spots}
                value={spot}
                onChange={(next) => {
                  setSpot(next);
                  sceneRef.current?.goTo(next);
                }}
              />
            ) : null}
            {mode === "walk" ? (
              <Choice
                label="Where to walk from"
                items={walkSpots}
                value={walkSpot}
                onChange={(next) => {
                  setWalkSpot(next);
                  sceneRef.current?.walkTo(next);
                }}
              />
            ) : null}
          </Stack>
        </>
      ) : null}

      {/* The small map. Always there, so the scene can draw it once. */}
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          top: full ? "calc(64px + env(safe-area-inset-top, 0px))" : 64,
          right: 10,
          width: MAP_SIZE,
          height: MAP_SIZE,
          visibility: ready && mode === "walk" ? "visible" : "hidden",
          pointerEvents: "none",
          filter: "drop-shadow(0 3px 8px rgba(0,0,0,0.35))",
        }}
      >
        <canvas ref={mapRef} width={MAP_SIZE * 2} height={MAP_SIZE * 2} style={{ width: "100%", height: "100%" }} />
        <Box ref={arrowRef} sx={{ position: "absolute", left: MAP_SIZE / 2 - 7, top: MAP_SIZE / 2 - 8, width: 14, height: 16 }}>
          <svg viewBox="0 0 14 16" width="14" height="16">
            <path d="M7 0 L14 16 L7 12 L0 16 Z" fill="#0A1F1A" stroke="#ffffff" strokeWidth="1.4" />
          </svg>
        </Box>
      </Box>
    </Box>
  );
};

export default StadiumViewer;
