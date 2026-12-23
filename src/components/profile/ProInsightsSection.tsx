import React from "react";
import { statCardsSx } from "../ui/statCards";
import { Box, Stack, Typography } from "@mui/material";
import {
  CompareArrowsRounded,
  InsightsRounded,
  SportsBaseballRounded,
  SportsCricketRounded,
  TrendingDownRounded,
  TrendingFlatRounded,
  TrendingUpRounded,
  InfoOutlined,
} from "@mui/icons-material";
import { PHASE_LABELS, type InsightNote, type MatchupLine, type ProInsights } from "../../utils/proInsights";
import { formatOvers } from "../../utils/matchStats";
import { EmptyNote, Section, StatTile, dash, muted, tableSx } from "./ProfileUi";

const pct = (v: number | null) => (v === null ? "–" : `${v}%`);

const NoteRow: React.FC<{ note: InsightNote }> = ({ note }) => {
  const color = note.kind === "strength" ? "#0d6b3d" : note.kind === "weakness" ? "#8a1c1c" : "#185a9d";
  const Icon = note.kind === "strength" ? TrendingUpRounded : note.kind === "weakness" ? TrendingDownRounded : InfoOutlined;
  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", py: 0.75, borderBottom: "1px solid #edf1f4" }}>
      <Icon sx={{ color, fontSize: 20, mt: "1px" }} />
      <Typography sx={{ fontWeight: 700, color: "#26343f", fontSize: 14 }}>{note.text}</Typography>
    </Box>
  );
};

const MatchupTable: React.FC<{ rows: MatchupLine[]; who: string; outLabel: string; empty: string }> = ({ rows, who, outLabel, empty }) =>
  rows.length === 0 ? (
    <EmptyNote>{empty}</EmptyNote>
  ) : (
    <Box sx={{ overflowX: "auto" }} data-no-swipe>
      <Box component="table" sx={[tableSx, statCardsSx(["Balls", "Runs", "Strike rate", outLabel], 3)]}>
        <thead>
          <tr>
            <th>{who}</th>
            <th>Balls</th>
            <th>Runs</th>
            <th>SR</th>
            <th>{outLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.name}>
              <td>{m.name}</td>
              <td>{m.balls}</td>
              <td>{m.runs}</td>
              <td>{dash(m.strikeRate, 1)}</td>
              <td>{m.outs}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );

/** Premium analytics built from ball-by-ball data. */
const ProInsightsSection: React.FC<{ p: ProInsights; premium?: boolean }> = ({ p, premium }) => {
  if (p.matches === 0) {
    return (
      <Section title="Pro insights" icon={<InsightsRounded />} premium={premium}>
        <EmptyNote>Pro insights appear once this player has matches scored ball by ball with players.</EmptyNote>
      </Section>
    );
  }
  const f = p.form;
  const TrendIcon = f.trend === "up" ? TrendingUpRounded : f.trend === "down" ? TrendingDownRounded : TrendingFlatRounded;
  const hasBowling = p.bowling.phases.some((ph) => ph.balls > 0);
  const hasBatting = p.batting.phases.some((ph) => ph.balls > 0);
  const splits = [
    { label: "Batting first", s: p.batting.setting },
    { label: "Chasing", s: p.batting.chasing },
  ].filter((x) => x.s.innings > 0);

  return (
    <>
      <Section title="Pro insights" icon={<InsightsRounded />} premium={premium}>
        <Stack spacing={2}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 1 }}>
            <StatTile label="Last 5 avg" value={dash(f.recentAverage, 1)} hint={`career ${dash(f.careerAverage, 1)}`} highlight />
            <StatTile label="Last 5 SR" value={dash(f.recentStrikeRate, 1)} hint={`career ${dash(f.careerStrikeRate, 1)}`} />
            <StatTile
              label="Form"
              value={
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                  <TrendIcon sx={{ fontSize: 22 }} />
                  {f.trend === "up" ? "Rising" : f.trend === "down" ? "Dipping" : f.trend === "steady" ? "Steady" : "–"}
                </Box>
              }
              hint={f.trend ? "last 5 vs career" : "needs 8+ innings"}
            />
            <StatTile label="Matches analysed" value={p.matches} hint="ball by ball" />
          </Box>
          {p.notes.length > 0 ? (
            <Box>
              {p.notes.map((n) => (
                <NoteRow key={n.text} note={n} />
              ))}
            </Box>
          ) : (
            <EmptyNote>Strengths and weaknesses show up after a few more matches.</EmptyNote>
          )}
        </Stack>
      </Section>

      {hasBatting && (
        <Section title="Batting by phase" icon={<SportsCricketRounded />} premium={premium}>
          <Box sx={{ overflowX: "auto" }} data-no-swipe>
            <Box component="table" sx={[tableSx, statCardsSx(["Runs", "Balls", "Strike rate", "Average", "Dots", "In 4s, 6s"], 2)]}>
              <thead>
                <tr>
                  <th>Phase</th>
                  <th>Runs</th>
                  <th>Balls</th>
                  <th>SR</th>
                  <th>Avg</th>
                  <th>Dots</th>
                  <th>Bdry runs</th>
                </tr>
              </thead>
              <tbody>
                {p.batting.phases.map((ph) => (
                  <tr key={ph.phase}>
                    <td>{PHASE_LABELS[ph.phase]}</td>
                    <td>{ph.runs}</td>
                    <td>{ph.balls}</td>
                    <td>{dash(ph.strikeRate, 1)}</td>
                    <td>{dash(ph.average, 1)}</td>
                    <td>{pct(ph.dotPct)}</td>
                    <td>{pct(ph.boundaryPct)}</td>
                  </tr>
                ))}
              </tbody>
            </Box>
          </Box>
          <Typography sx={{ mt: 1, color: muted, fontSize: 12.5, fontWeight: 600 }}>
            Powerplay is the first 30% of an innings, the death overs the last 25%, whatever the match length.
          </Typography>
        </Section>
      )}

      {splits.length > 0 && (
        <Section title="Batting first vs chasing" icon={<CompareArrowsRounded />} premium={premium}>
          <Box sx={{ overflowX: "auto" }} data-no-swipe>
            <Box component="table" sx={[tableSx, statCardsSx(["Innings", "Runs", "Average", "Strike rate", "Won"], 3)]}>
              <thead>
                <tr>
                  <th />
                  <th>Inns</th>
                  <th>Runs</th>
                  <th>Avg</th>
                  <th>SR</th>
                  <th>Won</th>
                </tr>
              </thead>
              <tbody>
                {splits.map(({ label, s }) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>{s.innings}</td>
                    <td>{s.runs}</td>
                    <td>{dash(s.average, 1)}</td>
                    <td>{dash(s.strikeRate, 1)}</td>
                    <td>{pct(s.winPct)}</td>
                  </tr>
                ))}
              </tbody>
            </Box>
          </Box>
        </Section>
      )}

      {hasBowling && (
        <Section title="Bowling by phase" icon={<SportsBaseballRounded />} premium={premium}>
          <Box sx={{ overflowX: "auto" }} data-no-swipe>
            <Box component="table" sx={[tableSx, statCardsSx(["Overs", "Runs", "Wickets", "Economy", "Strike rate", "Dots"], 4)]}>
              <thead>
                <tr>
                  <th>Phase</th>
                  <th>Overs</th>
                  <th>Runs</th>
                  <th>Wkts</th>
                  <th>Econ</th>
                  <th>SR</th>
                  <th>Dots</th>
                </tr>
              </thead>
              <tbody>
                {p.bowling.phases.map((ph) => (
                  <tr key={ph.phase}>
                    <td>{PHASE_LABELS[ph.phase]}</td>
                    <td>{formatOvers(ph.balls)}</td>
                    <td>{ph.runs}</td>
                    <td>{ph.wickets}</td>
                    <td>{dash(ph.economy)}</td>
                    <td>{dash(ph.strikeRate, 1)}</td>
                    <td>{pct(ph.dotPct)}</td>
                  </tr>
                ))}
              </tbody>
            </Box>
          </Box>
        </Section>
      )}

      <Section title="Matchups" icon={<CompareArrowsRounded />} premium={premium}>
        <Stack spacing={2}>
          {hasBatting && (
            <Box>
              <Typography sx={{ fontWeight: 900, color: "#526274", fontSize: 12.5, textTransform: "uppercase", letterSpacing: 0.4, mb: 1 }}>
                Against bowlers
              </Typography>
              <MatchupTable rows={p.matchups.bowlersFaced} who="Bowler" outLabel="Out" empty="No bowlers faced yet." />
            </Box>
          )}
          {hasBowling && (
            <Box>
              <Typography sx={{ fontWeight: 900, color: "#526274", fontSize: 12.5, textTransform: "uppercase", letterSpacing: 0.4, mb: 1 }}>
                Against batters
              </Typography>
              <MatchupTable rows={p.matchups.battersBowledTo} who="Batter" outLabel="Wkts" empty="No batters bowled to yet." />
            </Box>
          )}
          <Typography sx={{ color: muted, fontSize: 12.5, fontWeight: 600 }}>
            Matched by name across scorecards, most balls first.
          </Typography>
        </Stack>
      </Section>
    </>
  );
};

export default ProInsightsSection;
