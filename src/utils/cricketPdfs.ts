import { dismissalText } from "./dismissal";
import { formatOvers, type InningsStats } from "./matchStats";
import { PdfDoc } from "./pdfDoc";
import { rateColumn, tableRules } from "./tableOrder";
import { testInningsName } from "./testMatch";

const INK = "#0F2E25";
const RESULT = "#0b6f55";

export type PdfInnings = Omit<InningsStats, "overs"> & {
  /** "Super Over" above it. */
  label?: string;
};

export interface ScorecardPdf {
  teams: string[];
  resultText: string;
  /** "Revised target 120 from 12 overs (DLS method)". */
  note?: string;
  /** "22 Dec 2026" */
  date?: string;
  /** "City Cup · Final" */
  event?: string;
  manOfTheMatch?: string;
  innings: PdfInnings[];
  url: string;
}

const rate = (runs: number, balls: number, per: number) => (balls ? ((runs * per) / balls).toFixed(2) : "–");

export const scorecardPdf = async (m: ScorecardPdf): Promise<Blob> => {
  const title = m.teams.join(" vs ");
  const doc = await PdfDoc.create(`${title} scorecard`, m.url);
  doc.text(title, { size: 25, weight: 800, color: INK });
  doc.text([m.event, m.date].filter(Boolean).join(" · "));
  doc.space(4);
  doc.text(m.resultText, { size: 16, weight: 700, color: RESULT });
  doc.text(m.note ?? "");
  if (m.manOfTheMatch) doc.text(`Man of the Match: ${m.manOfTheMatch}`, { weight: 600, color: INK });

  for (const inn of m.innings) {
    const bpo = inn.ballsPerOver || 6;
    const overs = formatOvers(inn.legalBalls, bpo);
    doc.space(16);
    doc.heading([inn.label, testInningsName(inn.battingTeam, inn.teamInnings)].filter(Boolean).join(": "), `${inn.runs}/${inn.wickets} (${overs} ov)`);
    // Matches scored without player names only have totals.
    const batting = inn.batting.filter((b) => b.name);
    const bowling = inn.bowling.filter((b) => b.name);
    doc.table(
      "Batter",
      [{ label: "R", width: 52, bold: true }, { label: "B", width: 52 }, { label: "4s", width: 48 }, { label: "6s", width: 48 }, { label: "SR", width: 68 }],
      [
        ...batting.map((b) => ({ name: b.name, detail: dismissalText(b), cells: [`${b.runs}`, `${b.balls}`, `${b.fours}`, `${b.sixes}`, rate(b.runs, b.balls, 100)] })),
        { name: "Extras", cells: [`${inn.extras}`, "", "", "", ""] },
        { name: "Total", detail: `${inn.wickets} ${inn.wickets === 1 ? "wicket" : "wickets"}, ${overs} overs, run rate ${rate(inn.runs, inn.legalBalls, bpo)}`, strong: true, cells: [`${inn.runs}`, "", "", "", ""] },
      ],
    );
    if (bowling.length) {
      doc.table(
        "Bowler",
        [{ label: "O", width: 56 }, { label: "M", width: 48 }, { label: "R", width: 52 }, { label: "W", width: 48, bold: true }, { label: "Econ", width: 64 }],
        bowling.map((b) => ({ name: b.name, cells: [formatOvers(b.balls, bpo), `${b.maidens}`, `${b.runs}`, `${b.wickets}`, rate(b.runs, b.balls, bpo)] })),
      );
    }
    if (inn.fallOfWickets?.length) {
      doc.text(`Fall of wickets: ${inn.fallOfWickets.map((f) => `${f.score}-${f.wicket}${f.batter ? ` (${f.batter}, ${f.overs})` : ` (${f.overs})`}`).join(", ")}`, { size: 12 });
    }
  }
  return doc.toBlob();
};

export interface PointsPdfRow {
  name: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  netRunRate: number;
}

export interface PointsTablePdf {
  tournament: string;
  /** "Surat · 20 Dec 2026 to 30 Dec 2026" */
  details: string;
  /** "22 Dec 2026" */
  asOf: string;
  /** Who goes through, in words. */
  rules: string;
  /** Test matches: other points, and runs per wicket in place of net run rate. */
  test?: boolean;
  /** `through`: marked places at the top. */
  tables: Array<{ name: string; rows: PointsPdfRow[]; through: number }>;
  knockouts: Array<{ label: string; side1: string; side2: string; result: string }>;
  url: string;
}

export const pointsTablePdf = async (t: PointsTablePdf): Promise<Blob> => {
  const doc = await PdfDoc.create(`${t.tournament} points table`, t.url);
  doc.text(t.tournament, { size: 25, weight: 800, color: INK });
  doc.text(t.details);
  doc.space(4);
  doc.text(`Points table on ${t.asOf}`, { size: 16, weight: 700, color: RESULT });
  const marked = t.tables.some((table) => table.through > 0);
  doc.text([tableRules(Boolean(t.test)), t.rules, marked ? "Those places are green." : ""].filter(Boolean).join(" "));
  const rate = rateColumn(Boolean(t.test));
  t.tables.forEach((table) => {
    doc.space(14);
    if (table.name) doc.heading(table.name);
    doc.table(
      "Team",
      [{ label: "P", width: 46 }, { label: "W", width: 46 }, { label: "L", width: 46 }, { label: t.test ? "D/T" : "T/NR", width: 56 }, { label: rate.label, width: 76 }, { label: "Pts", width: 52, bold: true }],
      table.rows.map((r, i) => ({
        name: `${i + 1}. ${r.name}`,
        marked: i < table.through,
        cells: [`${r.played}`, `${r.won}`, `${r.lost}`, `${r.tied}`, `${r.netRunRate > 0 ? "+" : ""}${r.netRunRate.toFixed(3)}`, `${r.points}`],
      })),
    );
  });
  if (t.knockouts.length) {
    doc.space(14);
    doc.heading("Knockouts");
    doc.table("Match", [], t.knockouts.map((k) => ({ name: `${k.label}: ${k.side1} vs ${k.side2}`, detail: k.result, cells: [] })));
  }
  doc.space(6);
  doc.text(t.test ? "P played, W won, L lost, D/T drawn or tied, R/W runs per wicket (made for each wicket lost, minus given for each wicket taken), Pts points." : "P played, W won, L lost, T/NR tied or no result, NRR net run rate, Pts points.", { size: 11.5 });
  return doc.toBlob();
};
