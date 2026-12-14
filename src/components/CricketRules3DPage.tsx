import React from "react";
import { Box, Button, ButtonBase, Chip, Stack, Typography } from "@mui/material";
import { ArrowBackRounded, ArrowForwardRounded, GavelRounded } from "@mui/icons-material";
import { Link as RouterLink, Navigate, useNavigate, useParams } from "react-router-dom";
import MetaHelmet from "./MetaHelmet";
import ContentPageShell, { contentHeading, contentSubheading, contentText } from "./ContentPageShell";
import RelatedGuideLinks from "./RelatedGuideLinks";
import Ground3DViewer from "./grounds/Ground3DViewer";
import GroundPicker from "./grounds/GroundPicker";
import ModeTabs from "./grounds/ModeTabs";
import { BOARD } from "../utils/brand";
import { GROUNDS, findGround, findPreset, positionById } from "../content/grounds";
import { RULE_CATEGORIES, RULE_LESSONS, findLesson, lessonPath } from "../content/rules3d";

const smallText = {
  ...contentText,
  fontSize: "calc(14px * var(--app-font-scale, 1))",
  lineHeight: 1.6,
} as const;

const CricketRules3DPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const lesson = slug ? findLesson(slug) : RULE_LESSONS[0];
  const [groundSlug, setGroundSlug] = React.useState(GROUNDS[0].slug);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  if (!lesson) return <Navigate to="/cricket-rules-3d" replace />;

  const ground = findGround(groundSlug) || GROUNDS[0];
  const preset = findPreset(lesson.preset || "t20-powerplay");
  const index = RULE_LESSONS.indexOf(lesson);
  const prev = RULE_LESSONS[index - 1];
  const next = RULE_LESSONS[index + 1];
  const selected = selectedId ? positionById(selectedId) : undefined;

  const openLesson = (nextSlug: string) => {
    setSelectedId(null);
    navigate(lessonPath(nextSlug), { replace: true, state: { keepScroll: true } });
  };

  const isDefault = !slug;
  const pageTitle = isDefault
    ? "Cricket Rules in 3D — LBW, No-Balls, Wides, Run Outs & More"
    : `${lesson.title} (${lesson.law}) Explained in 3D`;

  return (
    <>
      <MetaHelmet
        pageTitle={pageTitle}
        canonical={isDefault ? "/cricket-rules-3d" : lessonPath(lesson.slug)}
        description={
          isDefault
            ? `Learn the laws of cricket on a 3D ground: ${RULE_LESSONS.length} animated lessons covering LBW, no-balls, wides, run outs, stumpings, boundaries, powerplays and more.`
            : `${lesson.summary} See it animated on a 3D cricket ground, with the key points of ${lesson.law}.`
        }
        keywords={`cricket rules 3D, cricket laws explained, ${lesson.title.toLowerCase()}, ${lesson.law}, LBW explained, no ball rule, wide ball rule, run out rule`}
        ogType="article"
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Learn Cricket", path: "/learn" },
          { name: "Cricket Rules in 3D", path: "/cricket-rules-3d" },
          ...(isDefault ? [] : [{ name: lesson.title, path: lessonPath(lesson.slug) }]),
        ]}
        article={{ datePublished: "2026-12-14", dateModified: "2026-12-14" }}
      />
      <ContentPageShell
        maxWidth={1120}
        title={isDefault ? "Cricket Rules in 3D" : lesson.title}
        intro="Every important law of cricket, acted out on a real ground. Pick a rule, watch the ball, then drag the view around to see it from any angle."
      >
        <ModeTabs active="rules" />

        {/* -------------------------------------------- rule picker */}
        <Box sx={{ mb: 1.5 }}>
          {RULE_CATEGORIES.map((category) => (
            <Box key={category} sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
              <Typography
                sx={{
                  flexShrink: 0,
                  width: { xs: 86, sm: 132 },
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#3b6f5f",
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                {category}
              </Typography>
              <Box
                sx={{
                  display: "flex",
                  gap: 0.75,
                  overflowX: "auto",
                  scrollbarWidth: "none",
                  "&::-webkit-scrollbar": { display: "none" },
                }}
              >
                {RULE_LESSONS.filter((l) => l.category === category).map((l) => {
                  const on = l.slug === lesson.slug;
                  return (
                    <Chip
                      key={l.slug}
                      label={l.title}
                      clickable
                      onClick={() => openLesson(l.slug)}
                      sx={{
                        flexShrink: 0,
                        fontWeight: 800,
                        color: on ? BOARD.greenDeep : "#0F2E25",
                        background: on ? BOARD.gold : "rgba(255,255,255,0.9)",
                        border: `1px solid ${on ? BOARD.gold : "rgba(47,122,98,0.25)"}`,
                        "&:hover": { background: on ? BOARD.gold : "rgba(47,122,98,0.12)" },
                      }}
                    />
                  );
                })}
              </Box>
            </Box>
          ))}
        </Box>

        {/* -------------------------------------------- viewer */}
        <Box id="ground-viewer" sx={{ scrollMarginTop: "90px" }}>
          <Ground3DViewer
            ground={ground}
            preset={preset}
            handedness="right"
            selectedId={selectedId}
            onSelect={setSelectedId}
            lesson={lesson}
            fieldersVisible={Boolean(lesson.preset)}
          />
        </Box>

        {/* -------------------------------------------- lesson text */}
        <Box
          component="section"
          aria-live="polite"
          sx={{
            mt: 1.5,
            p: { xs: 2, sm: 2.5 },
            borderRadius: 3,
            color: "#ffffff",
            background: `linear-gradient(135deg, ${BOARD.green} 0%, #1d4a3c 100%)`,
            border: `1.5px solid rgba(217,180,90,0.45)`,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75, flexWrap: "wrap", rowGap: 0.75 }}>
            <GavelRounded sx={{ color: BOARD.gold }} />
            <Typography component="h2" sx={{ fontWeight: 900, fontSize: { xs: 19, sm: 22 }, color: "#fff" }}>
              {lesson.title}
            </Typography>
            <Chip size="small" label={lesson.law} sx={{ fontWeight: 800, color: BOARD.greenDeep, background: BOARD.goldLight }} />
            <Chip
              size="small"
              label={`${index + 1} / ${RULE_LESSONS.length}`}
              sx={{ fontWeight: 800, color: "#fff", background: "rgba(255,255,255,0.12)" }}
            />
          </Stack>
          <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: "rgba(255,255,255,0.92)", mb: 1.25 }}>
            {lesson.summary}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, "& li": { fontSize: 14.5, lineHeight: 1.6, mb: 0.6, color: "rgba(255,255,255,0.9)" } }}>
            {lesson.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </Box>
          <Box
            sx={{
              mt: 1.5,
              p: 1.25,
              borderRadius: 2,
              background: "rgba(217,180,90,0.16)",
              borderLeft: `4px solid ${BOARD.gold}`,
            }}
          >
            <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: BOARD.goldLight }}>{lesson.verdict}</Typography>
          </Box>
          {selected ? (
            <Typography sx={{ mt: 1.25, fontSize: 13.5, color: "rgba(255,255,255,0.85)" }}>
              <strong>{selected.name}:</strong> {selected.description}
            </Typography>
          ) : null}
          <Stack direction="row" spacing={1} sx={{ mt: 2 }} justifyContent="space-between">
            <Button
              disabled={!prev}
              onClick={() => prev && openLesson(prev.slug)}
              startIcon={<ArrowBackRounded />}
              sx={{
                textTransform: "none",
                fontWeight: 800,
                borderRadius: 999,
                px: 2,
                color: "#ffffff",
                border: "1px solid rgba(255,255,255,0.35)",
                "&:hover": { color: "#ffffff", background: "rgba(255,255,255,0.08)" },
                "&.Mui-disabled": { color: "rgba(255,255,255,0.35)", borderColor: "rgba(255,255,255,0.15)" },
              }}
            >
              Previous
            </Button>
            <Button
              disabled={!next}
              onClick={() => next && openLesson(next.slug)}
              endIcon={<ArrowForwardRounded />}
              sx={{
                textTransform: "none",
                fontWeight: 900,
                borderRadius: 999,
                px: 2.5,
                color: BOARD.greenDeep,
                background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
                "&:hover": { color: BOARD.greenDeep, background: BOARD.goldLight },
                "&.Mui-disabled": { color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.08)" },
              }}
            >
              {next ? `Next: ${next.title}` : "Last rule"}
            </Button>
          </Stack>
        </Box>

        {/* -------------------------------------------- ground choice */}
        <Box sx={{ mt: 2.5 }}>
          <Typography component="h2" sx={{ ...contentSubheading, mb: 1 }}>
            Watch it at a different ground
          </Typography>
          <GroundPicker selectedSlug={ground.slug} onSelect={setGroundSlug} />
        </Box>

        {/* -------------------------------------------- all rules (crawlable) */}
        <Box component="section" sx={{ mt: 2 }}>
          <Typography component="h2" sx={contentHeading}>
            All the rules in this guide
          </Typography>
          <Typography sx={{ ...contentText, mb: 2 }}>
            These lessons follow the MCC Laws of Cricket and, where international cricket does things
            differently (powerplays, bouncer limits, free hits, wide guide lines), the ICC men's playing
            conditions. Local leagues often adapt them, so check your own competition's rules.
          </Typography>
          {RULE_CATEGORIES.map((category) => (
            <Box key={category} sx={{ mb: 2 }}>
              <Typography component="h3" sx={{ ...contentSubheading, fontSize: 16 }}>
                {category}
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
                {RULE_LESSONS.filter((l) => l.category === category).map((l) => (
                  <Box component="li" key={l.slug}>
                    <ButtonBase
                      component={RouterLink}
                      to={lessonPath(l.slug)}
                      sx={{
                        width: "100%",
                        height: "100%",
                        display: "block",
                        textAlign: "left",
                        p: 1.25,
                        borderRadius: 2,
                        background: l.slug === lesson.slug ? "rgba(217,180,90,0.22)" : "rgba(255,255,255,0.85)",
                        border: `1.5px solid ${l.slug === lesson.slug ? BOARD.gold : "rgba(47,122,98,0.2)"}`,
                      }}
                    >
                      <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "#0F2E25" }}>
                        {l.title}{" "}
                        <Box component="span" sx={{ fontWeight: 700, fontSize: 12, color: "#3b6f5f" }}>
                          · {l.law}
                        </Box>
                      </Typography>
                      <Typography sx={{ ...smallText, fontSize: 13 }}>{l.summary}</Typography>
                    </ButtonBase>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ mt: 2 }}>
          <RelatedGuideLinks
            links={[
              { title: "Cricket grounds in 3D", path: "/cricket-grounds", description: "22 famous grounds with every fielding position." },
              { title: "Cricket rules guide", path: "/cricket-rules-guide", description: "The full rules on one page, for local matches." },
              { title: "Cricket glossary", path: "/cricket-glossary", description: "150+ cricket terms defined in plain English." },
            ]}
          />
        </Box>
      </ContentPageShell>
    </>
  );
};

export default CricketRules3DPage;
