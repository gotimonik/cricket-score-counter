import React from "react";
import {
  Box,
  ButtonBase,
  Chip,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import {
  CheckCircleRounded,
  ErrorRounded,
  PlaceRounded,
  SportsCricketRounded,
} from "@mui/icons-material";
import { Link as RouterLink, Navigate, useNavigate, useParams } from "react-router-dom";
import MetaHelmet from "./MetaHelmet";
import ContentPageShell, {
  contentHeading,
  contentSubheading,
  contentText,
} from "./ContentPageShell";
import RelatedGuideLinks from "./RelatedGuideLinks";
import Ground3DViewer from "./grounds/Ground3DViewer";
import StadiumViewer from "./grounds/StadiumViewer";
import GroundPicker from "./grounds/GroundPicker";
import ModeTabs from "./grounds/ModeTabs";
import { BOARD } from "../utils/brand";
import {
  FIELD_PRESETS,
  FIELD_RULES,
  DEFAULT_GROUND,
  FIELDING_POSITIONS,
  FieldZone,
  GROUNDS,
  Handedness,
  checkPreset,
  findGround,
  findPreset,
  groundPath,
  isInsideCircle,
  positionById,
  resolveFieldPosition,
} from "../content/grounds";

const ZONE_META: Record<FieldZone, { label: string; color: string }> = {
  keeper: { label: "Wicket-keeper", color: "#c99a2e" },
  close: { label: "Close catchers", color: "#e0603f" },
  ring: { label: "Inside the circle", color: "#1f8fc4" },
  deep: { label: "Boundary riders", color: "#7b4fd6" },
};

const panelSx = {
  p: { xs: 1.75, sm: 2.25 },
  borderRadius: 3,
  background: "rgba(255,255,255,0.88)",
  border: "1.5px solid rgba(47,122,98,0.25)",
} as const;

const smallText = {
  ...contentText,
  fontSize: "calc(14px * var(--app-font-scale, 1))",
  lineHeight: 1.6,
} as const;

const CricketGroundsPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const ground = slug ? findGround(slug) : DEFAULT_GROUND;

  const [presetId, setPresetId] = React.useState(FIELD_PRESETS[0].id);
  const [handedness, setHandedness] = React.useState<Handedness>("right");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [view, setView] = React.useState<"stadium" | "field">("stadium");

  const preset = findPreset(presetId);

  if (!ground) return <Navigate to="/cricket-grounds" replace />;

  const touring = view === "stadium";

  const check = checkPreset(ground, preset, handedness);
  const selected = selectedId ? positionById(selectedId) : undefined;
  const selectedEntry = preset.fielders.find((f) => f.id === selectedId);
  const selectedPoint =
    selected && selectedEntry
      ? resolveFieldPosition(ground, selected, handedness, selectedEntry.distance)
      : null;

  const selectGround = (nextSlug: string) => {
    setSelectedId(null);
    navigate(groundPath(nextSlug), { replace: true, state: { keepScroll: true } });
  };

  const showPosition = (id: string) => {
    const inPreset = preset.fielders.some((f) => f.id === id);
    if (!inPreset) setPresetId("all-positions");
    setSelectedId(id);
    setView("field");
    document.getElementById("ground-viewer")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const isDefault = !slug;
  const pageTitle = isDefault
    ? "Cricket Grounds in 3D — Fielding Positions & Ground Rules"
    : `${ground.name} in 3D — Boundaries, Ends & Fielding Positions`;
  const description = isDefault
    ? `Explore ${GROUNDS.length} famous cricket grounds around the world in 3D — Narendra Modi Stadium, Eden Gardens, the MCG, Lord's, Eden Park, Galle and more — with fielding positions, the 30-yard circle and field restrictions explained.`
    : `${ground.name}, ${ground.city}: an interactive 3D view with typical boundary sizes${ground.ends ? `, the ${ground.ends[0]} and ${ground.ends[1]}` : ""}, fielding positions and what makes the ground special.`;

  const outsideOk = preset.maxOutside === null || check.outside <= preset.maxOutside;
  const legOk = check.behindSquareLeg <= 2;
  const isPositionMap = preset.id === "all-positions";

  const statusChip = (ok: boolean, text: string) => (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      sx={{
        px: 1.25,
        py: 0.75,
        borderRadius: 2,
        background: ok ? "rgba(27,138,90,0.1)" : "rgba(194,65,45,0.1)",
        border: `1px solid ${ok ? "rgba(27,138,90,0.35)" : "rgba(194,65,45,0.35)"}`,
      }}
    >
      {ok ? (
        <CheckCircleRounded sx={{ fontSize: 18, color: "#1b8a5a" }} />
      ) : (
        <ErrorRounded sx={{ fontSize: 18, color: "#c2412d" }} />
      )}
      <Typography sx={{ ...smallText, fontWeight: 700, color: ok ? "#0f3d2a" : "#5a1a10" }}>
        {text}
      </Typography>
    </Stack>
  );

  return (
    <>
      <MetaHelmet
        pageTitle={pageTitle}
        canonical={isDefault ? "/cricket-grounds" : groundPath(ground.slug)}
        description={description}
        keywords={`cricket grounds 3D, cricket stadium, fielding positions, 30 yard circle, ${ground.name}, ${ground.city} cricket ground, cricket field diagram, powerplay field restrictions`}
        ogType="article"
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Learn Cricket", path: "/learn" },
          { name: "Cricket Grounds in 3D", path: "/cricket-grounds" },
          ...(isDefault ? [] : [{ name: ground.shortName, path: groundPath(ground.slug) }]),
        ]}
        article={{ datePublished: "2026-12-14", dateModified: "2026-12-14" }}
      />
      <ContentPageShell
        maxWidth={1120}
        title={isDefault ? "Cricket Grounds in 3D" : `${ground.shortName} in 3D`}
        intro={
          <>
            Pick a ground from around the world, spin it around in 3D and see where every fielder
            stands and how big the boundaries are. Want the laws themselves? Try{" "}
            <RouterLink to="/cricket-rules-3d">Rules in 3D</RouterLink>.
          </>
        }
      >
        <ModeTabs active="grounds" />
        <GroundPicker selectedSlug={ground.slug} onSelect={selectGround} />

        {/* ------------------------------------------------ 3D viewer */}
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={view}
          onChange={(_, value: "stadium" | "field" | null) => value && setView(value)}
          aria-label="What to see in 3D"
          sx={{
            mb: 1.25,
            background: "#fff",
            borderRadius: 2,
            "& .MuiToggleButton-root": {
              fontWeight: 800,
              textTransform: "none",
              fontSize: 14,
              py: 1,
              lineHeight: 1.25,
              color: "#0F2E25",
            },
            "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
              background: BOARD.green,
              color: "#ffffff",
            },
          }}
        >
          <ToggleButton value="stadium">{ground.scene.style === "bank" ? "Ground tour" : "Stadium tour"}</ToggleButton>
          <ToggleButton value="field">Fielding positions</ToggleButton>
        </ToggleButtonGroup>
        <Box id="ground-viewer" sx={{ scrollMarginTop: "90px" }}>
          {touring ? (
            <StadiumViewer key={ground.slug} ground={ground} />
          ) : (
            <Ground3DViewer
              key={ground.slug}
              stadium
              ground={ground}
              preset={preset}
              handedness={handedness}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
        </Box>

        {/* ------------------------------------------------ field controls */}
        <Box sx={{ mt: 2, display: touring ? "none" : "block" }}>
          <Typography component="h2" sx={{ ...contentSubheading, mb: 1 }}>
            Field setting
          </Typography>
          <Box
            sx={{
              display: "flex",
              gap: 0.75,
              overflowX: "auto",
              pb: 1,
              scrollbarWidth: "thin",
            }}
          >
            {FIELD_PRESETS.map((p) => {
              const active = p.id === preset.id;
              return (
                <ButtonBase
                  key={p.id}
                  onClick={() => {
                    setPresetId(p.id);
                    setSelectedId(null);
                  }}
                  sx={{
                    flexShrink: 0,
                    px: { xs: 1.25, sm: 1.5 },
                    py: { xs: 0.6, sm: 0.9 },
                    borderRadius: 2,
                    display: "block",
                    textAlign: "left",
                    background: active ? BOARD.green : "rgba(255,255,255,0.9)",
                    border: `1.5px solid ${active ? BOARD.gold : "rgba(47,122,98,0.25)"}`,
                  }}
                >
                  <Typography sx={{ fontWeight: 800, fontSize: { xs: 12.5, sm: 13.5 }, color: active ? "#ffffff" : "#0F2E25" }}>
                    {p.name}
                  </Typography>
                  <Typography sx={{ fontSize: { xs: 10.5, sm: 11.5 }, fontWeight: 600, color: active ? BOARD.goldLight : "#4c6a60" }}>
                    {p.format}
                  </Typography>
                </ButtonBase>
              );
            })}
          </Box>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "stretch", sm: "center" }}
            sx={{ mt: 1 }}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={handedness}
              onChange={(_, value: Handedness | null) => value && setHandedness(value)}
              aria-label="Batter's hand"
              sx={{
                background: "#fff",
                borderRadius: 2,
                "& .MuiToggleButton-root": {
                  fontWeight: 800,
                  textTransform: "none",
                  px: { xs: 1.25, sm: 1.75 },
                  py: { xs: 0.5, sm: 0.6 },
                  fontSize: { xs: 12.5, sm: 13 },
                  flex: { xs: 1, sm: "0 0 auto" },
                  color: "#0F2E25",
                },
                "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
                  background: BOARD.green,
                  color: "#ffffff",
                },
              }}
            >
              <ToggleButton value="right">Right-handed batter</ToggleButton>
              <ToggleButton value="left">Left-handed batter</ToggleButton>
            </ToggleButtonGroup>
            {!isPositionMap ? (
              <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
                {/* gap (not spacing): Stack's spacing is a left margin on every
                    item after the first, so a chip that wraps to a new line was
                    pushed in from the edge. */}
                {statusChip(
                  outsideOk,
                  preset.maxOutside === null
                    ? `${check.outside} outside the circle (no limit)`
                    : `${check.outside} of max ${preset.maxOutside} outside the circle`,
                )}
                {statusChip(legOk, `${check.behindSquareLeg} of max 2 behind square (leg side)`)}
              </Stack>
            ) : null}
          </Stack>

          <Box sx={{ ...panelSx, mt: 1.5 }}>
            <Typography sx={{ ...smallText, fontWeight: 800, mb: 0.5 }}>
              {preset.name} · {preset.bowler !== "—" ? `Bowler: ${preset.bowler}` : preset.format}
            </Typography>
            <Typography sx={smallText}>{preset.description}</Typography>
          </Box>

          {/* Selected fielder */}
          <Box
            aria-live="polite"
            sx={{
              mt: 1.5,
              p: { xs: 1.75, sm: 2 },
              borderRadius: 3,
              color: "#ffffff",
              background: `linear-gradient(135deg, ${BOARD.green} 0%, #1d4a3c 100%)`,
              border: `1.5px solid ${selected ? BOARD.gold : "rgba(217,180,90,0.35)"}`,
            }}
          >
            {selected ? (
              <>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5, flexWrap: "wrap" }}>
                  <SportsCricketRounded sx={{ color: BOARD.gold }} />
                  <Typography sx={{ fontWeight: 900, fontSize: 18 }}>{selected.name}</Typography>
                  <Chip
                    size="small"
                    label={ZONE_META[selected.zone].label}
                    sx={{ fontWeight: 800, color: "#fff", background: ZONE_META[selected.zone].color }}
                  />
                  {selectedPoint ? (
                    <Chip
                      size="small"
                      label={
                        isInsideCircle(selectedPoint.x, selectedPoint.z)
                          ? "Inside 30-yard circle"
                          : "Outside 30-yard circle"
                      }
                      sx={{ fontWeight: 800, color: BOARD.greenDeep, background: BOARD.goldLight }}
                    />
                  ) : null}
                </Stack>
                <Typography sx={{ fontSize: 14.5, lineHeight: 1.6, color: "rgba(255,255,255,0.92)" }}>
                  {selected.description}
                </Typography>
                {selectedPoint ? (
                  <Typography sx={{ mt: 0.75, fontSize: 12.5, color: BOARD.goldLight, fontWeight: 700 }}>
                    About {Math.round(Math.hypot(selectedPoint.x, selectedPoint.z - 10.06))} m from the
                    striker at {ground.shortName}
                    {handedness === "left" ? " (mirrored for a left-hander)" : ""}.
                  </Typography>
                ) : null}
              </>
            ) : (
              <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>
                Tap any fielder in the 3D view (or a position in the guide below) to see what
                that position is for.
              </Typography>
            )}
          </Box>
        </Box>

        {/* ------------------------------------------------ ground profile */}
        <Box
          component="section"
          sx={{
            mt: 3,
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.15fr 1fr" },
            gap: 2,
          }}
        >
          <Box sx={panelSx}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
              <PlaceRounded sx={{ color: "var(--app-accent-start, #2f7a62)" }} />
              <Typography component="h2" sx={{ ...contentHeading, m: 0 }}>
                {ground.name}
              </Typography>
            </Stack>
            <Typography sx={{ ...smallText, fontWeight: 700, mb: 1.25 }}>
              {ground.flag} {ground.city}, {ground.country}
            </Typography>
            <Typography sx={{ ...smallText, mb: 1.5 }}>{ground.summary}</Typography>
            <Typography component="h3" sx={{ ...contentSubheading, fontSize: 16 }}>
              Known for
            </Typography>
            <Box component="ul" sx={{ ...smallText, pl: 2.5, mt: 0.5, mb: 1.5 }}>
              {ground.knownFor.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Box>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                background: "rgba(217,180,90,0.16)",
                borderLeft: `4px solid ${BOARD.gold}`,
              }}
            >
              <Typography sx={{ ...smallText, fontWeight: 800, mb: 0.25 }}>
                How this ground changes the field
              </Typography>
              <Typography sx={smallText}>{ground.quirk}</Typography>
            </Box>
          </Box>

          <Box sx={panelSx}>
            <Typography component="h2" sx={{ ...contentSubheading, mb: 1 }}>
              Ground facts
            </Typography>
            <Box
              component="dl"
              sx={{
                m: 0,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                columnGap: 2,
                rowGap: 0.9,
                "& dt": { ...smallText, fontWeight: 800, color: "#3b6f5f" },
                "& dd": { ...smallText, m: 0 },
              }}
            >
              <dt>Opened</dt>
              <dd>{ground.opened}</dd>
              <dt>Capacity</dt>
              <dd>{ground.capacity}</dd>
              {ground.ends ? (
                <>
                  <dt>Ends</dt>
                  <dd>
                    {ground.ends[0]} and {ground.ends[1]}
                  </dd>
                </>
              ) : null}
              <dt>Straight boundary</dt>
              <dd>
                ~{Math.round((ground.boundary.straight[0] + ground.boundary.straight[1]) / 2)} m
              </dd>
              <dt>Square boundary</dt>
              <dd>
                ~{Math.round((ground.boundary.square[0] + ground.boundary.square[1]) / 2)} m
                {ground.boundary.square[0] !== ground.boundary.square[1]
                  ? ` (${Math.min(...ground.boundary.square)}–${Math.max(...ground.boundary.square)} m)`
                  : ""}
              </dd>
              <dt>Pitch</dt>
              <dd>{ground.pitch}</dd>
            </Box>
            <Typography sx={{ ...smallText, fontSize: 12.5, mt: 1.5, color: "#4c6a60" }}>
              Boundary distances are typical rope positions from the centre of the pitch.
              They change with the format and the pitch used, and the stands in the 3D view
              are a simplified model, not an exact replica.
            </Typography>
          </Box>
        </Box>

        {/* ------------------------------------------------ positions guide */}
        <Box component="section" sx={{ mt: 4 }}>
          <Typography component="h2" sx={contentHeading}>
            Fielding positions explained
          </Typography>
          <Typography sx={{ ...contentText, mb: 2 }}>
            A fielding side has 11 players: the bowler, the wicket-keeper and nine fielders.
            Positions are named by where they stand relative to a right-handed striker: the
            <strong> off side</strong> is the side the batter faces, the <strong>leg side</strong>{" "}
            is behind their legs. For a left-hander every position is mirrored. Words like
            <em> deep</em>, <em>short</em>, <em>silly</em>, <em>fine</em> and <em>square</em>{" "}
            describe how far from the bat, and at what angle, a fielder stands.
          </Typography>
          {(Object.keys(ZONE_META) as FieldZone[]).map((zone) => {
            const items = FIELDING_POSITIONS.filter((p) => p.zone === zone);
            return (
              <Box key={zone} sx={{ mb: 2 }}>
                <Typography
                  component="h3"
                  sx={{ ...contentSubheading, fontSize: 16, display: "flex", alignItems: "center", gap: 1 }}
                >
                  <Box
                    component="span"
                    sx={{ width: 12, height: 12, borderRadius: "50%", border: `3px solid ${ZONE_META[zone].color}` }}
                  />
                  {ZONE_META[zone].label}
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    listStyle: "none",
                    p: 0,
                    m: 0,
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
                    gap: 1,
                  }}
                >
                  {items.map((p) => (
                    <Box component="li" key={p.id}>
                      <ButtonBase
                        onClick={() => showPosition(p.id)}
                        sx={{
                          width: "100%",
                          height: "100%",
                          display: "block",
                          textAlign: "left",
                          p: 1.25,
                          borderRadius: 2,
                          background: p.id === selectedId ? "rgba(217,180,90,0.22)" : "rgba(255,255,255,0.85)",
                          border: `1.5px solid ${p.id === selectedId ? BOARD.gold : "rgba(47,122,98,0.2)"}`,
                        }}
                      >
                        <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "#0F2E25" }}>{p.name}</Typography>
                        <Typography sx={{ ...smallText, fontSize: 13 }}>{p.description}</Typography>
                      </ButtonBase>
                    </Box>
                  ))}
                </Box>
              </Box>
            );
          })}
        </Box>

        {/* ------------------------------------------------ rules */}
        <Box component="section" sx={{ mt: 3 }}>
          <Typography component="h2" sx={contentHeading}>
            Inside the ground: the rules that shape the field
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
              gap: 1.5,
            }}
          >
            {FIELD_RULES.map((rule) => (
              <Box key={rule.title} sx={panelSx}>
                <Typography component="h3" sx={{ ...contentSubheading, fontSize: 16 }}>
                  {rule.title}
                </Typography>
                <Typography sx={smallText}>{rule.body}</Typography>
              </Box>
            ))}
          </Box>
          <Typography sx={{ ...smallText, mt: 1.5, color: "#4c6a60" }}>
            See each of these acted out in the{" "}
            <RouterLink to="/cricket-rules-3d">Rules in 3D</RouterLink> lessons.
            Field restrictions shown here follow the ICC men's international playing
            conditions. For the full laws, see our{" "}
            <RouterLink to="/cricket-rules-guide">cricket rules guide</RouterLink> and the{" "}
            <RouterLink to="/cricket-match-formats">match formats guide</RouterLink>.
          </Typography>
        </Box>

        {/* ------------------------------------------------ all grounds (crawlable links) */}
        <Box component="section" sx={{ mt: 4 }}>
          <Typography component="h2" sx={contentHeading}>
            Explore every ground
          </Typography>
          <Box
            component="ul"
            sx={{
              listStyle: "none",
              p: 0,
              m: 0,
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
              gap: 1,
            }}
          >
            {GROUNDS.map((g) => (
              <Box component="li" key={g.slug}>
                <Box
                  component={RouterLink}
                  to={groundPath(g.slug)}
                  replace
                  state={{ keepScroll: false }}
                  sx={{
                    display: "block",
                    p: 1.25,
                    borderRadius: 2,
                    textDecoration: "none",
                    background: g.slug === ground.slug ? "rgba(217,180,90,0.22)" : "rgba(255,255,255,0.85)",
                    border: "1.5px solid rgba(47,122,98,0.2)",
                  }}
                >
                  <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "#0F2E25" }}>
                    {g.flag} {g.name}
                  </Typography>
                  <Typography sx={{ ...smallText, fontSize: 12.5 }}>
                    {g.city}, {g.country} · opened {g.opened.split(" ")[0].replace(";", "")}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ mt: 3 }}>
          <RelatedGuideLinks
            links={[
              { title: "Cricket rules guide", path: "/cricket-rules-guide", description: "Batting, bowling, extras and dismissals on one page." },
              { title: "Cricket match formats", path: "/cricket-match-formats", description: "T20, ODI, Test and local formats compared." },
              { title: "Cricket glossary", path: "/cricket-glossary", description: "150+ cricket terms defined in plain English." },
            ]}
          />
        </Box>
      </ContentPageShell>
    </>
  );
};

export default CricketGroundsPage;
