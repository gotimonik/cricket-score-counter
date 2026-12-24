import React from "react";
import { Box, Typography } from "@mui/material";
import { rateColumn } from "../../utils/tableOrder";
import { INK, SOFT, softCardSx } from "./softCard";

export interface PointsRow {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  runsFor: number;
  runsAgainst: number;
  netRunRate: number;
}

const columnsFor = (test: boolean): Array<{ label: string; title: string; wide?: boolean; rate?: boolean; value: (row: PointsRow) => string | number }> => [
  { label: "P", title: "Matches played", value: (r) => r.played },
  { label: "W", title: "Matches won", value: (r) => r.won },
  { label: "L", title: "Matches lost", value: (r) => r.lost },
  { ...(test ? { label: "D", title: "Drawn or tied" } : { label: "T", title: "Tied or no result" }), value: (r) => r.tied },
  { label: "RF", title: "Runs scored", wide: true, value: (r) => r.runsFor },
  { label: "RA", title: "Runs conceded", wide: true, value: (r) => r.runsAgainst },
  { ...rateColumn(test), rate: true, value: (r) => `${r.netRunRate > 0 ? "+" : ""}${r.netRunRate.toFixed(3)}` },
  { label: "Pts", title: "Points", value: (r) => r.points },
];

/** One points table (all teams, or one group). `through`: how many places go to the knockouts. */
const PointsTable: React.FC<{ name?: string; rows: PointsRow[]; through?: number; test?: boolean }> = ({ name, rows, through: places = 0, test = false }) => {
  const columns = columnsFor(test);
  // When everyone goes through there is nothing to mark.
  const through = places < rows.length ? places : 0;
  return (
  <Box sx={{ ...softCardSx, overflow: "hidden", pb: 0.5 }}>
    {name && <Typography component="h3" sx={{ px: { xs: 1.5, sm: 2.5 }, pt: 1.75, fontSize: 16.5, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{name}</Typography>}
    <Box component="table" aria-label={name ? `${name} points table` : "Points table"} sx={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums", "& th, & td": { px: { xs: 0.4, sm: 1.25 }, py: 1.25 }, "& th:first-of-type": { pl: { xs: 1.5, sm: 2.5 } }, "& tr > :last-of-type:not(:first-of-type)": { pr: { xs: 1.5, sm: 2.5 } } }}>
      <thead>
        <tr>
          <Box component="th" scope="col" sx={{ textAlign: "left", fontSize: 13, fontWeight: 600, color: SOFT }}>Team</Box>
          {columns.map((c) => (
            <Box component="th" scope="col" key={c.label} title={c.title} sx={{ width: c.rate ? { xs: 58, sm: 100 } : { xs: 24, sm: 68 }, display: { xs: c.wide ? "none" : "table-cell", md: "table-cell" }, textAlign: "right", fontSize: 13, fontWeight: 600, color: SOFT }}>{c.label}</Box>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <Box component="tr" key={row.teamId} sx={{ borderTop: "1px solid #edf2ef", background: i < through ? "#f0f8f4" : undefined }}>
            <Box component="th" scope="row" sx={{ textAlign: "left", fontSize: { xs: 14, sm: 15 }, lineHeight: 1.35, fontWeight: 700, color: INK, overflowWrap: "anywhere", boxShadow: i < through ? "inset 4px 0 0 #2f8a68" : undefined }}>
              <Box component="span" sx={{ mr: 1, fontWeight: 500, color: SOFT }}>{i + 1}</Box>
              {row.teamName}
            </Box>
            {columns.map((c) => (
              <Box component="td" key={c.label} sx={{ display: { xs: c.wide ? "none" : "table-cell", md: "table-cell" }, textAlign: "right", whiteSpace: "nowrap", fontSize: { xs: 14, sm: 15 }, fontWeight: c.label === "Pts" ? 800 : 500, color: INK }}>{c.value(row)}</Box>
            ))}
          </Box>
        ))}
      </tbody>
    </Box>
  </Box>
  );
};

export default PointsTable;
