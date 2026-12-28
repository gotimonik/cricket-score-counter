import React from "react";
import { Box, ButtonBase, CircularProgress, Stack, Tooltip, Typography } from "@mui/material";
import {
  CenterFocusStrongRounded,
  FullscreenExitRounded,
  FullscreenRounded,
  LabelOffRounded,
  LabelRounded,
} from "@mui/icons-material";
import { BOARD } from "../../utils/brand";
import type { CricketGround, FieldPreset, Handedness } from "../../content/grounds";
import type { RuleLesson } from "../../content/rules3d";
import type { CameraView, GroundScene } from "./GroundScene";
import { loadStadium } from "./stadiumLoader";

const ZONE_LEGEND: { label: string; color: string }[] = [
  { label: "Keeper", color: "#f1d68a" },
  { label: "Close catcher", color: "#ff7a59" },
  { label: "Inside circle", color: "#4fc3f7" },
  { label: "Boundary", color: "#b388ff" },
];

const VIEWS: { id: CameraView; label: string }[] = [
  { id: "broadcast", label: "TV view" },
  { id: "top", label: "Top" },
  { id: "side", label: "Side" },
  { id: "batter", label: "Batter's eye" },
  { id: "bowler", label: "Bowler" },
];

interface Ground3DViewerProps {
  ground: CricketGround;
  preset: FieldPreset;
  handedness: Handedness;
  selectedId: string | null;
  onSelect: (positionId: string | null) => void;
  /** Rules-in-3D lesson to draw over the ground. */
  lesson?: RuleLesson | null;
  fieldersVisible?: boolean;
  /**
   * The full stadium of the tour instead of a simple ground. Needs a `key` for
   * each ground: one viewer then shows one ground.
   */
  stadium?: boolean;
}

const isPrerender = () =>
  typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";

const Ground3DViewer: React.FC<Ground3DViewerProps> = ({
  ground,
  preset,
  handedness,
  selectedId,
  onSelect,
  lesson = null,
  fieldersVisible = true,
  stadium = false,
}) => {
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const mountRef = React.useRef<HTMLDivElement | null>(null);
  const sceneRef = React.useRef<GroundScene | null>(null);
  const onSelectRef = React.useRef(onSelect);
  const stadiumRef = React.useRef(stadium ? ground : null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "unsupported">("loading");
  const [view, setView] = React.useState<CameraView>("broadcast");
  // Phones: fielder names start hidden. On a narrow screen 11+ name tags
  // overlap into an unreadable pile; a tapped fielder still shows its name,
  // and the "Names" button turns them all on.
  const [labels, setLabels] = React.useState(
    () => !(typeof window !== "undefined" && window.matchMedia?.("(max-width: 600px)").matches),
  );
  const [fullscreen, setFullscreen] = React.useState(false);

  onSelectRef.current = onSelect;

  // Create the WebGL scene once, on the client only.
  React.useEffect(() => {
    if (isPrerender()) return undefined;
    let cancelled = false;
    let instance: GroundScene | null = null;
    Promise.all([import("./GroundScene"), stadiumRef.current ? loadStadium(stadiumRef.current) : undefined])
      .then(([module, build]) => {
        if (cancelled || !mountRef.current) return;
        if (!module.supportsWebGL()) {
          setStatus("unsupported");
          return;
        }
        const lowPower =
          window.matchMedia?.("(max-width: 700px)").matches ||
          (navigator.hardwareConcurrency || 8) <= 4;
        try {
          instance = new module.GroundScene(mountRef.current, {
            lowPower,
            stadium: build,
            onSelectFielder: (id) => onSelectRef.current(id),
          });
          sceneRef.current = instance;
          setStatus("ready");
        } catch {
          setStatus("unsupported");
        }
      })
      .catch(() => setStatus("unsupported"));
    return () => {
      cancelled = true;
      instance?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Ground changes: rebuild the stadium and reset the camera.
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (status !== "ready" || !scene) return;
    scene.setGround(ground);
    scene.setField(preset, handedness);
    scene.setView("broadcast", true);
    scene.setAutoRotate(true);
    setView("broadcast");
    // preset/handedness are applied by the effect below as well; this effect
    // only needs to re-run when the ground itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, status]);

  React.useEffect(() => {
    if (status !== "ready") return;
    sceneRef.current?.setField(preset, handedness);
    sceneRef.current?.setFieldersVisible(fieldersVisible);
  }, [preset, handedness, fieldersVisible, status]);

  // Lessons: redraw when the lesson or the ground changes (after the ground
  // effect above has rebuilt the stadium).
  React.useEffect(() => {
    if (status !== "ready") return;
    sceneRef.current?.setLesson(lesson);
  }, [lesson, ground, status]);

  React.useEffect(() => {
    if (status !== "ready") return;
    sceneRef.current?.setSelected(selectedId);
  }, [selectedId, status]);

  React.useEffect(() => {
    if (status !== "ready") return;
    sceneRef.current?.setLabelsVisible(labels);
  }, [labels, status]);

  // Fullscreen (falls back to a fixed overlay where the API is missing, e.g. iOS).
  React.useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (fullscreen) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      setFullscreen(false);
      return;
    }
    if (el.requestFullscreen) {
      el.requestFullscreen().then(
        () => setFullscreen(true),
        () => setFullscreen(true),
      );
    } else {
      setFullscreen(true);
    }
  };

  const chooseView = (next: CameraView) => {
    setView(next);
    sceneRef.current?.setView(next);
  };

  const pill = (active: boolean) => ({
    px: { xs: 1, sm: 1.25 },
    py: { xs: 0.4, sm: 0.6 },
    borderRadius: 999,
    fontSize: { xs: "calc(11px * var(--app-font-scale, 1))", sm: "calc(12px * var(--app-font-scale, 1))" },
    fontWeight: 800,
    whiteSpace: "nowrap" as const,
    color: active ? BOARD.greenDeep : "#ffffff",
    background: active ? BOARD.gold : "rgba(10,31,26,0.72)",
    border: `1px solid ${active ? BOARD.gold : "rgba(241,214,138,0.35)"}`,
    backdropFilter: "blur(6px)",
  });

  return (
    <Box
      ref={wrapperRef}
      sx={{
        position: fullscreen ? "fixed" : "relative",
        inset: fullscreen ? 0 : "auto",
        zIndex: fullscreen ? 1400 : "auto",
        width: "100%",
        height: fullscreen ? "100%" : { xs: "min(440px, 62vh)", sm: 520, md: 580 },
        minHeight: fullscreen ? 0 : 320,
        borderRadius: fullscreen ? 0 : 3,
        overflow: "hidden",
        background: `radial-gradient(120% 90% at 50% 0%, #1d4a3c 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`,
        boxShadow: fullscreen ? "none" : "0 14px 34px rgba(8,26,20,0.35)",
        border: fullscreen ? "none" : "1.5px solid rgba(217,180,90,0.45)",
      }}
    >
      <Box ref={mountRef} sx={{ position: "absolute", inset: 0 }} />

      {status !== "ready" ? (
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ position: "absolute", inset: 0, px: 3, textAlign: "center", color: "#fff" }}
        >
          {status === "loading" ? (
            <>
              <CircularProgress size={34} sx={{ color: BOARD.gold }} />
              <Typography sx={{ fontWeight: 700 }}>Building {ground.shortName} in 3D…</Typography>
            </>
          ) : (
            <>
              <Typography sx={{ fontWeight: 800, fontSize: 18 }}>3D view not available</Typography>
              <Typography sx={{ opacity: 0.85, maxWidth: 420 }}>
                This device or browser doesn't support WebGL. The ground details,
                field settings and position guide below still work.
              </Typography>
            </>
          )}
        </Stack>
      ) : null}

      {/* Top bar: camera views */}
      <Box
        sx={{
          position: "absolute",
          top: { xs: 8, sm: 10 },
          left: { xs: 8, sm: 10 },
          right: { xs: 8, sm: 10 },
          display: "flex",
          gap: { xs: 0.5, sm: 0.75 },
          alignItems: "center",
          overflowX: "auto",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          pointerEvents: status === "ready" ? "auto" : "none",
          opacity: status === "ready" ? 1 : 0,
        }}
      >
        {VIEWS.map((v) => (
          <ButtonBase key={v.id} onClick={() => chooseView(v.id)} sx={{ ...pill(view === v.id), flexShrink: 0 }}>
            {v.label}
          </ButtonBase>
        ))}
        <Box sx={{ flex: 1 }} />
        <Tooltip title={labels ? "Hide names" : "Show names"}>
          <ButtonBase
            onClick={() => setLabels((on) => !on)}
            sx={{ ...pill(labels), px: 1, gap: 0.5, flexShrink: 0 }}
            aria-label={labels ? "Hide fielder names" : "Show fielder names"}
            aria-pressed={labels}
          >
            {labels ? <LabelRounded sx={{ fontSize: { xs: 15, sm: 17 } }} /> : <LabelOffRounded sx={{ fontSize: { xs: 15, sm: 17 } }} />}
            Names
          </ButtonBase>
        </Tooltip>
        <Tooltip title="Reset view">
          <ButtonBase onClick={() => chooseView("broadcast")} sx={{ ...pill(false), px: 0.9, flexShrink: 0 }} aria-label="Reset view">
            <CenterFocusStrongRounded sx={{ fontSize: { xs: 16, sm: 18 } }} />
          </ButtonBase>
        </Tooltip>
        <Tooltip title={fullscreen ? "Exit full screen" : "Full screen"}>
          <ButtonBase onClick={toggleFullscreen} sx={{ ...pill(false), px: 0.9, flexShrink: 0 }} aria-label="Toggle full screen">
            {fullscreen ? <FullscreenExitRounded sx={{ fontSize: { xs: 16, sm: 18 } }} /> : <FullscreenRounded sx={{ fontSize: { xs: 16, sm: 18 } }} />}
          </ButtonBase>
        </Tooltip>
      </Box>

      {/* Bottom: legend + hint */}
      <Box
        sx={{
          position: "absolute",
          left: 10,
          right: 10,
          bottom: 10,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 1,
          pointerEvents: "none",
          opacity: status === "ready" ? 1 : 0,
        }}
      >
        <Box
          sx={{
            display: lesson ? { xs: "none", sm: "flex" } : "flex",
            flexWrap: "wrap",
            gap: { xs: 0.75, sm: 1 },
            px: { xs: 1, sm: 1.25 },
            py: { xs: 0.5, sm: 0.75 },
            borderRadius: 2,
            background: "rgba(10,31,26,0.72)",
            backdropFilter: "blur(6px)",
          }}
        >
          {ZONE_LEGEND.map((z) => (
            <Stack key={z.label} direction="row" spacing={0.6} alignItems="center">
              <Box sx={{ width: 10, height: 10, borderRadius: "50%", border: `2.5px solid ${z.color}` }} />
              <Typography sx={{ color: "#fff", fontSize: 11, fontWeight: 700 }}>{z.label}</Typography>
            </Stack>
          ))}
        </Box>
        <Typography
          sx={{
            color: "rgba(255,255,255,0.85)",
            fontSize: 11,
            fontWeight: 600,
            px: 1,
            py: 0.5,
            borderRadius: 2,
            background: "rgba(10,31,26,0.6)",
          }}
        >
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            Drag to rotate · pinch or scroll to zoom · tap a fielder
          </Box>
          <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
            Drag to turn · pinch to zoom
          </Box>
        </Typography>
      </Box>
    </Box>
  );
};

export default Ground3DViewer;
