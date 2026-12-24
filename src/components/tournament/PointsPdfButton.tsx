import React from "react";
import { APP_URL } from "../../utils/constant";
import { pdfFileName } from "../../utils/pdf";
import type { PlayoffMatchLike, PlayoffSlotPlan, PlayoffTeamLike } from "../../utils/playoffs";
import type { PointsPdfRow } from "../../utils/cricketPdfs";
import PdfButton from "../share/PdfButton";
import { shortDate } from "./CompletedMatchCard";
import { shortDay } from "./TournamentDetailsCard";

interface Props {
  tournament: { id: string; name: string; location: string; startDate: string; endDate: string };
  tables: Array<{ name: string; rows: PointsPdfRow[]; through: number }>;
  rules: string;
  test?: boolean;
  plan: Array<PlayoffSlotPlan<PlayoffTeamLike, PlayoffMatchLike & { resultText?: string }>>;
}

/** The points table (every group) and the knockouts as a PDF. */
const PointsPdfButton: React.FC<Props> = ({ tournament: t, tables, rules, plan, test }) => {
  const url = `${APP_URL}/t/${t.id}`;
  return (
    <PdfButton
      event="points_table_pdf"
      fileName={pdfFileName(t.name, "points table")}
      url={url}
      make={async () => {
        const { pointsTablePdf } = await import("../../utils/cricketPdfs");
        return pointsTablePdf({
          tournament: t.name,
          details: [t.location, `${shortDay(t.startDate)} to ${shortDay(t.endDate)}`].filter(Boolean).join(" · "),
          asOf: shortDate(new Date().toISOString()),
          rules,
          test,
          tables: tables.map((table) => ({ ...table, through: table.through < table.rows.length ? table.through : 0 })),
          knockouts: plan.map((p) => ({
            label: p.label,
            side1: p.team1?.name ?? p.seed1,
            side2: p.team2?.name ?? p.seed2,
            result: p.match?.status === "completed" ? p.match.resultText || "Completed" : "",
          })),
          url,
        });
      }}
    />
  );
};

export default PointsPdfButton;
